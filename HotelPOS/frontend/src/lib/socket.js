// lib/socket.js — one shared Socket.IO connection for the whole app.
// joinOutlet() puts this browser in an outlet's room so it receives that
// outlet's live events (table:status, order:new, etc.).
// On reconnect the server forgets room memberships, so we re-join automatically.

import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', {
  reconnectionDelay: 500,       // retry quickly
  reconnectionAttempts: Infinity,
});

// Track the last outlet/outlets joined so we can re-join on reconnect.
let _lastOutletId = null;
let _lastOutletIds = null;     // manager joins many

export function joinOutlet(outletId) {
  _lastOutletId = outletId;
  socket.emit('join', { outletId });
}

export function joinManyOutlets(outletIds) {
  _lastOutletIds = outletIds;
  socket.emit('joinMany', { outletIds });
}

// Re-join rooms after a reconnect (server forgets them on disconnect).
socket.on('connect', () => {
  if (_lastOutletIds) socket.emit('joinMany', { outletIds: _lastOutletIds });
  else if (_lastOutletId) socket.emit('join', { outletId: _lastOutletId });
});

export default socket;
