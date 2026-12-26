// One clock for every effect, and one honest answer to "does this visitor want movement?"
import { useEffect, useState, useSyncExternalStore } from 'react';

const query = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false, addEventListener() {}, removeEventListener() {} };
/** True when the visitor asked their device for less movement. */
export const calm = () => query.matches;
export const useCalm = () => useSyncExternalStore(cb => { query.addEventListener('change', cb); return () => query.removeEventListener('change', cb); }, calm, () => false);

const jobs = new Set(); let raf = 0, last = 0;
function tick(t) {
  raf = requestAnimationFrame(tick);
  const dt = Math.min(.05, Math.max(0, t - last) / 1000 || .016); last = t;
  for (const job of [...jobs]) job(t / 1000, dt);
}
/** Runs fn(seconds, delta) each frame until the returned function is called. The clock stops when nothing needs it. */
export function onFrame(fn) {
  jobs.add(fn); if (jobs.size === 1) { last = performance.now(); raf = requestAnimationFrame(tick); }
  return () => { jobs.delete(fn); if (!jobs.size) cancelAnimationFrame(raf); };
}

/** Moves a towards b, the same speed on any screen refresh rate. */
export const ease = (a, b, speed, dt) => a + (b - a) * (1 - Math.exp(-speed * dt));
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** [ref, seen]: seen follows whether the element is on screen (or stays true after the first time with once). */
export function useSeen({ once = false, margin = '0px', threshold = 0 } = {}) {
  // The element is kept in state, so it also works when a waiting placeholder is swapped for the real thing.
  const [el, ref] = useState(null), [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!el) return;
    if (typeof IntersectionObserver !== 'function') { setSeen(true); return; }
    const io = new IntersectionObserver(es => {
      const on = es[es.length - 1].isIntersecting;
      if (once) { if (on) { setSeen(true); io.disconnect(); } } else setSeen(on);
    }, { rootMargin: margin, threshold });
    io.observe(el); return () => io.disconnect();
  }, [el, once, margin, threshold]);
  return [ref, seen];
}

/** True while the browser tab is in front. */
export function useAwake() {
  const [on, set] = useState(() => !document.hidden);
  useEffect(() => { const f = () => set(!document.hidden); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  return on;
}
export function useMedia(q) {
  const [on, set] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]);
  return on;
}
/** Can this device draw WebGL at all? Checked once. */
let gl; export function hasGL() {
  if (gl === undefined) { try { const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); gl = !!g; g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { gl = false; } }
  return gl;
}
