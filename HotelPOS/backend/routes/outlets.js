// routes/outlets.js — read-only routes the waiter screen needs.
// Both filter by outlet_id → the isolation rule applied to reads.

const express = require('express');
const router = express.Router();
const db = require('../models');

// GET /api/outlets/:id/tables — the floor plan: all tables of one outlet.
router.get('/:id/tables', async (req, res) => {
  try {
    const tables = await db.DiningTable.findAll({
      where: { outlet_id: req.params.id },
      order: [['id', 'ASC']],
    });
    res.json(tables);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/outlets/:id/menu — that outlet's menu items (outlet-specific).
router.get('/:id/menu', async (req, res) => {
  try {
    const menu = await db.MenuItem.findAll({
      where: { outlet_id: req.params.id },
      order: [['category', 'ASC'], ['id', 'ASC']],
    });
    res.json(menu);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
