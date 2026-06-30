// services/manager.service.js — cross-outlet live summary for the manager.
const db = require('../models');
const { buildCheck } = require('./billing.service');

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Summary for ONE outlet: revenue (paid), order count, top items, reconcile, open tables.
async function outletSummary(outletId) {
  const outlet = await db.Outlet.findByPk(outletId, { attributes: ['id', 'name'] });

  // Paid orders + their payments → revenue and method split.
  const paidOrders = await db.Order.findAll({
    where: { outlet_id: outletId, status: 'paid' },
    include: [{ model: db.Payment }],
  });

  const byMethod = { cash: 0, card: 0, upi: 0 };
  let revenue = 0;
  for (const o of paidOrders) {
    for (const p of o.Payments) {
      byMethod[p.method] = round2(byMethod[p.method] + Number(p.amount));
      revenue = round2(revenue + Number(p.amount));
    }
  }

  // Reconcile: collected vs billed (consistent with the cashier Z-report).
  let billed = 0;
  for (const o of paidOrders) billed = round2(billed + (await buildCheck(o.id)).total);
  const reconciled = Math.abs(revenue - billed) < 0.01;

  // Top-moving items: qty per menu item across this outlet's order items.
  const items = await db.OrderItem.findAll({
    include: [
      { model: db.MenuItem, attributes: ['name'] },
      { model: db.Order, attributes: [], where: { outlet_id: outletId } },
    ],
  });
  const counts = {};
  for (const it of items) {
    const name = it.MenuItem?.name || 'Item';
    counts[name] = (counts[name] || 0) + it.qty;
  }
  const topItems = Object.entries(counts)
    .map(([name, qty]) => ({ name, qty }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  // Open tables (live activity indicator).
  const openTables = await db.Order.count({
    where: { outlet_id: outletId, status: ['open', 'sent', 'served'] },
  });

  return {
    outletId: outlet.id, outlet: outlet.name,
    revenue, byMethod, orderCount: paidOrders.length,
    reconciled, topItems, openTables,
  };
}

// Summary across many outlets (the manager's scope).
async function summary(outletIds) {
  return Promise.all(outletIds.map((id) => outletSummary(id)));
}

module.exports = { summary, outletSummary };
