// What every page shares: the shop's own facts, who is signed in, the bag, saved items and small messages.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import config from '../../../shop.config.js';
import { del, get, post, put } from './api.js';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);
const BAG = config.id + '.bag', SAVED = config.id + '.saved', PROMO = config.id + '.promo';

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window: the bag lasts for this visit only */ } };
const goodBag = v => Array.isArray(v) ? v.filter(i => Number.isInteger(i?.variantId) && i.qty >= 1 && i.name && i.slug).slice(0, 40) : [];
const sameLine = (a, b) => a.variantId === b.variantId && JSON.stringify(a.extras || []) === JSON.stringify(b.extras || []);

export function StoreProvider({ children }) {
  const [store, setStore] = useState(null), [storeError, setStoreError] = useState('');
  const [me, setMe] = useState(undefined);              // undefined = still asking, null = guest
  const [items, setItems] = useState(() => goodBag(read(BAG, [])));
  const [promo, setPromo] = useState(() => read(PROMO, ''));
  const [bagOpen, setBagOpen] = useState(false);
  const [saved, setSaved] = useState(() => new Set(read(SAVED, [])));
  const [toast, setToast] = useState(null);

  const say = useCallback((text, more = {}) => setToast({ text, id: Math.random(), ...more }), []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.stay || 3800); return () => clearTimeout(t); }, [toast]);

  const loadStore = useCallback(() => {
    setStoreError('');
    return get('/store').then(setStore, e => setStoreError(e.message));
  }, []);
  useEffect(() => { loadStore(); get('/auth/me').then(r => setMe(r.me), () => setMe(null)); }, [loadStore]);

  // The bag lives in this browser and follows along in every open tab.
  useEffect(() => { write(BAG, items); }, [items]);
  useEffect(() => { write(PROMO, promo); }, [promo]);
  useEffect(() => {
    const f = e => {
      if (e.key === BAG) setItems(old => { const next = goodBag(read(BAG, [])); return JSON.stringify(next) === JSON.stringify(old) ? old : next; });
      if (e.key === PROMO) setPromo(read(PROMO, ''));
    };
    addEventListener('storage', f); return () => removeEventListener('storage', f);
  }, []);

  // Saved items: kept in the browser for guests, moved to the account at sign-in.
  const isCustomer = me?.role === 'customer';
  useEffect(() => {
    if (!isCustomer) return;
    let on = true;
    (async () => {
      const local = read(SAVED, []);
      let r = await get('/saved');
      for (const id of local) if (!r.ids.includes(id)) r = await put('/saved/' + id).catch(() => r);
      write(SAVED, []); if (on) setSaved(new Set(r.ids));
    })().catch(() => {});
    return () => { on = false; };
  }, [isCustomer, me?.id]);
  const toggleSaved = useCallback(async (id, name) => {
    const had = saved.has(id), next = new Set(saved); had ? next.delete(id) : next.add(id);
    setSaved(next); say(had ? `${name} is no longer saved.` : `${name} is saved for later.`);
    if (!isCustomer) { write(SAVED, [...next]); return; }
    try { await (had ? del : put)('/saved/' + id); } catch (e) { setSaved(saved); say(e.message, { bad: true }); }
  }, [saved, isCustomer, say]);

  const add = useCallback(line => {
    setItems(old => {
      const at = old.findIndex(i => sameLine(i, line));
      if (at < 0) return [...old, line];
      return old.map((i, n) => n === at ? { ...i, qty: Math.min(10, i.qty + line.qty) } : i);
    });
  }, []);
  const setQty = useCallback((index, qty) => setItems(old => qty < 1 ? old.filter((_, n) => n !== index) : old.map((i, n) => n === index ? { ...i, qty: Math.min(10, qty) } : i)), []);
  const clear = useCallback(() => { setItems([]); setPromo(''); }, []);
  const bag = useMemo(() => ({ items, count: items.reduce((n, i) => n + i.qty, 0), add, setQty, remove: i => setQty(i, 0), clear, promo, setPromo, open: bagOpen, setOpen: setBagOpen }), [items, promo, bagOpen, add, setQty, clear]);

  // Drawn at once: the page that opens after signing in must already know who it is.
  const known = who => flushSync(() => setMe(who));
  const auth = useMemo(() => ({
    login: async (email, password) => { const r = await post('/auth/login', { email, password }); known(r.me); return r.me; },
    signup: async data => { const r = await post('/auth/signup', data); known(r.me); return r.me; },
    // When the shop cannot be reached this throws: you are still signed in then, and the page says so.
    logout: async () => {
      await post('/auth/logout'); forget(); setMe(null); setSaved(new Set());
      try { sessionStorage.removeItem(config.id + '.order'); } catch { /* nothing was kept */ }
    },
    update: async data => { const r = await put('/account', data); setMe(r.me); return r.me; },
    refresh: async () => { const r = await get('/auth/me'); setMe(r.me); return r.me; },
  }), []);

  const value = useMemo(() => ({ config, store, storeError, loadStore, me, auth, bag, saved, toggleSaved, say, toast, hush: () => setToast(null) }),
    [store, storeError, loadStore, me, auth, bag, saved, toggleSaved, say, toast]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The server's own prices for what is in the bag. The last answer stays visible while a new one is on its way. */
export function useQuote(on = true) {
  const { bag, me } = useStore();
  const [state, set] = useState({ quote: null, error: '', loading: false });
  const key = JSON.stringify([bag.items.map(i => [i.variantId, i.qty, i.extras]), bag.promo, me?.id]);
  const [again, setAgain] = useState(0), first = useRef(true);
  useEffect(() => {
    if (!on) return;
    if (!bag.items.length) { set({ quote: null, error: '', loading: false }); return; }
    let live = true; set(s => ({ ...s, loading: true }));
    const t = setTimeout(() => {
      post('/bag/quote', { items: bag.items.map(({ variantId, qty, extras }) => ({ variantId, qty, extras: extras || [] })), promo: bag.promo || undefined })
        .then(quote => live && set({ quote, error: '', loading: false }), e => live && set(s => ({ ...s, error: e.message, loading: false })));
    }, first.current ? 0 : 140);
    first.current = false;
    return () => { live = false; clearTimeout(t); };
  }, [key, on, again]); // eslint-disable-line
  return { ...state, reload: () => setAgain(n => n + 1) };
}

/** Loads something and remembers it for the visit, so going back is instant. */
const kept = new Map();
export function useLoad(path, { keep = true } = {}) {
  const [state, set] = useState(() => ({ path, data: keep ? kept.get(path) : undefined, error: null }));
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (!path) return;
    const stop = new AbortController();
    set(s => ({ path, data: keep && kept.has(path) ? kept.get(path) : s.path === path ? s.data : undefined, error: null }));
    get(path, stop.signal).then(data => { if (keep) kept.set(path, data); set({ path, data, error: null }); },
      error => { if (error.name !== 'AbortError') set(s => ({ ...s, error })); });
    return () => stop.abort();
  }, [path, keep, again]);
  // On the very first render of a new address the old state must not flash.
  const current = state.path === path ? state : { data: keep ? kept.get(path) : undefined, error: null };
  return { data: current.data, error: current.error, loading: !current.data && !current.error, reload: () => { kept.delete(path); setAgain(n => n + 1); } };
}
/** Fetches ahead of a click, so the next page is ready when it opens. */
export const preload = path => { if (!kept.has(path)) get(path).then(d => kept.set(path, d), () => {}); };
export const forget = prefix => { for (const k of [...kept.keys()]) if (!prefix || k.startsWith(prefix)) kept.delete(k); };
