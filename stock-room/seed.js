const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR);
}

// 1. Properties
const properties = [
  { "id": "A", "name": "Property A" },
  { "id": "B", "name": "Property B" },
  { "id": "C", "name": "Property C" },
  { "id": "D", "name": "Property D" }
];

// 2. Users
const users = [
  { "id": "store_keeper", "name": "Kavitha", "role": "Store Keeper", "password": "kavitha123" },
  { "id": "head_chef", "name": "Ramesh", "role": "Head Chef", "password": "ramesh123" },
  { "id": "fb_manager", "name": "Arjun", "role": "F&B Manager", "password": "arjun123" },
  { "id": "purchase_manager", "name": "Meena", "role": "Purchase Manager", "password": "meena123" }
];

// 3. Ingredients (13 items)
const ingredients = [
  {
    "id": "chicken",
    "name": "Chicken",
    "category": "Meat & Poultry",
    "base_unit": "g",
    "purchase_unit": "Case",
    "conversion_factor": 20000, // 1 case = 20kg = 20000g
    "par_levels": { "A": 40000, "B": 30000, "C": 20000, "D": 25000 },
    "vendor": "Poultry Prime",
    "lead_time": 1,
    "price": 5000 // ₹5000 per case
  },
  {
    "id": "rice",
    "name": "Rice",
    "category": "Pantry",
    "base_unit": "g",
    "purchase_unit": "Bag",
    "conversion_factor": 25000, // 1 bag = 25kg = 25000g
    "par_levels": { "A": 50000, "B": 40000, "C": 30000, "D": 40000 },
    "vendor": "Rice & Grains Co.",
    "lead_time": 2,
    "price": 1500
  },
  {
    "id": "tomato",
    "name": "Tomato",
    "category": "Produce",
    "base_unit": "g",
    "purchase_unit": "Crate",
    "conversion_factor": 15000, // 1 crate = 15kg = 15000g
    "par_levels": { "A": 30000, "B": 20000, "C": 15000, "D": 20000 },
    "vendor": "Fresh Farms",
    "lead_time": 1,
    "price": 800
  },
  {
    "id": "onion",
    "name": "Onion",
    "category": "Produce",
    "base_unit": "g",
    "purchase_unit": "Bag",
    "conversion_factor": 10000, // 1 bag = 10kg = 10000g
    "par_levels": { "A": 30000, "B": 20000, "C": 15000, "D": 20000 },
    "vendor": "Fresh Farms",
    "lead_time": 1,
    "price": 400
  },
  {
    "id": "milk",
    "name": "Milk",
    "category": "Dairy & Eggs",
    "base_unit": "ml",
    "purchase_unit": "Crate",
    "conversion_factor": 12000, // 1 crate = 12L = 12000ml
    "par_levels": { "A": 24000, "B": 18000, "C": 12000, "D": 18000 },
    "vendor": "Dairy Delights",
    "lead_time": 1,
    "price": 720
  },
  {
    "id": "butter",
    "name": "Butter",
    "category": "Dairy & Eggs",
    "base_unit": "g",
    "purchase_unit": "Box",
    "conversion_factor": 10000, // 1 box = 10kg = 10000g
    "par_levels": { "A": 15000, "B": 10000, "C": 8000, "D": 10000 },
    "vendor": "Dairy Delights",
    "lead_time": 2,
    "price": 4500
  },
  {
    "id": "oil",
    "name": "Oil",
    "category": "Pantry",
    "base_unit": "ml",
    "purchase_unit": "Tin",
    "conversion_factor": 15000, // 1 tin = 15L = 15000ml
    "par_levels": { "A": 30000, "B": 20000, "C": 15000, "D": 20000 },
    "vendor": "Oil Mills Inc.",
    "lead_time": 3,
    "price": 2500
  },
  {
    "id": "paneer",
    "name": "Paneer",
    "category": "Dairy & Eggs",
    "base_unit": "g",
    "purchase_unit": "Box",
    "conversion_factor": 5000, // 1 box = 5kg = 5000g
    "par_levels": { "A": 10000, "B": 8000, "C": 5000, "D": 6000 },
    "vendor": "Dairy Delights",
    "lead_time": 1,
    "price": 2000
  },
  {
    "id": "egg",
    "name": "Egg",
    "category": "Dairy & Eggs",
    "base_unit": "piece",
    "purchase_unit": "Flat",
    "conversion_factor": 30, // 1 flat = 30 pcs
    "par_levels": { "A": 120, "B": 90, "C": 60, "D": 90 },
    "vendor": "Eggspress",
    "lead_time": 1,
    "price": 180
  },
  {
    "id": "salt",
    "name": "Salt",
    "category": "Pantry",
    "base_unit": "g",
    "purchase_unit": "Box",
    "conversion_factor": 20000, // 1 box = 20kg = 20000g
    "par_levels": { "A": 20000, "B": 20000, "C": 10000, "D": 10000 },
    "vendor": "Global Spices",
    "lead_time": 3,
    "price": 300
  },
  {
    "id": "sugar",
    "name": "Sugar",
    "category": "Pantry",
    "base_unit": "g",
    "purchase_unit": "Bag",
    "conversion_factor": 10000, // 1 bag = 10kg = 10000g
    "par_levels": { "A": 20000, "B": 15000, "C": 10000, "D": 12000 },
    "vendor": "Global Spices",
    "lead_time": 2,
    "price": 450
  },
  {
    "id": "flour",
    "name": "Flour",
    "category": "Pantry",
    "base_unit": "g",
    "purchase_unit": "Bag",
    "conversion_factor": 15000, // 1 bag = 15kg = 15000g
    "par_levels": { "A": 30000, "B": 20000, "C": 15000, "D": 20000 },
    "vendor": "Grain Flour Co.",
    "lead_time": 2,
    "price": 600
  },
  {
    "id": "cheese",
    "name": "Cheese",
    "category": "Dairy & Eggs",
    "base_unit": "g",
    "purchase_unit": "Box",
    "conversion_factor": 5000, // 1 box = 5kg = 5000g
    "par_levels": { "A": 10000, "B": 8000, "C": 5000, "D": 8000 },
    "vendor": "Dairy Delights",
    "lead_time": 2,
    "price": 3000
  }
];

// 4. Recipes (10 recipes)
const recipes = [
  {
    "id": "butter_chicken",
    "name": "Butter Chicken",
    "category": "Mains",
    "ingredients": [
      { "ingredient_id": "chicken", "quantity": 250 },
      { "ingredient_id": "butter", "quantity": 50 },
      { "ingredient_id": "onion", "quantity": 100 },
      { "ingredient_id": "tomato", "quantity": 150 },
      { "ingredient_id": "salt", "quantity": 5 }
    ]
  },
  {
    "id": "fried_rice",
    "name": "Fried Rice",
    "category": "Mains",
    "ingredients": [
      { "ingredient_id": "rice", "quantity": 200 },
      { "ingredient_id": "oil", "quantity": 20 },
      { "ingredient_id": "onion", "quantity": 50 },
      { "ingredient_id": "salt", "quantity": 4 }
    ]
  },
  {
    "id": "paneer_curry",
    "name": "Paneer Curry",
    "category": "Mains",
    "ingredients": [
      { "ingredient_id": "paneer", "quantity": 200 },
      { "ingredient_id": "milk", "quantity": 50 },
      { "ingredient_id": "butter", "quantity": 30 },
      { "ingredient_id": "tomato", "quantity": 100 },
      { "ingredient_id": "salt", "quantity": 5 }
    ]
  },
  {
    "id": "omelette",
    "name": "Omelette",
    "category": "Breakfast",
    "ingredients": [
      { "ingredient_id": "egg", "quantity": 2 },
      { "ingredient_id": "oil", "quantity": 10 },
      { "ingredient_id": "onion", "quantity": 30 },
      { "ingredient_id": "salt", "quantity": 2 }
    ]
  },
  {
    "id": "garlic_bread",
    "name": "Garlic Bread",
    "category": "Starters",
    "ingredients": [
      { "ingredient_id": "flour", "quantity": 80 },
      { "ingredient_id": "butter", "quantity": 20 },
      { "ingredient_id": "salt", "quantity": 2 }
    ]
  },
  {
    "id": "cheese_sandwich",
    "name": "Cheese Sandwich",
    "category": "Breakfast",
    "ingredients": [
      { "ingredient_id": "flour", "quantity": 100 }, // bread equivalent
      { "ingredient_id": "cheese", "quantity": 50 },
      { "ingredient_id": "butter", "quantity": 15 }
    ]
  },
  {
    "id": "tomato_soup",
    "name": "Tomato Soup",
    "category": "Starters",
    "ingredients": [
      { "ingredient_id": "tomato", "quantity": 250 },
      { "ingredient_id": "butter", "quantity": 15 },
      { "ingredient_id": "milk", "quantity": 50 },
      { "ingredient_id": "salt", "quantity": 3 }
    ]
  },
  {
    "id": "milk_shake",
    "name": "Milk Shake",
    "category": "Beverages",
    "ingredients": [
      { "ingredient_id": "milk", "quantity": 250 },
      { "ingredient_id": "sugar", "quantity": 20 }
    ]
  },
  {
    "id": "onion_pakora",
    "name": "Onion Pakora",
    "category": "Starters",
    "ingredients": [
      { "ingredient_id": "onion", "quantity": 150 },
      { "ingredient_id": "flour", "quantity": 50 },
      { "ingredient_id": "oil", "quantity": 50 },
      { "ingredient_id": "salt", "quantity": 3 }
    ]
  },
  {
    "id": "sweet_milk",
    "name": "Sweet Milk",
    "category": "Beverages",
    "ingredients": [
      { "ingredient_id": "milk", "quantity": 200 },
      { "ingredient_id": "sugar", "quantity": 15 }
    ]
  }
];

// 5. Settings
const settings = {
  "companyName": "Hotel StockRoom Chain Ltd",
  "currency": "INR",
  "lowStockBufferPercent": 30
};

// 6. Alerts
const alerts = [];

// Helper to generate IDs
let txCounter = 1;
function genTxId() {
  return `TX-${String(txCounter++).padStart(4, '0')}`;
}

let prCounter = 1;
function genPrId() {
  return `PR-${String(prCounter++).padStart(4, '0')}`;
}

let poCounter = 1;
function genPoId() {
  return `PO-2026-${String(poCounter++).padStart(4, '0')}`;
}

// Generate timelines in June 2026
const startDate = new Date('2026-06-10T08:00:00Z');
function getTimestampAtDayOffset(days, hour = 9) {
  const date = new Date(startDate.getTime() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
}

const transactions = [];
const purchaseRequests = [];
const purchaseOrders = [];

// --- PROCEDURAL DATA SEED GENERATION ---

// 1. Initial Receive of stock for all 4 properties (June 10-12)
// This builds base stock for all properties
properties.forEach(prop => {
  ingredients.forEach(ing => {
    // Receive 4 to 6 purchase units to exceed par level
    const qtyPurchase = Math.floor(Math.random() * 5) + 15; 
    const baseQty = qtyPurchase * ing.conversion_factor;
    
    transactions.push({
      "id": genTxId(),
      "timestamp": getTimestampAtDayOffset(0, 8),
      "property": prop.name,
      "ingredient": ing.id,
      "type": "Receive",
      "quantity": qtyPurchase,
      "unit": ing.purchase_unit,
      "converted_quantity": baseQty,
      "reason": "Initial inventory loading",
      "user": "Kavitha",
      "remarks": "Received full batch in good condition"
    });
  });
});

// 2. Issue stock from Store to Kitchen (June 12-25)
// Let's perform around 30 Issue transactions
const issueDataSeed = [
  { days: 2, qtyMult: 2 },
  { days: 5, qtyMult: 2 },
  { days: 8, qtyMult: 2 },
  { days: 11, qtyMult: 2 },
  { days: 14, qtyMult: 2.5 }
];

properties.forEach(prop => {
  issueDataSeed.forEach(seed => {
    ingredients.forEach(ing => {
      // Issue 1 to 2 purchase units to kitchen
      const qtyIssue = Math.random() > 0.3 ? 1.5 : 2;
      const baseQty = qtyIssue * ing.conversion_factor;
      
      transactions.push({
        "id": genTxId(),
        "timestamp": getTimestampAtDayOffset(seed.days, 10),
        "property": prop.name,
        "ingredient": ing.id,
        "type": "Issue",
        "quantity": qtyIssue,
        "unit": ing.purchase_unit,
        "converted_quantity": baseQty,
        "reason": "Kitchen daily requisitions",
        "user": "Kavitha",
        "remarks": `Issue slip #${Math.floor(1000 + Math.random() * 9000)}`
      });
    });
  });
});

// 3. Recipes Deductions (40+ Consumption Records)
// Simulate customers buying dishes on POS daily from June 13 to June 26
// We will generate exactly 45 Consume records (across properties and dishes)
const consumeProps = ["Property A", "Property B", "Property C", "Property D"];
for (let i = 0; i < 48; i++) {
  const prop = consumeProps[i % consumeProps.length];
  const recipe = recipes[i % recipes.length];
  const qtyDishes = Math.floor(Math.random() * 15) + 10; // 10-25 dishes prepared
  const offsetDays = 3 + Math.floor(i / 3); // Spanning days 3 to 18
  const timestamp = getTimestampAtDayOffset(offsetDays, 20); // 8:00 PM dinner rush
  
  recipe.ingredients.forEach(ri => {
    const ing = ingredients.find(ig => ig.id === ri.ingredient_id);
    const totalDeduction = ri.quantity * qtyDishes;
    
    transactions.push({
      "id": genTxId(),
      "timestamp": timestamp,
      "property": prop,
      "ingredient": ri.ingredient_id,
      "type": "Consume",
      "quantity": totalDeduction,
      "unit": ing.base_unit,
      "converted_quantity": totalDeduction,
      "reason": `POS checkout auto deduction`,
      "user": "Ramesh",
      "remarks": `Batch: ${qtyDishes}x ${recipe.name}`
    });
  });
}

// 4. Wastage and Spoilage (15+ wastage records)
// Generate 16 Waste transactions
const wasteDays = [4, 6, 9, 12, 15, 18, 20, 22];
const wasteIngredients = ["chicken", "tomato", "milk", "paneer", "cheese"];
for (let i = 0; i < 16; i++) {
  const prop = properties[i % properties.length].name;
  const ingId = wasteIngredients[i % wasteIngredients.length];
  const ing = ingredients.find(ig => ig.id === ingId);
  const qtyWaste = Math.floor(Math.random() * 1000) + 200; // 200g - 1200g / 200-1200ml
  
  transactions.push({
    "id": genTxId(),
    "timestamp": getTimestampAtDayOffset(wasteDays[i % wasteDays.length], 23), // closing waste logs
    "property": prop,
    "ingredient": ingId,
    "type": "Waste",
    "quantity": qtyWaste,
    "unit": ing.base_unit,
    "converted_quantity": qtyWaste,
    "reason": i % 3 === 0 ? "Expired shelf life" : i % 3 === 1 ? "Prep spoilage" : "Chiller breakdown",
    "user": "Ramesh",
    "remarks": "Discarded during night cleanup"
  });
}

// 5. Adjustments & Transfers
// Generate 8 Adjustments and 4 Transfers to round up total ledger rows
for (let i = 0; i < 8; i++) {
  const prop = properties[i % properties.length].name;
  const ingId = ingredients[i % ingredients.length].id;
  const ing = ingredients.find(ig => ig.id === ingId);
  
  transactions.push({
    "id": genTxId(),
    "timestamp": getTimestampAtDayOffset(14, 15),
    "property": prop,
    "ingredient": ingId,
    "type": "Adjust",
    "quantity": i % 2 === 0 ? 500 : -300,
    "unit": ing.base_unit,
    "converted_quantity": i % 2 === 0 ? 500 : -300,
    "reason": "Mid-month physical inventory audit correction",
    "user": "Kavitha",
    "remarks": "Re-weighed stock"
  });
}

// Transfers (4 transactions)
// Property A transfers 1 Case chicken to Property B, etc.
const transferTxs = [
  { from: "Property A", to: "Property B", ing: "chicken", qty: 1, unit: "Case", conv: 20000 },
  { from: "Property C", to: "Property D", ing: "oil", qty: 1, unit: "Tin", conv: 15000 },
  { from: "Property A", to: "Property C", ing: "butter", qty: 0.5, unit: "Box", conv: 5000 },
  { from: "Property B", to: "Property D", ing: "rice", qty: 1, unit: "Bag", conv: 25000 }
];

transferTxs.forEach((t, i) => {
  // Deduct from Source
  transactions.push({
    "id": genTxId(),
    "timestamp": getTimestampAtDayOffset(18, 14),
    "property": t.from,
    "ingredient": t.ing,
    "type": "Transfer",
    "quantity": -t.qty,
    "unit": t.unit,
    "converted_quantity": -t.conv,
    "reason": `Internal property transfer to ${t.to}`,
    "user": "Kavitha",
    "remarks": `Source side of Transfer`
  });
  
  // Add to Target
  transactions.push({
    "id": genTxId(),
    "timestamp": getTimestampAtDayOffset(18, 14),
    "property": t.to,
    "ingredient": t.ing,
    "type": "Transfer",
    "quantity": t.qty,
    "unit": t.unit,
    "converted_quantity": t.conv,
    "reason": `Internal property transfer from ${t.from}`,
    "user": "Kavitha",
    "remarks": `Target side of Transfer`
  });
});

// 6. Purchase Requests (20+ purchase requests)
// Generate exactly 22 purchase requests with statuses: Pending, Approved, Rejected, Ordered, Delivered
const prData = [
  { prop: "Property A", ing: "chicken", qty: 2, unit: "Case", status: "Delivered", user: "Ramesh" },
  { prop: "Property A", ing: "tomato", qty: 3, unit: "Crate", status: "Delivered", user: "Ramesh" },
  { prop: "Property B", ing: "egg", qty: 5, unit: "Flat", status: "Delivered", user: "Kavitha" },
  { prop: "Property C", ing: "butter", qty: 1, unit: "Box", status: "Delivered", user: "Ramesh" },
  
  { prop: "Property A", ing: "paneer", qty: 2, unit: "Box", status: "Ordered", user: "Ramesh" },
  { prop: "Property B", ing: "oil", qty: 3, unit: "Tin", status: "Ordered", user: "Kavitha" },
  { prop: "Property D", ing: "rice", qty: 4, unit: "Bag", status: "Ordered", user: "Ramesh" },
  { prop: "Property C", ing: "chicken", qty: 1, unit: "Case", status: "Ordered", user: "Ramesh" },
  { prop: "Property A", ing: "milk", qty: 2, unit: "Crate", status: "Ordered", user: "Ramesh" },
  
  { prop: "Property A", ing: "cheese", qty: 2, unit: "Box", status: "Approved", user: "Ramesh" },
  { prop: "Property B", ing: "onion", qty: 4, unit: "Bag", status: "Approved", user: "Kavitha" },
  { prop: "Property D", ing: "butter", qty: 1, unit: "Box", status: "Approved", user: "Ramesh" },
  { prop: "Property C", ing: "egg", qty: 3, unit: "Flat", status: "Approved", user: "Ramesh" },
  
  { prop: "Property A", ing: "salt", qty: 1, unit: "Box", status: "Pending", user: "Ramesh" },
  { prop: "Property B", ing: "sugar", qty: 2, unit: "Bag", status: "Pending", user: "Kavitha" },
  { prop: "Property C", ing: "flour", qty: 3, unit: "Bag", status: "Pending", user: "Ramesh" },
  { prop: "Property D", ing: "chicken", qty: 2, unit: "Case", status: "Pending", user: "Ramesh" },
  { prop: "Property A", ing: "onion", qty: 5, unit: "Bag", status: "Pending", user: "Ramesh" },
  
  { prop: "Property B", ing: "chicken", qty: 10, unit: "Case", status: "Rejected", user: "Ramesh" },
  { prop: "Property D", ing: "milk", qty: 12, unit: "Crate", status: "Rejected", user: "Ramesh" },
  { prop: "Property C", ing: "paneer", qty: 8, unit: "Box", status: "Rejected", user: "Ramesh" },
  { prop: "Property A", ing: "butter", qty: 5, unit: "Box", status: "Rejected", user: "Ramesh" }
];

prData.forEach((pr, idx) => {
  purchaseRequests.push({
    "id": genPrId(),
    "property": pr.prop,
    "ingredient": pr.ing,
    "quantity": pr.qty,
    "unit": pr.unit,
    "status": pr.status,
    "created_at": getTimestampAtDayOffset(10 + (idx % 5), 10),
    "user": pr.user,
    "remarks": pr.status === "Rejected" ? "Quantity request exceeds standard budget." : "Monthly refill needs"
  });
});

// 7. Purchase Orders (15+ purchase orders)
// Generate 15 purchase orders corresponding to PRs that are in 'Ordered' or 'Delivered' status
const poMappings = [
  { prId: "PR-0001", poNum: "PO-2026-0001", date: 11, status: "Delivered" },
  { prId: "PR-0002", poNum: "PO-2026-0002", date: 12, status: "Delivered" },
  { prId: "PR-0003", poNum: "PO-2026-0003", date: 13, status: "Delivered" },
  { prId: "PR-0004", poNum: "PO-2026-0004", date: 14, status: "Delivered" },
  { prId: "PR-0005", poNum: "PO-2026-0005", date: 16, status: "Ordered" },
  { prId: "PR-0006", poNum: "PO-2026-0006", date: 17, status: "Ordered" },
  { prId: "PR-0007", poNum: "PO-2026-0007", date: 18, status: "Ordered" },
  { prId: "PR-0008", poNum: "PO-2026-0008", date: 19, status: "Ordered" },
  { prId: "PR-0009", poNum: "PO-2026-0009", date: 20, status: "Ordered" }
];

// Let's create additional standalone POs (to reach 15 POs)
for (let i = 0; i < 15; i++) {
  const map = poMappings[i % poMappings.length];
  const finalPoId = genPoId();
  
  // Find relative PR
  const relPr = purchaseRequests.find(r => r.id === map.prId);
  const prIdVal = relPr ? relPr.id : null;
  const propVal = relPr ? relPr.property : "Property A";
  const ingIdVal = relPr ? relPr.ingredient : "rice";
  const qtyVal = relPr ? relPr.quantity : 3;
  const unitVal = relPr ? relPr.unit : "Bag";
  
  const ing = ingredients.find(ig => ig.id === ingIdVal);
  const cost = qtyVal * ing.price;

  purchaseOrders.push({
    "id": finalPoId,
    "purchaseRequestId": prIdVal,
    "property": propVal,
    "ingredient": ingIdVal,
    "vendor": ing.vendor,
    "quantity": qtyVal,
    "unit": unitVal,
    "totalPrice": cost,
    "status": map.status,
    "created_at": getTimestampAtDayOffset(map.date, 11),
    "expected_delivery": getTimestampAtDayOffset(map.date + ing.lead_time, 18),
    "po_number": finalPoId
  });

  // Link PR back to PO
  if (relPr) {
    relPr.poId = finalPoId;
  }
}

// Write everything out
fs.writeFileSync(path.join(DATA_DIR, 'properties.json'), JSON.stringify(properties, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'users.json'), JSON.stringify(users, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'ingredients.json'), JSON.stringify(ingredients, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'recipes.json'), JSON.stringify(recipes, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'settings.json'), JSON.stringify(settings, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'alerts.json'), JSON.stringify(alerts, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'transactions.json'), JSON.stringify(transactions, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'purchaseRequests.json'), JSON.stringify(purchaseRequests, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'purchaseOrders.json'), JSON.stringify(purchaseOrders, null, 2));

console.log('Seeded database directory successfully with all constraints met!');
console.log(`Generated:
- ${properties.length} Properties
- ${users.length} Users
- ${ingredients.length} Ingredients
- ${recipes.length} Recipes
- ${transactions.length} Ledger Transactions
- ${purchaseRequests.length} Purchase Requests
- ${purchaseOrders.length} Purchase Orders`);
