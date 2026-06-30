// services/approval.service.js — the permission gate for discounts/refunds.
const db = require('../models');

// Create a PENDING approval. The discount/refund is NOT applied yet — it's blocked.
async function requestApproval({ orderId, outletId, type, amount, requestedBy }) {
  return db.Approval.create({
    order_id: orderId, outlet_id: outletId, type, amount,
    status: 'pending', requested_by: requestedBy,
  });
}

// Manager decides. Flipping the status IS the gate (we record who + the decision).
async function decideApproval({ approvalId, status, approvedBy }) {
  await db.Approval.update(
    { status, approved_by: approvedBy },
    { where: { id: approvalId } }
  );
  return db.Approval.findByPk(approvalId);
}

async function listApprovals(outletIds, status = 'pending') {
  return db.Approval.findAll({
    where: { outlet_id: outletIds, status },
    order: [['createdAt', 'DESC']],
  });
}

module.exports = { requestApproval, decideApproval, listApprovals };
