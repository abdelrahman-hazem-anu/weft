// A page router small enough to read in one go: addresses come from the browser's own history.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { BASE } from './base.js';
import { calm } from './motion.js';

const Ctx = createContext(null);
const full = to => to[0] === '/' ? BASE + to : to;     // the pages only know their own addresses, like /account
const here = () => ({ path: location.pathname.slice(BASE.length).replace(/\/+$/, '') || '/', search: location.search, hash: location.hash, key: history.state?.key || 'first' });
const newKey = () => Math.random().toString(36).slice(2, 9);
const spots = new Map();     // where each visited page was scrolled to
let turns = 0, hold = null;
/** A page with unsaved work can ask before the back button takes it away. Returns the function that stops asking. */
export const holdBack = ask => { hold = ask; return () => { if (hold === ask) hold = null; }; };

export function Router({ children }) {
  const [at, setAt] = useState(here);
  const atRef = useRef(at); atRef.current = at;

  // Each shop draws its own page change in CSS (::view-transition). Browsers without it simply switch.
  const show = useCallback((next, move, after) => {
    const apply = () => { flushSync(() => setAt(next)); after?.(); };
    if (move && document.startViewTransition && !calm()) {
      document.documentElement.dataset.moving = move; const turn = ++turns;
      const t = document.startViewTransition(apply);
      t.finished.finally(() => { if (turn === turns) delete document.documentElement.dataset.moving; });     // a second change may already have begun
      t.ready.catch(() => {});
    } else apply();
  }, []);

  const go = useCallback((to, { replace = false, keep = false, move = 'page' } = {}) => {
    const url = new URL(full(to), location.href);
    if (url.origin !== location.origin) { location.href = url.href; return; }
    const from = atRef.current;
    spots.set(from.key, window.scrollY);
    const samePage = url.pathname === location.pathname;
    if (url.href === location.href) replace = true;     // the same link twice is one step in the history
    history[replace ? 'replaceState' : 'pushState']({ key: replace ? from.key : newKey() }, '', url.pathname + url.search + url.hash);
    show(here(), samePage ? null : move, () => {
      if (url.hash) document.getElementById(url.hash.slice(1))?.scrollIntoView();
      else if (!keep) window.scrollTo(0, 0);
    });
  }, [show]);

  useEffect(() => {
    history.scrollRestoration = 'manual';
    if (!history.state?.key) history.replaceState({ key: newKey() }, '');
    atRef.current = here(); setAt(atRef.current);
    const back = () => {
      const now = atRef.current;
      if (hold && !hold()) { history.pushState({ key: now.key }, '', full(now.path) + now.search + now.hash); return; }
      spots.set(now.key, window.scrollY);
      const next = here(), y = spots.get(next.key) || 0;
      show(next, next.path === now.path ? null : 'back', () => {
        // The page may still be loading its products, so keep trying until it is tall enough.
        const until = performance.now() + 900;
        const settle = () => { window.scrollTo(0, y); if (Math.abs(window.scrollY - y) > 2 && performance.now() < until) requestAnimationFrame(settle); };
        settle();
      });
    };
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, [show]);

  const value = useMemo(() => ({ ...at, query: new URLSearchParams(at.search), go }), [at, go]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useRoute = () => useContext(Ctx);

/** match('/shoe/:slug', '/shoe/x') -> { slug: 'x' }, or null. */
export function match(pattern, path) {
  const a = pattern.split('/'), b = path.split('/');
  if (a.length !== b.length) return null;
  const out = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i][0] === ':') { if (!b[i]) return null; try { out[a[i].slice(1)] = decodeURIComponent(b[i]); } catch { return null; } }
    else if (a[i] !== b[i]) return null;
  }
  return out;
}

export function Link({ to, children, onClick, replace, keep, move, ...rest }) {
  const { path, go } = useRoute();
  const target = to.split(/[?#]/)[0] || path;
  return (
    <a href={full(to)} aria-current={target === path && !to.includes('?') ? 'page' : undefined} {...rest} onClick={e => {
      onClick?.(e);
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || rest.target) return;
      e.preventDefault(); go(to, { replace, keep, move });
    }}>{children}</a>
  );
}

/** Tab title and description for one page. */
export function useTitle(title, description) {
  useEffect(() => {
    if (title) document.title = title;
    if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  }, [title, description]);
}
