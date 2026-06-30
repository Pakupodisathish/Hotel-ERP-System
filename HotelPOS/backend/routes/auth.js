// routes/auth.js — fake auth (the PDF allows mocked auth).
// Pick a seeded user → get their identity (role + outlet scope). No passwords.

const express = require('express');
const router = express.Router();
const db = require('../models');

// Shape a User row into the identity the frontend stores.
function toIdentity(u) {
  return {
    id: u.id,
    name: u.name,
    role: u.role,
    outletId: u.outlet_id,
    outletName: u.Outlet ? u.Outlet.name : null,
    managedOutlets: u.managed_outlets || null, // managers only
  };
}

// GET /api/auth/users — the list to log in as.
router.get('/users', async (req, res) => {
  try {
    const users = await db.User.findAll({
      include: [{ model: db.Outlet, attributes: ['name'] }],
      order: [['id', 'ASC']],
    });
    res.json(users.map(toIdentity));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/auth/login { userId } — returns the identity.
router.post('/login', async (req, res) => {
  try {
    const u = await db.User.findByPk(req.body.userId, {
      include: [{ model: db.Outlet, attributes: ['name'] }],
    });
    if (!u) return res.status(404).json({ error: 'User not found' });
    res.json(toIdentity(u));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
