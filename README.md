# 🏨 Unified Hotel ERP System: HotelPOS + StockRoom

![Status](https://img.shields.io/badge/Status-Production_Ready-brightgreen)
![Tech Stack](https://img.shields.io/badge/Stack-React%20%7C%20Node.js%20%7C%20Socket.IO%20%7C%20MySQL-blue)

Welcome to the Unified Hotel ERP System. This repository contains a fully integrated, real-time hotel management suite that bridges the gap between **Front-of-House (HotelPOS)** and **Back-of-House (StockRoom)** operations.

---

## 🚀 The Vision: Zero Manual Entry

Traditionally, restaurants and hotels struggle with inventory blind spots. When a dish is sold, inventory isn't updated until a manual audit happens at the end of the week. 

We solved this. **When a chef marks a dish as "Completed" on the Kitchen Display System (KDS), the exact raw ingredients are instantly and automatically deducted from the storeroom inventory.** 

## 🏗️ System Architecture

The system is split into two independent but interconnected microservices:

1. **HotelPOS**: Manages tables, waiters, live kitchen display screens (KDS), billing, and customer orders.
2. **StockRoom**: An immutable ledger-based inventory system that tracks raw ingredients, predictive par levels, and purchase orders.

```mermaid
graph TD
    subgraph "HotelPOS (Front-of-House)"
        W[Waiter Tablet] -- "Fires Order" --> B1[HotelPOS Backend]
        B1 -- "Socket.IO" --> KDS[Kitchen Display Screen]
        KDS -- "Chef Bumps Ticket" --> B1
    end

    subgraph "StockRoom (Back-of-House)"
        B2[StockRoom Backend] -- "Deducts Inventory" --> DB[(MySQL DB)]
        DB -- "Low Stock Alert" --> C[Head Chef Dashboard]
        C -- "Raises Request" --> M[F&B Manager]
    end

    B1 -- "REST API (POST /api/pos/order)" --> B2
```

## 🔄 The Core Workflow (How It Works)

1. **Order Fired**: A Waiter adds "Paneer Tikka" to Table 1 and fires the order.
2. **Live KDS Update**: The ticket appears instantly on the Kitchen Display System via Socket.IO.
3. **The Kitchen Bump**: The Chef prepares the dish and clicks "Bump" to cycle the status (`new` ➔ `preparing` ➔ `ready` ➔ `completed`).
4. **The Integration Trigger**: On `completed`, HotelPOS calls the StockRoom API.
5. **Automated Deduction**: StockRoom matches the dish to its recipe (`paneer_curry`) and deducts the exact raw materials (e.g., -200g Paneer, -50ml Milk) from the property's ledger.
6. **Predictive Alerts**: If Paneer drops below the set "par level", a predictive alert instantly appears on the Head Chef's dashboard to order more.

## 🛠️ Tech Stack

### HotelPOS
* **Frontend**: React, TailwindCSS, Vite
* **Backend**: Node.js, Express, Sequelize (SQLite for fast local setup)
* **Real-time**: Socket.IO

### StockRoom
* **Frontend**: React, TailwindCSS, Vite
* **Backend**: Node.js, Express, TypeScript
* **Database**: MySQL (Immutable ledger architecture)

---

## 📂 Repository Structure

```text
Hotel-ERP-System/
├── HotelPOS/               # Front-of-House System
│   ├── frontend/           # React app (Port 3000)
│   └── backend/            # Express app (Port 5000)
│
└── stock-room/             # Back-of-House System
    ├── client/             # React app (Port 3001)
    └── server/             # Express app (Port 5001)
```

---

## ⚡ Quick Start Guide

To run the entire system locally, you need 4 terminal windows running concurrently.

### 1. Database Setup (MySQL)
Ensure MySQL is running and execute:
```sql
CREATE DATABASE IF NOT EXISTS stockroom;
```

### 2. Start StockRoom (Backend & Frontend)
```bash
# Terminal 1: StockRoom Server
cd stock-room/server
npm install
npx tsx src/db/init.ts  # Seeds the database
npx tsx src/index.ts    # Starts on Port 5001

# Terminal 2: StockRoom Client
cd stock-room/client
npm install
npm run dev             # Starts on Port 3001
```

### 3. Start HotelPOS (Backend & Frontend)
```bash
# Terminal 3: HotelPOS Backend
cd HotelPOS/backend
npm install
node seed.js            # Seeds SQLite database
node index.js           # Starts on Port 5000

# Terminal 4: HotelPOS Frontend
cd HotelPOS/frontend
npm install
npm run dev             # Starts on Port 3000
```

> **Note:** Make sure you create the respective `.env` files in both backend directories. Reference the individual technical READMEs inside `HotelPOS/` and `stock-room/` for specific environment variable configurations.
