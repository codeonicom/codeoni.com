// Short helpers for finding things on the page.

export const root = document.documentElement;

export function byId(id) {
  return document.getElementById(id);
}

export function all(selector) {
  return Array.from(document.querySelectorAll(selector));
}
