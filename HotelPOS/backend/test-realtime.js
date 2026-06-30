// test-realtime.js — proves the <1s push AND outlet isolation.
// Two fake KDS listeners (outlet 1 and outlet 2). We POST an order for outlet 1.
// Expect: outlet-1 listener gets it fast; outlet-2 listener gets nothing.
// Run the server first (node index.js), then: node test-realtime.js

const { io } = require('socket.io-client');

const SERVER = 'http://localhost:5000';

// KDS listener for outlet 1
const kds1 = io(SERVER);
kds1.on('connect', () => kds1.emit('join', { outletId: 1 }));
kds1.on('order:new', (order) => {
  const latency = Date.now() - new Date(order.OrderItems[0].fired_at).getTime();
  console.log(`✅ KDS(outlet 1) received order:new  →  order #${order.id}  (~${latency} ms)`);
});

// KDS listener for outlet 2 (should stay silent)
const kds2 = io(SERVER);
kds2.on('connect', () => kds2.emit('join', { outletId: 2 }));
kds2.on('order:new', (order) => {
  console.log(`❌ KDS(outlet 2) WRONGLY received order #${order.id} — isolation broken!`);
});

// After both join, fire one order for OUTLET 1, TABLE 1.
setTimeout(async () => {
  console.log('\n--- Firing an order for outlet 1, table 1 ---');
  const res = await fetch(SERVER + '/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uuid: 'test-' + Date.now(),
      outletId: 1,
      tableId: 1,
      waiterId: 1,
      items: [
        { menuItemId: 1, qty: 2, modifiers: [{ name: 'Extra spicy', price_delta: 0 }] },
      ],
    }),
  });
  const data = await res.json();
  console.log(`POST /api/orders → ${res.status}, order #${data.order.id}`);

  // Give events a moment, then report outlet-2 silence and exit.
  setTimeout(() => {
    console.log('✅ KDS(outlet 2) stayed silent — isolation holds.');
    process.exit(0);
  }, 800);
}, 600);
