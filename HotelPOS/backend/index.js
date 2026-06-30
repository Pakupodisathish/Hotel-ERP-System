// index.js — boots the backend: Express (REST) + Socket.IO (WebSocket) on one port.
const express = require('express');
const http = require('http');                      // raw http server (Socket.IO needs it)
const cors = require('cors');
const db = require('./models');
const { initSocket } = require('./sockets/io');
const orderRoutes = require('./routes/orders');
const outletRoutes = require('./routes/outlets');
const orderItemRoutes = require('./routes/orderItems');
const cashierRoutes = require('./routes/cashier');
const managerRoutes = require('./routes/manager');
const authRoutes = require('./routes/auth');

const app = express();
app.use(cors());            // allow the React app (port 3000) to call us (port 5000)
app.use(express.json());    // parse JSON request bodies into req.body

// Health check — confirm the server is alive.
app.get('/health', (req, res) => res.json({ ok: true, service: 'hotelpos' }));

// Mount the REST routes.
app.use('/api/orders', orderRoutes);
app.use('/api/outlets', outletRoutes);
app.use('/api/order-items', orderItemRoutes);
app.use('/api/cashier', cashierRoutes);
app.use('/api/manager', managerRoutes);
app.use('/api/auth', authRoutes);

// Wrap Express in a raw http server so REST and WebSocket share port 5000.
const server = http.createServer(app);
initSocket(server);         // attach Socket.IO to that same server

const PORT = 5000;
db.sequelize.authenticate()                 // make sure the DB connection works...
  .then(() => server.listen(PORT, () =>      // ...then listen on the http SERVER (not app)
    console.log(`✅ Backend + Socket.IO on http://localhost:${PORT}`)))
  .catch(err => console.error('❌ DB connection failed:', err.message));
