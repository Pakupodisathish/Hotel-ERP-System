// services/order.service.js — the business logic for creating an order.
// Kept separate from the route so the DB logic lives in one testable place.
// It knows nothing about HTTP or sockets.

const db = require('../models');

async function createOrder({ uuid, outletId, tableId, waiterId, items }) {
  // Idempotency: if this uuid already exists (a retried offline sync), return the
  // existing order instead of creating a duplicate.
  const existing = await db.Order.findOne({ where: { uuid } });
  if (existing) return { order: existing, duplicate: true };

  // 1) Create the order header (3 foreign keys: outlet, table, waiter).
  const order = await db.Order.create({
    uuid,
    outlet_id: outletId,
    dining_table_id: tableId,
    waiter_id: waiterId,
    status: 'sent',
  });

  // 2) One OrderItem per dish, each stamped fired_at = now (drives KDS aging).
  const now = new Date();
  await db.OrderItem.bulkCreate(
    items.map((it) => ({
      order_id: order.id,
      menu_item_id: it.menuItemId,
      qty: it.qty || 1,
      modifiers: it.modifiers || [],
      status: 'new',
      fired_at: now,
    }))
  );

  // 3) Flip the table to 'sent' so the floor plan reflects it.
  await db.DiningTable.update({ status: 'sent' }, { where: { id: tableId } });

  // 4) Return the full order WITH its items (incl. dish name + table label),
  //    so the KDS can render the ticket completely from the socket payload.
  const full = await db.Order.findByPk(order.id, {
    include: [
      { model: db.OrderItem, include: [{ model: db.MenuItem, attributes: ['name'] }] },
      { model: db.DiningTable, attributes: ['label'] },
    ],
  });
  return { order: full, duplicate: false };
}

module.exports = { createOrder };
