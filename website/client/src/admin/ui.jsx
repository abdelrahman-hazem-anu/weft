// The parts every admin page is built from. No colours in here: each shop's skin decides those.
import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Icon, icons, Trouble } from '../common/bits.jsx';
import { qs } from '../core/api.js';
import { Sheet } from '../core/dialog.jsx';
import { num } from '../core/format.js';
import { useRoute, useTitle } from '../core/router.jsx';
import { useLoad, useStore } from '../core/store.jsx';

const Ctx = createContext(null);
export const AdminProvider = Ctx.Provider;
/** { me, can(name), changed() }. Call changed() after every write, so lists and badges follow. */
export const useAdmin = () => useContext(Ctx);

export const WORDS = {
  new: 'New', packed: 'Packed', shipped: 'On its way', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned',
  live: 'On sale', draft: 'Draft', archived: 'Archived', active: 'Active', blocked: 'Blocked',
  scheduled: 'Starts later', ended: 'Ended', 'used up': 'Used up', off: 'Off',
  due: 'To be paid', paid: 'Paid', refunded: 'Refunded', staff: 'Staff', manager: 'Manager', owner: 'Owner',
};
export const Status = ({ value, children }) => <span className="a-status" data-status={value}>{children || WORDS[value] || value}</span>;
export const Swatch = ({ hex, name }) => <span className="a-swatch" style={{ '--hex': hex }} title={name} aria-hidden="true" />;
/** An email address may go on to the next line in front of its @. */
export const Mail = ({ at, i = at.indexOf('@') }) => <>{at.slice(0, i)}<wbr />{at.slice(i)}</>;
export const Thumb = ({ src, size = 52 }) => <img className="a-thumb" src={src} alt="" width={size} height={size} loading="lazy" />;

export function Page({ title, lead, actions, children, className = '' }) {
  const { config } = useStore();
  useTitle(`${title}, ${config.name} admin`);
  return (
    <div className={'a-page ' + className}>
      <header className="a-head"><div><h1>{title}</h1>{lead && <p>{lead}</p>}</div>{actions && <div className="a-actions">{actions}</div>}</header>
      {children}
    </div>
  );
}

/** Filters live in the address, so a reload or the back button brings the same list back. */
export function useFilters(defaults) {
  const { path, query, go } = useRoute();
  const values = Object.fromEntries(Object.entries(defaults).map(([k, d]) => [k, query.get(k) ?? d]));
  const set = next => {
    const all = { ...values, ...('page' in defaults ? { page: '1' } : {}), ...next };
    for (const k in defaults) if (String(all[k]) === String(defaults[k])) delete all[k];
    go(path + qs(all), { replace: true, keep: true });
  };
  return [values, set];
}

/** Like useLoad, but the last list stays on screen while the next one is on its way. */
export function useList(path) {
  const { data, error, reload } = useLoad(path), last = useRef();
  if (data) last.current = data;
  return { data: data || last.current, error, reload, busy: !data && !error && !!last.current, loading: !data && !error && !last.current };
}

export const Tabs = ({ label, items, value, onChange }) => (
  <div className="a-tabs" role="group" aria-label={label}>
    {items.map(t => <button key={t.value} type="button" aria-pressed={t.value === value} data-on={t.value === value ? '' : undefined} onClick={() => onChange(t.value)}>{t.label}{t.count !== undefined && <span className="a-count num">{num(t.count)}</span>}</button>)}
  </div>
);

export function Search({ value, onChange, label }) {
  const [text, setText] = useState(value), id = useId(), sent = useRef(value), send = useRef(onChange); send.current = onChange;
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(value); } }, [value]);
  useEffect(() => {
    const clean = text.trim(); if (clean === sent.current) return;
    const t = setTimeout(() => { sent.current = clean; send.current(clean); }, 250); return () => clearTimeout(t);
  }, [text]);
  return <div className="a-search"><label className="a-sr" htmlFor={id}>{label}</label><Icon d="M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12zM13.5 13.5L17 17" /><input id={id} type="search" placeholder={label} value={text} onChange={e => setText(e.target.value)} autoComplete="off" /></div>;
}

export function Pick({ label, value, onChange, options }) {
  const id = useId();
  return <div className="a-pick"><label className="a-sr" htmlFor={id}>{label}</label><select id={id} value={value} onChange={e => onChange(e.target.value)}>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>;
}

export function Pager({ data, onPage }) {
  if (!data || data.pages <= 1) return null;
  return (
    <nav className="a-pager" aria-label="Pages">
      <button type="button" className="a-btn" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>Newer</button>
      <span className="num">Page {data.page} of {data.pages}</span>
      <button type="button" className="a-btn" disabled={data.page >= data.pages} onClick={() => onPage(data.page + 1)}>Older</button>
    </nav>
  );
}

export const Empty = ({ children }) => <p className="a-empty">{children}</p>;

/** columns: [{ key, label, num, wide, show(row) }]. On a phone every row becomes a card that keeps its labels. */
export function Table({ caption, columns, list, rows = list.data?.items || [], rowKey = r => r.id, empty, onOpen, current }) {
  if (list.error) return <Trouble error={list.error} retry={list.reload} />;
  return (
    <div className="a-table-box" aria-busy={list.loading || list.busy} data-busy={list.busy ? '' : undefined}>
      <table className="a-table">
        <caption className="a-sr">{caption}</caption>
        <thead><tr>{columns.map(c => <th key={c.key} scope="col" data-col={c.key} data-num={c.num ? '' : undefined}>{c.hide ? <span className="a-sr">{c.label}</span> : c.label}</th>)}</tr></thead>
        <tbody>
          {list.loading
            ? Array.from({ length: 7 }, (_, i) => <tr key={i} className="a-wait" aria-hidden="true">{columns.map(c => <td key={c.key}><i /></td>)}</tr>)
            : rows.map(r => (
              <tr key={rowKey(r)} data-open={onOpen ? '' : undefined} data-current={current === rowKey(r) ? '' : undefined}
                onClick={onOpen && (e => { if (!e.target.closest('a, button, input, select, label') && !String(getSelection())) onOpen(r); })}>
                {columns.map(c => <td key={c.key} data-label={c.hide ? undefined : c.label} data-col={c.key} data-num={c.num ? '' : undefined}>{c.show(r)}</td>)}
              </tr>))}
        </tbody>
      </table>
      {!list.loading && !rows.length && <Empty>{empty}</Empty>}
    </div>
  );
}

/** A button that shows it is working, cannot be pressed twice, and reports what went wrong. */
export function Act({ run, className = 'a-btn', disabled, children, ...rest }) {
  const [busy, setBusy] = useState(false), { say } = useStore(), here = useRef(false);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  return (
    <button type="button" className={className} disabled={busy || disabled} data-busy={busy ? '' : undefined} {...rest} onClick={async () => {
      setBusy(true);
      try { await run(); } catch (e) { say(e.message, { bad: true, stay: 6000 }); } finally { if (here.current) setBusy(false); }
    }}>{children}</button>
  );
}

export function Panel({ open, onClose, title, sub, foot, className = '', children }) {
  return (
    <Sheet open={open} onClose={onClose} label={typeof title === 'string' ? title : undefined} className={'a-panel ' + className}>
      <div className="a-panel-in">
        <header className="a-panel-head"><div><h2>{title}</h2>{sub && <div className="a-panel-sub">{sub}</div>}</div><button type="button" className="a-close" onClick={onClose} aria-label="Close"><Icon d={icons.close} /></button></header>
        <div className="a-panel-body">{children}</div>
        {foot && <footer className="a-panel-foot">{foot}</footer>}
      </div>
    </Sheet>
  );
}

/** const [ask, question] = useAsk(); const yes = await ask({ title, text, yes, danger, note }) -> { note } or null. Render {question} once. */
export function useAsk() {
  const [q, setQ] = useState(null), [note, setNote] = useState(''), id = useId();
  const ask = options => new Promise(done => { setNote(''); setQ({ ...options, done, open: true }); });
  const answer = value => { q?.done(value); setQ(o => o && { ...o, open: false }); };
  const question = q && (
    <Sheet open={q.open} onClose={() => answer(null)} label={q.title} className="a-ask">
      <form onSubmit={e => { e.preventDefault(); e.stopPropagation(); answer({ note: note.trim() }); }}>
        <h2>{q.title}</h2>{q.text && <p>{q.text}</p>}
        {q.note && <div className="field"><label htmlFor={id}>{q.note}<span className="field-optional"> (optional)</span></label><textarea id={id} rows="2" maxLength="200" value={note} onChange={e => setNote(e.target.value)} /></div>}
        <div className="a-actions"><button type="button" className="a-btn" onClick={() => answer(null)}>{q.no || 'Go back'}</button><button className={'a-btn ' + (q.danger ? 'a-btn-danger' : 'a-btn-main')}>{q.yes}</button></div>
      </form>
    </Sheet>
  );
  return [ask, question];
}

/** Whole numbers only, typed by hand. An empty box stays empty instead of turning into 0. */
export const onlyDigits = text => text.replace(/[^\d]/g, '').slice(0, 7);
export const asNumber = text => text === '' || text == null ? null : Number(text);
