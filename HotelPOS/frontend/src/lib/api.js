// lib/api.js — tiny fetch helpers so pages don't repeat boilerplate.
// Calls go to /api/... which Vite proxies to the backend on :5000.

export async function get(path) {
  const res = await fetch(path);
  return res.json();
}

export async function post(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

export async function patch(path, body) {
  const res = await fetch(path, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}
