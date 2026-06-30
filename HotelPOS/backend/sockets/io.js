// sockets/io.js — the WebSocket layer.
// Creates ONE Socket.IO server, lets clients join their outlet's "room",
// and exposes emitToOutlet() so any route can push a message to a room.

const { Server } = require('socket.io');

let io; // module-level so initSocket() can create it and emitToOutlet() can reuse it.

// Called once at startup (from index.js) with the raw http server.
function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: '*' } }); // allow the React app to connect

  // Runs every time a browser (waiter / KDS / cashier / manager) connects.
  io.on('connection', (socket) => {
    // Client says "I belong to outlet N" → put this connection in that room.
    socket.on('join', ({ outletId }) => {
      socket.join('outlet:' + outletId);
      console.log(`socket ${socket.id} joined outlet:${outletId}`);
    });

    // Manager: join several outlet rooms at once (cross-outlet view).
    socket.on('joinMany', ({ outletIds }) => {
      (outletIds || []).forEach((id) => socket.join('outlet:' + id));
      console.log(`socket ${socket.id} joined outlets ${outletIds}`);
    });
  });

  return io;
}

// The ONE helper every route uses to push an event into a single outlet's room.
function emitToOutlet(outletId, event, payload) {
  io.to('outlet:' + outletId).emit(event, payload);
}

module.exports = { initSocket, emitToOutlet };
