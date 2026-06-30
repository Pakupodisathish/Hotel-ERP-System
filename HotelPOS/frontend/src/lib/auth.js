// lib/auth.js — stores the logged-in identity.
// Uses sessionStorage (PER TAB) so each browser tab can be a different role —
// handy for demoing waiter / kitchen / cashier / manager side by side.

const KEY = 'hotelpos_user';

export function getUser() {
  const raw = sessionStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : null;
}

export function setUser(u) {
  sessionStorage.setItem(KEY, JSON.stringify(u));
}

export function logout() {
  sessionStorage.removeItem(KEY);
  window.location.href = '/';
}

// Which surface each role lands on after login.
export const ROLE_HOME = {
  waiter: '/waiter',
  chef: '/kds',
  cashier: '/cashier',
  manager: '/manager',
};
