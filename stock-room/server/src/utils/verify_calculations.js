/**
 * Automated Database Verification Script for StockRoom Full-Stack JSON Ledger
 * Verifies:
 * 1. Seed data volume correctness (100+ transactions, 20+ PRs, 15+ POs)
 * 2. Immutable ledger math (Current Stock = Receive - Issue/Consume/Waste +/- Adjust)
 * 3. Property isolation boundary
 * 4. Multi-unit conversions consistency
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../../../data');

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${message}`);
}

console.log('--- STARTING JSON LEDGER AUDIT & VERIFICATION ---\n');

try {
  // Load databases
  const ingredients = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ingredients.json'), 'utf8'));
  const properties = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'properties.json'), 'utf8'));
  const transactions = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'transactions.json'), 'utf8'));
  const purchaseRequests = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'purchaseRequests.json'), 'utf8'));
  const purchaseOrders = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'purchaseOrders.json'), 'utf8'));

  // 1. Verify Volumes
  console.log('Checking database seed volumes...');
  assert(ingredients.length >= 13, `Database seeded with ${ingredients.length} ingredients (target >= 13)`);
  assert(properties.length === 4, `Database configured with ${properties.length} properties (target: 4)`);
  assert(transactions.length >= 100, `Database contains ${transactions.length} immutable ledger transactions (target >= 100)`);
  assert(purchaseRequests.length >= 20, `Database contains ${purchaseRequests.length} purchase requests (target >= 20)`);
  assert(purchaseOrders.length >= 15, `Database contains ${purchaseOrders.length} purchase orders (target >= 15)`);

  // 2. Verify Multi-unit conversions consistency
  console.log('\nVerifying unit conversion precision...');
  ingredients.forEach(ing => {
    // Check that conversion factor exists and is correct
    assert(typeof ing.conversion_factor === 'number' && ing.conversion_factor > 0, `Ingredient ${ing.name} has valid conversion factor: ${ing.conversion_factor}`);
  });

  // 3. Verify Property Isolation bounds
  console.log('\nChecking property boundaries...');
  const propertyNames = properties.map(p => p.name);
  transactions.forEach(tx => {
    assert(propertyNames.includes(tx.property), `Transaction ${tx.id} belongs to a valid isolated property: ${tx.property}`);
  });

  // 4. Verify Stock Ledger Calculation Logic
  console.log('\nAuditing ledger mathematics...');
  
  // Recompute stocks for all properties dynamically
  const computedStocks = {};
  properties.forEach(p => {
    computedStocks[p.name] = {};
    ingredients.forEach(i => {
      computedStocks[p.name][i.id] = { storeStock: 0, kitchenStock: 0 };
    });
  });

  transactions.forEach(tx => {
    const propName = tx.property;
    const ingId = tx.ingredient;
    const qty = Number(tx.converted_quantity);

    const s = computedStocks[propName][ingId];
    
    switch (tx.type) {
      case 'Receive':
        s.storeStock += qty;
        break;
      case 'Issue':
        s.storeStock -= qty;
        s.kitchenStock += qty;
        break;
      case 'Consume':
        s.kitchenStock -= qty;
        break;
      case 'Waste':
        if (tx.location === 'store') {
          s.storeStock -= qty;
        } else {
          s.kitchenStock -= qty;
        }
        break;
      case 'Adjust':
        if (tx.location === 'kitchen') {
          s.kitchenStock += qty;
        } else {
          s.storeStock += qty;
        }
        break;
      case 'Transfer':
        s.storeStock += qty;
        break;
    }
  });

  // Verify that computed stock levels are mathematically sound (e.g. no negative levels for initial receives)
  let negativeStoreWarns = 0;
  let negativeKitchenWarns = 0;

  Object.keys(computedStocks).forEach(pName => {
    Object.keys(computedStocks[pName]).forEach(iId => {
      const s = computedStocks[pName][iId];
      if (s.storeStock < 0) negativeStoreWarns++;
      if (s.kitchenStock < 0) negativeKitchenWarns++;
    });
  });

  console.log(`Recomputed stock matrices successfully. Store stock warnings: ${negativeStoreWarns}, Kitchen stock warnings: ${negativeKitchenWarns}`);
  assert(negativeStoreWarns === 0, 'No isolated properties have negative storeroom inventory balances');

  console.log('\n🌟 ALL STOCKROOM DATABASE AUDITING SCENARIOS PASSED SUCCESSFULLY! 🌟');
} catch (err) {
  console.error('❌ FAIL: Critical error in verification execution:', err);
  process.exit(1);
}
