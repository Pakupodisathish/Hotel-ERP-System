// lib/useAging.js — a one-second "tick" so components re-render and can recompute
// ticket age/colour from fired_at, even when no new server event arrives.

import { useState, useEffect } from 'react';

export function useTick(ms = 1000) {
  const [, setN] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setN((n) => n + 1), ms); // bump a counter every second
    return () => clearInterval(id);                        // stop the timer on unmount
  }, [ms]);
}

// The KDS status lifecycle: each bump moves one step forward.
export function nextStatus(current) {
  const flow = { new: 'preparing', preparing: 'ready', ready: 'completed' };
  return flow[current];
}
