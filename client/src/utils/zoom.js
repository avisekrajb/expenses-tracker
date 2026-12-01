import { useEffect, useState } from "react";

const KEY = "kharcha_zoom";
const MIN = 0.85;
const MAX = 2;

const clamp = (value) => Math.min(MAX, Math.max(MIN, Math.round(Number(value) * 100) / 100));

let current = 1;
try {
  const saved = Number(localStorage.getItem(KEY));
  if (Number.isFinite(saved) && saved) current = clamp(saved);
} catch { /* storage is optional */ }

const listeners = new Set();

// CSS zoom scales the whole app, including fixed mobile headers and sheets.
// Pinch zoom is still available; this is the in-app control for browsers/PWAs
// that disable pinch zoom.
export function applyZoom() {
  try { document.documentElement.style.zoom = String(current); } catch { /* older browsers */ }
}
applyZoom();

export function setZoom(value) {
  current = clamp(value);
  applyZoom();
  try { localStorage.setItem(KEY, String(current)); } catch { /* storage is optional */ }
  listeners.forEach((fn) => fn(current));
}

export function useZoom() {
  const [value, setValue] = useState(current);
  useEffect(() => {
    listeners.add(setValue);
    applyZoom();
    return () => listeners.delete(setValue);
  }, []);
  return [value, setZoom];
}
