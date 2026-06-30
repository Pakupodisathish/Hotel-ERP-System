# StockRoom - Hotel Raw Material Management ERP

StockRoom is a full-stack raw material management system designed for hotel outlets. It tracks inventory, cost variances, recipe consumption, wastage, and supply requests across multiple properties, with **zero external installation requirements** (no Docker, no external databases, no SQL setups). It works completely locally on any laptop using simple JSON file repository drivers.

---

## 🚀 Quick Start Instructions

Only **Node.js** and **npm** are required to run the entire system.

### 1. Install Dependencies
Install all package dependencies for the parent, Express server, and React client concurrently:
```bash
npm run install:all
```

### 2. Run in Development Mode
Fire up both the backend API and the Vite frontend simultaneously:
```bash
npm run dev
```
Once launched:
*   **Vite Frontend Dev Server**: [http://localhost:5173](http://localhost:5173) (automatically handles dev proxies to api)
*   **Express Backend API Server**: [http://localhost:3000](http://localhost:3000)

### 3. Run Verification Tests
To run programmatic integrity audits checking conversion metrics, isolated property stock deltas, and file read/writes:
```bash
node server/src/utils/verify_calculations.js
```

---

## 📐 System Architecture & Folders

StockRoom follows Clean Architecture separation. It separates concerns between JSON storage files, database repositories, API controllers, and React UI layout routes.

```
stock_Project/
├── package.json               # Parent package file (starts concurrently)
├── seed.js                    # Procedural high-volume database generator
├── data/                      # Local JSON Database file stores
│   ├── properties.json        # Hotel Properties A, B, C, D
│   ├── users.json             # Fake users list (Kavitha, Ramesh, Arjun, Meena)
│   ├── ingredients.json       # Master items list with par levels & vendor prices
│   ├── recipes.json           # Recipe ingredient lists (Butter Chicken, Fried Rice, etc.)
│   ├── transactions.json      # Immutable ledger transactions
│   ├── purchaseRequests.json  # Chef supply requests
│   └── purchaseOrders.json    # Consolidated Vendor orders
├── server/                    # Node.js + Express API Backend (TypeScript)
│   ├── src/
│   │   ├── index.ts           # Bootstraps Express server (port 3000)
│   │   ├── types.ts           # Unified data models
│   │   ├── repositories/      # File Read/Write Repository Layer
│   │   │   ├── BaseRepository.ts # Atomic fs write lock utility
│   │   │   └── index.ts       # Singleton repository handlers
│   │   ├── controllers/       # API controllers (routes mapping handler)
│   │   └── services/          # Dynamic Ledger stock calculations & analytics
└── client/                    # React + Vite Frontend (TypeScript + Tailwind)
    ├── src/
    │   ├── main.tsx           # React bootstrap entry point
    │   ├── index.css          # Tailwind directives & custom scrollbars
    │   ├── App.tsx            # Main router structure & simulator controls header
    │   ├── hooks/             # AppContext (Real-time polling state & offline storage)
    │   ├── components/        # Custom shadcn UI components (Card, Button, Dialog)
    │   └── pages/             # Layout panels (StoreKeeper, Chef, Manager, Purchase)
```

---

## 🧾 The Immutable Ledger Stock Model

To prevent records from drifting from actual counts, **StockRoom does not store mutable stock totals directly**. Stock balances are calculated on-the-fly by processing the entire ledger transaction history (`data/transactions.json`).

### 1. Storeroom Inventory Calculation
Storeroom inventory represents bulk packages received at the dock before issuing:
$$\text{Store Stock} = \sum(\text{Receive}) - \sum(\text{Issue}) - \sum(\text{Waste}_{\text{store}}) \pm \sum(\text{Adjust}_{\text{store}}) \pm \sum(\text{Transfer})$$

### 2. Kitchen Outlet Inventory Calculation
Kitchen inventory represents items issued for prep and depleted via recipes or kitchen wastage:
$$\text{Kitchen Stock} = \sum(\text{Issue}) - \sum(\text{Consume}) - \sum(\text{Waste}_{\text{kitchen}}) \pm \sum(\text{Adjust}_{\text{kitchen}})$$

### 3. Total Property Inventory
$$\text{Total Property Stock} = \text{Store Stock} + \text{Kitchen Stock}$$

---

## 🔄 Unit Conversion Engine

StockRoom ensures ingredients are ordered in standard purchase packages (`Case`, `Crate`, `Flat`, `Tin`, `Bag`, `Box`) but consumed in base prep units (`g`, `ml`, `piece`). 

*   **No Precision Loss**: The backend processes and saves all ledger transactions converted to base units.
*   **Automatic Translation**: For example:
    *   `1 Case Chicken` $\rightarrow$ Converted to `20,000 g` in ledger.
    *   `1 flat Eggs` $\rightarrow$ Converted to `30 pieces` in ledger.
    *   `1 Tin Cooking Oil` $\rightarrow$ Converted to `15,000 ml` in ledger.

---

## 💼 Role Context & Demo Workflows

1.  **Store Keeper (Kavitha)**: Logs incoming deliveries against purchase orders (supporting short/damaged quantities), issues materials to kitchen, and runs physical inventory counts.
    *   *Offline Sync*: Simulator Offline Mode queues transactions in `localStorage`. They sync automatically to the Node server once flipped back Online.
2.  **Head Chef (Ramesh)**: Queries live stocks and reviews par levels. Logs manual meal prep (auto-deducting raw ingredients from kitchen stock based on recipes) and raises needs requests.
    *   *Predictive Alerts*: Integrates average usage rates to calculate exactly how many days of stock remain before running out.
3.  **F&B Manager (Arjun)**: Reviews food cost telemetry graphs. Approves or adjusts needs requests.
    *   *Audit Reconciliation*: Compares actual storeroom issues against theoretical POS recipe consumption, tracking leakage costs and logging explanations directly into the ledger.
4.  **Purchase Manager (Meena)**: Reviews aggregated chain stock matrix. Consolidates approved requests into vendor purchase orders and exports PO invoice sheets to PDF/CSV.
