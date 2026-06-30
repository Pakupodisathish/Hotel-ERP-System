import { 
  ingredientsRepo, 
  transactionsRepo,
  propertiesRepo,
  alertsRepo
} from '../repositories';
import { 
  Ingredient, 
  Transaction, 
  IngredientStockStatus,
  Alert
} from '../types';

export class StockService {
  // Get stock status for all ingredients at a specific property
  async getStockStatusForProperty(propertyId: string): Promise<IngredientStockStatus[]> {
    const ingredients = await ingredientsRepo.getAll();
    const transactions = await transactionsRepo.getAll();

    // Map property name (e.g. "Property A") from property ID ("A")
    const propName = `Property ${propertyId}`;
    
    // Filter transactions for this property
    const propTxs = transactions.filter(tx => tx.property === propName);

    // Calculate usage rates over the last 7 days for predictions
    // Operational context: June 27, 2026
    const now = new Date('2026-06-27T12:00:00Z');
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Calculate consumption per ingredient
    const dailyConsumption: Record<string, number> = {};
    ingredients.forEach(ing => {
      dailyConsumption[ing.id] = 0;
    });

    propTxs.forEach(tx => {
      const txTime = new Date(tx.timestamp);
      if (txTime >= sevenDaysAgo && txTime <= now) {
        if (tx.type === 'Consume' || (tx.type === 'Waste' && tx.location !== 'store')) {
          dailyConsumption[tx.ingredient] += Math.abs(tx.converted_quantity);
        }
      }
    });

    return ingredients.map(ing => {
      let storeStock = 0;
      let kitchenStock = 0;

      // Filter transactions for this ingredient
      const ingTxs = propTxs.filter(tx => tx.ingredient === ing.id);

      ingTxs.forEach(tx => {
        const qty = Number(tx.converted_quantity);
        
        switch (tx.type) {
          case 'Receive':
            storeStock += qty;
            break;
          case 'Issue':
            storeStock -= qty;
            kitchenStock += qty;
            break;
          case 'Consume':
            kitchenStock -= qty;
            break;
          case 'Waste':
            if (tx.location === 'store') {
              storeStock -= qty;
            } else {
              kitchenStock -= qty;
            }
            break;
          case 'Adjust':
            if (tx.location === 'kitchen') {
              kitchenStock += qty;
            } else {
              storeStock += qty;
            }
            break;
          case 'Transfer':
            storeStock += qty; // qty can be positive or negative
            break;
        }
      });

      const totalStock = storeStock + kitchenStock;
      const parLevel = ing.par_levels[propertyId] || 0;

      // Determine stock status category
      let status: 'Safe' | 'Warning' | 'Critical' = 'Safe';
      if (totalStock <= parLevel) {
        status = 'Critical';
      } else if (totalStock <= parLevel * 1.3) {
        status = 'Warning';
      }

      // Usage Rate Calculations
      const avgDailyUsage = Math.round((dailyConsumption[ing.id] / 7) * 100) / 100;
      let daysRemaining = 999; // Default infinite indicator

      if (avgDailyUsage > 0) {
        daysRemaining = Math.max(0, Math.round((totalStock / avgDailyUsage) * 10) / 10);
      }

      return {
        id: ing.id,
        name: ing.name,
        category: ing.category,
        base_unit: ing.base_unit,
        purchase_unit: ing.purchase_unit,
        conversion_factor: ing.conversion_factor,
        par_level: parLevel,
        vendor: ing.vendor,
        lead_time: ing.lead_time,
        price: ing.price,
        storeStock,
        kitchenStock,
        totalStock,
        status,
        avgDailyUsage,
        daysRemaining
      };
    });
  }

  // Get aggregated chain-wide stock levels for the Purchase Manager
  async getChainWideStock(): Promise<Record<string, Record<string, number>>> {
    const ingredients = await ingredientsRepo.getAll();
    const transactions = await transactionsRepo.getAll();
    const properties = ["Property A", "Property B", "Property C", "Property D"];

    const matrix: Record<string, Record<string, number>> = {};
    
    ingredients.forEach(ing => {
      matrix[ing.id] = {};
      properties.forEach(prop => {
        matrix[ing.id][prop] = 0;
      });
    });

    transactions.forEach(tx => {
      const pName = tx.property;
      const iId = tx.ingredient;
      const qty = Number(tx.converted_quantity);

      if (matrix[iId] && matrix[iId][pName] !== undefined) {
        switch (tx.type) {
          case 'Receive':
            matrix[iId][pName] += qty;
            break;
          case 'Consume':
            matrix[iId][pName] -= qty;
            break;
          case 'Waste':
            matrix[iId][pName] -= qty;
            break;
          case 'Adjust':
            matrix[iId][pName] += qty;
            break;
          case 'Transfer':
            matrix[iId][pName] += qty;
            break;
          // Issue is internal, so it does not affect property total stock (Store + Kitchen)
        }
      }
    });

    return matrix;
  }

  // Update persistent low-stock alerts dynamically in alerts.json
  async updateActiveAlerts(): Promise<void> {
    const properties = await propertiesRepo.getAll();
    const activeAlerts: Alert[] = [];
    const nowStr = new Date().toISOString();

    for (const prop of properties) {
      // prop.id can be "A", "B", etc.
      const stocks = await this.getStockStatusForProperty(prop.id);
      for (const s of stocks) {
        if (s.status !== 'Safe') {
          let message = '';
          if (s.daysRemaining === 0) {
            message = `${s.name} has depleted! Breached par of ${s.par_level} ${s.base_unit}.`;
          } else if (s.daysRemaining < s.lead_time) {
            message = `${s.name} runs out in ${s.daysRemaining} days (daily use: ${s.avgDailyUsage} ${s.base_unit}). Lead time is ${s.lead_time} days. Run-out predicted before delivery!`;
          } else {
            message = `${s.name} is low (stock: ${s.totalStock} ${s.base_unit}, par: ${s.par_level} ${s.base_unit}). Runs out in ${s.daysRemaining} days.`;
          }

          activeAlerts.push({
            id: `ALT-${prop.id}-${s.id}-${Date.now().toString().slice(-4)}`,
            property: prop.name,
            ingredient: s.id,
            severity: s.status,
            message,
            timestamp: nowStr
          });
        }
      }
    }

    await alertsRepo.saveAll(activeAlerts);
  }
}

export const stockService = new StockService();
