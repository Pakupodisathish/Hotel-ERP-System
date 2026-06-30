// routes/orders.js — REST endpoint POST /api/orders.
// Receives the HTTP request, calls the service, then pushes the new ticket
// to the kitchen over the socket. This is where the <1s requirement happens.

const express = require('express');
const router = express.Router();
const db = require('../models');
const { createOrder } = require('../services/order.service');
const { emitToOutlet } = require('../sockets/io');

// POST /api/orders  body: { uuid, outletId, tableId, waiterId, items:[{menuItemId, qty, modifiers}] }
router.post('/', async (req, res) => {
  try {
    const { uuid, outletId, tableId, waiterId, items } = req.body;
    const { order, duplicate } = await createOrder({ uuid, outletId, tableId, waiterId, items });

    // Only alert the kitchen for a genuinely new order (not a retried resync).
    if (!duplicate) {
      emitToOutlet(outletId, 'order:new', order);                 // ← the heart of the 30%
      emitToOutlet(outletId, 'table:status', { tableId, status: 'sent' });
    }

    res.status(201).json({ order, duplicate });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/orders/sync — flush a batch of orders queued while the waiter was offline.
// Idempotent: createOrder de-dupes by uuid, so re-syncing never double-creates.
router.post('/sync', async (req, res) => {
  try {
    const { orders } = req.body; // [{ uuid, outletId, tableId, waiterId, items }]
    const results = [];
    for (const o of orders || []) {
      const { order, duplicate } = await createOrder(o);
      if (!duplicate) {
        emitToOutlet(o.outletId, 'order:new', order);
        emitToOutlet(o.outletId, 'table:status', { tableId: o.tableId, status: 'sent' });
      }
      results.push({ uuid: o.uuid, orderId: order.id, duplicate });
    }
    res.json({ synced: results.length, results });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/orders/table/:tableId/active — the table's current unpaid order + item statuses.
// Lets the waiter see what's on a table and each item's kitchen status, without asking the kitchen.
router.get('/table/:tableId/active', async (req, res) => {
  try {
    const order = await db.Order.findOne({
      where: { dining_table_id: req.params.tableId, status: ['open', 'sent', 'served'] },
      include: [{ model: db.OrderItem, include: [{ model: db.MenuItem, attributes: ['name'] }] }],
      order: [['createdAt', 'DESC']],
    });
    if (!order) return res.json(null);
    res.json({
      orderId: order.id,
      items: order.OrderItems.map((it) => ({
        id: it.id,
        name: it.MenuItem?.name || 'Item',
        qty: it.qty,
        modifiers: it.modifiers || [],
        status: it.status, // new | preparing | ready | completed
      })),
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
