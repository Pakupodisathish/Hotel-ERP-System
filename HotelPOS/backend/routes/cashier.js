// routes/cashier.js — cashier REST endpoints. Thin: parse, call service, emit, respond.
const express = require('express');
const router = express.Router();
const db = require('../models');
const { buildCheck, zreport } = require('../services/billing.service');
const { requestApproval } = require('../services/approval.service');
const { emitToOutlet } = require('../sockets/io');

// GET /api/cashier/outlet/:id/open-tables — tables with an unpaid order.
router.get('/outlet/:id/open-tables', async (req, res) => {
  try {
    const orders = await db.Order.findAll({
      where: { outlet_id: req.params.id, status: ['open', 'sent', 'served'] },
      include: [{ model: db.DiningTable, attributes: ['id', 'label'] }],
      order: [['createdAt', 'ASC']],
    });
    res.json(orders.map((o) => ({
      orderId: o.id,
      tableId: o.DiningTable?.id,
      table: o.DiningTable?.label,
    })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/cashier/orders/:id/check — itemised bill w/ CGST+SGST+total+balance.
router.get('/orders/:id/check', async (req, res) => {
  try {
    res.json(await buildCheck(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/cashier/orders/:id/pay  body: { method, amount, splitGroup }
router.post('/orders/:id/pay', async (req, res) => {
  try {
    const { method, amount, splitGroup = 1 } = req.body;
    const orderId = req.params.id;

    // 1) Record this payment (one row — split bills produce several).
    await db.Payment.create({ order_id: orderId, method, amount, split_group: splitGroup });

    // 2) Recompute the balance after this payment.
    const check = await buildCheck(orderId);

    let freed = false;
    if (check.balance <= 0) {
      // 3) Fully paid → close the order.
      await db.Order.update({ status: 'paid' }, { where: { id: orderId } });

      // 4) Reset the table to FREE immediately in the DB.
      //    This is the source of truth: any page refresh or new login
      //    will see the table as available — not stuck as 'paid'.
      await db.DiningTable.update({ status: 'free' }, { where: { id: check.tableId } });

      // 5) Tell the outlet room → the waiter's floor plan updates live.
      const order = await db.Order.findByPk(orderId, { attributes: ['outlet_id'] });
      emitToOutlet(order.outlet_id, 'table:freed', { tableId: check.tableId });
      freed = true;
    }

    // 5) Return a receipt snapshot.
    res.json({ receipt: check, payment: { method, amount, splitGroup }, freed });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/cashier/orders/:id/request-discount  { amount, outletId, requestedBy }
// Triggers the approval GATE: creates a pending request and notifies the manager.
router.post('/orders/:id/request-discount', async (req, res) => {
  try {
    const { amount, outletId, requestedBy } = req.body;
    const ap = await requestApproval({
      orderId: req.params.id, outletId, type: 'discount', amount, requestedBy,
    });
    emitToOutlet(outletId, 'approval:new', ap); // manager (in the room) sees it live
    res.status(201).json(ap);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/cashier/outlet/:id/zreport — end-of-night totals.
router.get('/outlet/:id/zreport', async (req, res) => {
  try {
    res.json(await zreport(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
