import { Request, Response } from 'express';
import { 
  propertiesRepo, 
  usersRepo, 
  ingredientsRepo, 
  recipesRepo, 
  transactionsRepo, 
  purchaseRequestsRepo, 
  purchaseOrdersRepo, 
  settingsRepo,
  alertsRepo
} from '../repositories';
import { stockService } from '../services/stockService';
import { Transaction, PurchaseRequest, PurchaseOrder } from '../types';

export class ApiController {
  // GET /api/data - Return all databases
  async getData(req: Request, res: Response) {
    try {
      const properties = await propertiesRepo.getAll();
      const users = await usersRepo.getAll();
      const ingredients = await ingredientsRepo.getAll();
      const recipes = await recipesRepo.getAll();
      const transactions = await transactionsRepo.getAll();
      const purchaseRequests = await purchaseRequestsRepo.getAll();
      const purchaseOrders = await purchaseOrdersRepo.getAll();
      const settings = await settingsRepo.getAll();
      const alerts = await alertsRepo.getAll();

      res.json({
        properties,
        users,
        ingredients,
        recipes,
        transactions: transactions.slice(-200), // Limit payload length for performance, keep last 200
        purchaseRequests,
        purchaseOrders,
        settings,
        alerts
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // GET /api/stock/:propertyId
  async getPropertyStock(req: Request, res: Response) {
    try {
      const { propertyId } = req.params;
      const stock = await stockService.getStockStatusForProperty(propertyId);
      res.json(stock);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // GET /api/stock/chain
  async getChainStock(req: Request, res: Response) {
    try {
      const stock = await stockService.getChainWideStock();
      res.json(stock);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // POST /api/transactions - Log single or bulk transactions
  async createTransactions(req: Request, res: Response) {
    try {
      const payload = req.body;
      const newTxs: Transaction[] = Array.isArray(payload) ? payload : [payload];
      
      const nowStr = new Date().toISOString();
      const processedTxs: Transaction[] = [];
      const ingredients = await ingredientsRepo.getAll();

      for (const tx of newTxs) {
        const id = `TX-${String(Date.now()).slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
        const ing = ingredients.find(i => i.id === tx.ingredient);
        if (!ing) {
          throw new Error(`Ingredient not found: ${tx.ingredient}`);
        }

        // Calculate converted quantity on server-side using ingredient conversion factor
        let factor = 1;
        if (tx.unit === ing.purchase_unit) {
          factor = ing.conversion_factor;
        } else if (tx.unit === 'kg' && ing.base_unit === 'g') {
          factor = 1000;
        } else if (tx.unit === 'L' && ing.base_unit === 'ml') {
          factor = 1000;
        }
        
        // Preserve sign if negative (e.g. for Transfer out)
        const calculatedConvertedQty = Number(tx.quantity) * factor;

        const processedTx: Transaction = {
          id,
          timestamp: tx.timestamp || nowStr,
          property: tx.property,
          ingredient: tx.ingredient,
          type: tx.type,
          quantity: Number(tx.quantity),
          unit: tx.unit,
          converted_quantity: calculatedConvertedQty,
          reason: tx.reason || '',
          user: tx.user,
          remarks: tx.remarks || '',
          location: tx.location || 'store'
        };
        processedTxs.push(processedTx);

        // If transaction is a 'Receive', check for PO ID in remarks to update purchase orders & requests
        if (tx.type === 'Receive') {
          const poIdMatch = tx.remarks?.match(/PO-2026-\d+/);
          if (poIdMatch) {
            const poId = poIdMatch[0];
            const pos = await purchaseOrdersRepo.getAll();
            const po = pos.find(p => p.id === poId);
            if (po) {
              const receivedQty = Number(tx.quantity);
              if (receivedQty < po.quantity) {
                // Handle partial delivery: decrement remaining balance, change status
                const origQty = po.quantity;
                po.quantity = po.quantity - receivedQty;
                po.totalPrice = po.quantity * (po.totalPrice / origQty);
                po.status = 'Partially Delivered';
              } else {
                // Fully received
                po.status = 'Delivered';
              }
              await purchaseOrdersRepo.saveAll(pos);

              // Update the linked Purchase Request if applicable
              if (po.purchaseRequestId) {
                const prs = await purchaseRequestsRepo.getAll();
                const pr = prs.find(p => p.id === po.purchaseRequestId);
                if (pr) {
                  pr.status = po.status === 'Partially Delivered' ? 'Ordered' : 'Delivered';
                  await purchaseRequestsRepo.saveAll(prs);
                }
              }
            }
          }
        }
      }

      await transactionsRepo.addMany(processedTxs);
      
      // Update active alerts dynamically based on updated stock
      await stockService.updateActiveAlerts();

      res.status(201).json({ success: true, count: processedTxs.length, data: processedTxs });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  // POST /api/purchase-requests - Create a purchase request
  async createPurchaseRequest(req: Request, res: Response) {
    try {
      const { property, ingredient, quantity, unit, user, remarks } = req.body;
      
      const requests = await purchaseRequestsRepo.getAll();
      const id = `PR-${String(requests.length + 1001)}`;

      const newPr: PurchaseRequest = {
        id,
        property,
        ingredient,
        quantity: Number(quantity),
        unit,
        status: 'Pending',
        created_at: new Date().toISOString(),
        user,
        remarks: remarks || ''
      };

      await purchaseRequestsRepo.add(newPr);
      res.status(201).json({ success: true, data: newPr });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  // POST /api/purchase-requests/update-status - Approve / Reject
  async updatePurchaseRequestStatus(req: Request, res: Response) {
    try {
      const { id, status, remarks } = req.body;
      const requests = await purchaseRequestsRepo.getAll();
      const pr = requests.find(r => r.id === id);

      if (!pr) {
        return res.status(404).json({ error: 'Purchase request not found' });
      }

      pr.status = status;
      if (remarks) {
        pr.remarks = `${pr.remarks || ''} [Update: ${remarks}]`.trim();
      }

      await purchaseRequestsRepo.saveAll(requests);
      res.json({ success: true, data: pr });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  // POST /api/purchase-requests/consolidate - Consolidate APPROVED requests
  async consolidatePurchaseRequests(req: Request, res: Response) {
    try {
      const { requestIds } = req.body; // Array of PR IDs
      const requests = await purchaseRequestsRepo.getAll();
      const orders = await purchaseOrdersRepo.getAll();
      const ingredients = await ingredientsRepo.getAll();
      
      const targetPrs = requests.filter(r => requestIds.includes(r.id) && r.status === 'Approved');

      if (targetPrs.length === 0) {
        return res.status(400).json({ error: 'No approved requests selected' });
      }

      const nowStr = new Date().toISOString();
      const createdPOs: PurchaseOrder[] = [];
      const poNum = `PO-2026-${Math.floor(1000 + Math.random() * 9000)}`;

      // Generate a PO for each request
      for (const pr of targetPrs) {
        const ing = ingredients.find(i => i.id === pr.ingredient);
        if (!ing) continue;

        const cost = pr.quantity * ing.price;
        const expectedDelivery = new Date(Date.now() + ing.lead_time * 24 * 60 * 60 * 1000).toISOString();
        
        const newPo: PurchaseOrder = {
          id: poNum,
          purchaseRequestId: pr.id,
          property: pr.property,
          ingredient: pr.ingredient,
          vendor: ing.vendor,
          quantity: pr.quantity,
          unit: pr.unit,
          totalPrice: cost,
          status: 'Ordered',
          created_at: nowStr,
          expected_delivery: expectedDelivery,
          po_number: poNum
        };
        
        createdPOs.push(newPo);

        // Update Request status to Ordered
        pr.status = 'Ordered';
        pr.poId = poNum;
      }

      await purchaseOrdersRepo.addMany(createdPOs);
      await purchaseRequestsRepo.saveAll(requests);

      res.json({ success: true, poNumber: poNum, data: createdPOs });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  // POST /api/pos/order - Simulate sales guest order
  async posCheckout(req: Request, res: Response) {
    try {
      const { property, dishId, quantity } = req.body;
      const recipes = await recipesRepo.getAll();
      const recipe = recipes.find(r => r.id === dishId);
      const ingredients = await ingredientsRepo.getAll();

      if (!recipe) {
        return res.status(404).json({ error: 'Recipe not found' });
      }

      const nowStr = new Date().toISOString();
      const posRef = `POS-${Math.floor(100000 + Math.random() * 900000)}`;
      const newTxs: Transaction[] = [];

      for (const item of recipe.ingredients) {
        const ing = ingredients.find(i => i.id === item.ingredient_id);
        if (!ing) continue;

        const totalDeduction = item.quantity * Number(quantity);

        newTxs.push({
          id: `TX-${String(Date.now()).slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
          timestamp: nowStr,
          property,
          ingredient: item.ingredient_id,
          type: 'Consume',
          quantity: totalDeduction,
          unit: ing.base_unit,
          converted_quantity: totalDeduction,
          reason: 'POS checkout auto deduction',
          user: 'Ramesh (POS Mock)',
          remarks: `Dish: ${quantity}x ${recipe.name}`,
          location: 'kitchen'
        });
      }

      await transactionsRepo.addMany(newTxs);
      
      // Update active alerts dynamically based on updated stock
      await stockService.updateActiveAlerts();

      res.json({ success: true, posRef, count: newTxs.length });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  // POST /api/auth/login
  async authenticateUser(req: Request, res: Response) {
    try {
      const { role, id, password } = req.body;
      const users = await usersRepo.getAll();
      const user = users.find(u => u.role === role && u.id === id);

      if (!user) {
        return res.status(401).json({ error: 'User ID not found for this role.' });
      }

      if (user.password !== password) {
        return res.status(401).json({ error: 'Incorrect password.' });
      }

      // Hide password from response payload
      const { password: _, ...safeUser } = user;
      res.json({ success: true, user: safeUser });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }
}

export const apiController = new ApiController();
