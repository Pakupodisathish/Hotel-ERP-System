// services/billing.service.js — all bill math in one place (no HTTP, no sockets).
const db = require('../models');

const GST_RATE = 0.05;                 // food GST = 5% total
const CGST_RATE = GST_RATE / 2;        // 2.5% central
const SGST_RATE = GST_RATE / 2;        // 2.5% state
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100; // money-safe round

// Build an itemised check for ONE order (computed live, never stored).
async function buildCheck(orderId) {
  const order = await db.Order.findByPk(orderId, {
    include: [
      { model: db.OrderItem, include: [{ model: db.MenuItem, attributes: ['name', 'price'] }] },
      { model: db.DiningTable, attributes: ['id', 'label'] },
      { model: db.Payment },
    ],
  });
  if (!order) throw new Error('Order not found');

  // Per-item line totals. Price comes from the DB MenuItem, NOT the client.
  const items = order.OrderItems.map((it) => {
    const base = Number(it.MenuItem.price);                  // DECIMAL "250.00" -> 250
    const mods = (it.modifiers || []).reduce((s, m) => s + Number(m.price_delta || 0), 0);
    const unitPrice = round2(base + mods);
    return {
      id: it.id,
      name: it.MenuItem.name,
      qty: it.qty,
      unitPrice,
      modifiers: it.modifiers || [],
      lineTotal: round2(unitPrice * it.qty),
    };
  });

  const subtotal = round2(items.reduce((s, i) => s + i.lineTotal, 0));
  const cgst = round2(subtotal * CGST_RATE);
  const sgst = round2(subtotal * SGST_RATE);

  // Apply any manager-APPROVED discounts on this order (the gate's downstream effect).
  const approvedDiscounts = await db.Approval.findAll({
    where: { order_id: orderId, type: 'discount', status: 'approved' },
  });
  const discount = round2(approvedDiscounts.reduce((s, a) => s + Number(a.amount || 0), 0));

  const total = round2(subtotal + cgst + sgst - discount);

  // How much is already paid (sum of Payment rows — supports split bills).
  const paid = round2((order.Payments || []).reduce((s, p) => s + Number(p.amount), 0));
  const balance = round2(total - paid);

  return {
    orderId: order.id,
    tableId: order.DiningTable?.id,
    table: order.DiningTable?.label,
    items, subtotal, cgst, sgst, discount, total, paid, balance,
  };
}

// End-of-night Z-report: totals grouped by method + reconcile check.
async function zreport(outletId) {
  const orders = await db.Order.findAll({
    where: { outlet_id: outletId, status: 'paid' },
    include: [{ model: db.Payment }],
  });

  const byMethod = { cash: 0, card: 0, upi: 0 };
  let collected = 0;
  for (const o of orders) {
    for (const p of o.Payments) {
      byMethod[p.method] = round2(byMethod[p.method] + Number(p.amount));
      collected = round2(collected + Number(p.amount));
    }
  }

  // Reconcile: collected money vs the sum of each paid order's computed total.
  let billed = 0;
  for (const o of orders) {
    const check = await buildCheck(o.id);
    billed = round2(billed + check.total);
  }

  return {
    orderCount: orders.length,
    byMethod,
    collected,
    billed,
    reconciled: Math.abs(collected - billed) < 0.01, // float-safe equality
  };
}

module.exports = { buildCheck, zreport, round2 };
