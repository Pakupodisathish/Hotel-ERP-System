// routes/manager.js — manager dashboard endpoints (cross-outlet summary + approvals).
const express = require('express');
const router = express.Router();
const { summary } = require('../services/manager.service');
const { decideApproval, listApprovals } = require('../services/approval.service');
const { emitToOutlet } = require('../sockets/io');

// Parse "1,2" → [1, 2].
const parseIds = (q) => String(q || '').split(',').filter(Boolean).map(Number);

// GET /api/manager/summary?outletIds=1,2
router.get('/summary', async (req, res) => {
  try {
    res.json(await summary(parseIds(req.query.outletIds)));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/manager/approvals?outletIds=1,2&status=pending
router.get('/approvals', async (req, res) => {
  try {
    res.json(await listApprovals(parseIds(req.query.outletIds), req.query.status || 'pending'));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PATCH /api/manager/approvals/:id  { status, approvedBy }
router.patch('/approvals/:id', async (req, res) => {
  try {
    const { status, approvedBy } = req.body;
    const updated = await decideApproval({ approvalId: req.params.id, status, approvedBy });
    emitToOutlet(updated.outlet_id, 'approval:resolved', {
      id: updated.id, status, orderId: updated.order_id, type: updated.type,
    });
    res.json(updated);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
