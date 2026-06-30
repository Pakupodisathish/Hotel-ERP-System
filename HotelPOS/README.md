# 🏨 HotelPOS

A multi-tenant, real-time Restaurant Point-of-Sale (POS) system designed for complex hotel Food & Beverage operations. 

HotelPOS synchronizes state across four distinct surfaces—Floor Waiters, the Kitchen Display System (KDS), Cashiers, and the Management Dashboard—ensuring that an order fired from a waiter's tablet appears in the kitchen in **under one second**.

---

## ✨ Features & Surfaces

HotelPOS is built as a single unified system providing four isolated views:

1. 🧑‍🍳 **Waiter App (Mobile-First)**
   - Live floor plan showing table statuses (Free, Occupied, Sent to Kitchen).
   - Order pad with item modifiers (e.g., "extra spicy").
   - Real-time updates pushed back to the waiter when the kitchen begins preparing an item.

2. 🔥 **Kitchen Display System (KDS)**
   - Live ticket queue that auto-updates without refreshing.
   - Visual aging: tickets automatically escalate in color (Green → Amber → Red) the longer they wait.
   - Touch-free "Bump" system for fast-paced kitchens.

3. 💳 **Cashier Terminal**
   - Instant access to open tables and live checks.
   - Dynamic taxation engine (CGST + SGST applied at billing).
   - Complex split-bill logic (splitting checks evenly among multiple guests).
   - End-of-night Z-Reports for reconciliation.

4. 📊 **Management Dashboard**
   - Cross-outlet visibility (e.g., viewing Rooftop Bar and Ground Cafe data simultaneously).
   - Real-time revenue and active order tracking.
   - Authorization gate for pending refunds and discounts.

---

## 🏗️ Architecture & Multi-Tenancy

The core engineering challenge of this system is **Tenant Isolation**. A single hotel property runs multiple outlets (e.g., a Rooftop Bar and a Lobby Cafe). 

- **Data Isolation:** Every MySQL query is strictly scoped by `outlet_id` derived securely from the backend session, ensuring data never leaks across boundaries.
- **Real-Time Isolation:** WebSockets (`Socket.IO`) are separated into `rooms` based on the Outlet ID (e.g., `outlet:1`). Waiters and Chefs join only their specific room. The Manager joins *all* relevant rooms, allowing one mechanism to solve both sub-second real-time updates and strict tenant isolation.

---

## 💻 Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React (Vite), TailwindCSS |
| **Backend** | Node.js, Express.js |
| **Real-Time** | Socket.IO (WebSockets) |
| **Database** | MySQL |
| **ORM** | Sequelize |

---

## 🚀 Running the Project Locally

### 1. Database Setup
Ensure you have MySQL running locally on port `3306`. 
Create a new database named `hotelpos`.

### 2. Backend Setup
Navigate to the backend directory, configure your environment, and seed the database.
```bash
cd backend
npm install
```
Create a `.env` file in the `backend` folder:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=hotelpos
PORT=5000
```
Run the server:
```bash
node seed.js    # Populates initial mock data (Users, Tables, Menus)
node index.js   # Starts the Express API and Socket.IO server
```

### 3. Frontend Setup
In a new terminal window, start the React application:
```bash
cd frontend
npm install
npm run dev
```

Visit `http://localhost:3000` to interact with the POS.

---
*Developed by Sathish Pakupodi.*
