// routes/orderItems.js — the KDS endpoints.
// GET current tickets (load on mount) + PATCH a ticket's status (the bump).

const express = require('express');
const router = express.Router();
const db = require('../models');
const { emitToOutlet } = require('../sockets/io');

// StockRoom integration config — URL comes from .env (never hardcoded).
// CORS: StockRoom backend uses cors() with no restrictions, so cross-origin calls from
// this server are accepted. Outlet → Property mapping: 1=A, 2=B.
const STOCKROOM_URL = process.env.STOCKROOM_URL || 'http://localhost:5001';
const OUTLET_TO_PROPERTY = { 1: 'Property A', 2: 'Property B' };

// Flatten an OrderItem (+ its order + dish) into a simple ticket the KDS can render.
function toTicket(item) {
  return {
    id: item.id,
    status: item.status,
    qty: item.qty,
    modifiers: item.modifiers || [],
    fired_at: item.fired_at,
    name: item.MenuItem ? item.MenuItem.name : 'Item',
    table: item.Order && item.Order.DiningTable ? item.Order.DiningTable.label : '',
    outletId: item.Order ? item.Order.outlet_id : null,
  };
}

// GET /api/order-items/outlet/:id/tickets — open tickets for one outlet (load on mount).
router.get('/outlet/:id/tickets', async (req, res) => {
  try {
    const items = await db.OrderItem.findAll({
      where: { status: ['new', 'preparing', 'ready'] }, // not completed
      include: [
        { model: db.MenuItem, attributes: ['name'] },
        {
          model: db.Order,
          attributes: ['outlet_id'],
          where: { outlet_id: req.params.id },           // isolation
          include: [{ model: db.DiningTable, attributes: ['label'] }],
        },
      ],
      order: [['fired_at', 'ASC']],                       // oldest first
    });
    res.json(items.map(toTicket));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/order-items/:id — the bump. Update status + broadcast to the outlet.
router.patch('/:id', async (req, res) => {
  try {
    const { status } = req.body;

    // Update status (+ completed_at when finishing).
    const patch = { status };
    if (status === 'completed') patch.completed_at = new Date();
    await db.OrderItem.update(patch, { where: { id: req.params.id } });

    // We need the outlet id to emit into the right room. Fetch it via the order.
    const item = await db.OrderItem.findByPk(req.params.id, {
      include: [
        { model: db.Order, attributes: ['outlet_id', 'dining_table_id'] },
        { model: db.MenuItem, attributes: ['name', 'recipe_id'] }, // grab recipe_id
      ],
    });
    const outletId = item.Order.outlet_id;

    // ── StockRoom Integration ─────────────────────────────────────────────────
    // When a dish is COMPLETED (chef bumps it), auto-deduct its recipe
    // ingredients from the StockRoom inventory ledger via the POS order API.
    if (status === 'completed' && item.MenuItem && item.MenuItem.recipe_id) {
      const property = OUTLET_TO_PROPERTY[outletId] || 'A';
      try {
        const response = await fetch(`${STOCKROOM_URL}/api/pos/order`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            property,
            dishId: item.MenuItem.recipe_id,
            quantity: item.qty,
          }),
        });
        console.log(`📦 StockRoom: deducted recipe "${item.MenuItem.recipe_id}" x${item.qty} for property ${property}`);
      } catch (stockErr) {
        // Don't fail the KDS bump if StockRoom is down — log and continue.
        console.warn('⚠️  StockRoom call failed (non-critical):', stockErr.message);
      }
    }
    // ─────────────────────────────────────────────────────────────────────────

    // Broadcast: both the KDS and the waiter react to this one event.
    emitToOutlet(outletId, 'item:status', {
      orderItemId: Number(req.params.id),
      status,
      tableId: item.Order.dining_table_id,
    });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

