// Stock at a glance: one row for each colour, one cell for each size. Press a cell to count or restock it.
import { useEffect, useMemo, useState } from 'react';
import { Waiting, Trouble } from '../../common/bits.jsx';
import { post, qs } from '../../core/api.js';
import { dateTime, num, plural } from '../../core/format.js';
import { Link } from '../../core/router.jsx';
import { useStore } from '../../core/store.jsx';
import { Act, Empty, onlyDigits, Page, Pager, Panel, Pick, Search, Swatch, Table, Tabs, Thumb, useAdmin, useFilters, useList } from '../ui.jsx';

const REASON = { opening: 'Opening stock', order: 'Sold', cancel: 'Order cancelled', return: 'Order returned', restock: 'Restocked', correction: 'Counted again' };
const level = v => v.stock <= 0 ? 'out' : v.stock <= v.lowAt ? 'low' : 'ok';
const sentence = v => v.stock <= 0 ? 'sold out' : `${v.stock} left${v.stock <= v.lowAt ? ', low' : ''}`;

function Moves({ variant, page, onPage, short }) {
  const list = useList('/admin/stock/moves' + qs({ variant, page: page > 1 ? page : '' }));
  const columns = [
    ...(short ? [] : [{ key: 'name', label: 'Product', show: m => <span className="a-two-lines"><b>{m.name}</b><small>{m.colour}, size {m.size}</small></span> }]),
    { key: 'reason', label: 'What happened', show: m => <span className="a-two-lines">{REASON[m.reason]}{(m.order || m.note) && <small>{[m.order, m.note].filter(Boolean).join(', ')}</small>}</span> },
    { key: 'delta', label: 'Change', num: true, show: m => <b data-minus={m.delta < 0 ? '' : undefined}>{m.delta > 0 ? '+' : ''}{num(m.delta).replace('-', '−')}</b> },
    { key: 'by', label: 'Who', show: m => m.by || 'The shop' },
    { key: 'at', label: 'When', num: true, show: m => dateTime(m.at) },
  ];
  return <><Table caption="Stock history" columns={columns} list={list} empty="Nothing has moved yet." /><Pager data={list.data} onPage={onPage} /></>;
}

function CellPanel({ item, onClose, onSaved }) {
  const { say } = useStore(), { changed } = useAdmin(), [v, setV] = useState(item), [count, setCount] = useState(''), [note, setNote] = useState(''), [low, setLow] = useState(''), [page, setPage] = useState(1), [turn, setTurn] = useState(0);
  useEffect(() => { if (item) { setV(item); setCount(''); setNote(''); setLow(String(item.lowAt)); setPage(1); } }, [item]);
  if (!v) return null;
  const send = async (body, text) => { const { item: next } = await post('/admin/stock/' + v.variantId, body); setV(next); setTurn(n => n + 1); setCount(''); setNote(''); changed(); onSaved(next); say(text(next)); };
  const add = n => send({ delta: n, reason: 'restock', note }, x => `${n} more. ${x.name} in ${x.size} is at ${x.stock}.`);
  const counted = count === '' ? null : Number(count);
  return (
    <Panel open={!!item} onClose={onClose} title={v.name} sub={<><Swatch hex={v.hex} name={v.colour} /> {v.colour}, size {v.size}</>}>
      <div className="a-count-box" data-level={level(v)}><Thumb src={v.image} size={110} /><p><b className="num">{num(v.stock)}</b><span>{v.stock <= 0 ? 'sold out' : level(v) === 'low' ? 'left, running low' : 'left'}</span></p><p className="a-small">{num(v.sold30)} sold in 30 days<br />{v.sku}</p></div>
      <section><h3>A delivery came in</h3><div className="a-quick">{[1, 5, 10, 20].map(n => <Act key={n} run={() => add(n)}>+{n}</Act>)}</div></section>
      <form onSubmit={e => e.preventDefault()}><h3>I counted the shelf</h3>
        <div className="a-form"><div className="field"><label htmlFor="counted">There are</label><input id="counted" inputMode="numeric" value={count} placeholder={String(v.stock)} onChange={e => setCount(onlyDigits(e.target.value))} /></div>
          <div className="field"><label htmlFor="why">Note<span className="field-optional"> (optional)</span></label><input id="why" value={note} maxLength="120" onChange={e => setNote(e.target.value)} /></div></div>
        <Act disabled={counted === null || counted === v.stock} run={() => send({ delta: counted - v.stock, reason: 'correction', note }, x => `${x.name} in ${x.size} is now at ${x.stock}.`)}>Set the stock{counted !== null && counted !== v.stock ? ` to ${num(counted)}` : ''}</Act></form>
      <section><h3>Warn me</h3><div className="a-inline"><label htmlFor="low-at">When it falls to</label><input id="low-at" inputMode="numeric" value={low} onChange={e => setLow(onlyDigits(e.target.value).slice(0, 3))} /><Act disabled={low === '' || Number(low) === v.lowAt} run={() => send({ lowAt: Number(low) }, x => `You will be warned at ${x.lowAt}.`)}>Save</Act></div></section>
      <section><h3>History</h3><Moves key={v.variantId + '-' + turn} variant={v.variantId} page={page} onPage={setPage} short /></section>
      <p><Link className="a-link" to={'/admin/products/' + v.productId}>Open the product</Link></p>
    </Panel>
  );
}

export default function Stock() {
  const { store, say } = useStore(), { changed } = useAdmin(), [f, set] = useFilters({ view: 'grid', category: '', q: '', page: '1' }), view = ['grid', 'low', 'moves'].includes(f.view) ? f.view : 'grid';
  const list = useList('/admin/stock' + qs({ low: view === 'low' ? 1 : '', category: f.category, q: f.q })), [cell, setCell] = useState(null);
  const order = store?.sizes || [], place = s => { const i = order.indexOf(s); return i < 0 ? 999 : i; };
  const rows = useMemo(() => {
    const out = new Map();
    for (const v of list.data?.items || []) { const k = v.productId + '|' + v.colour; if (!out.has(k)) out.set(k, { key: k, ...v, cells: [] }); out.get(k).cells.push(v); }
    for (const r of out.values()) { r.cells.sort((a, b) => place(a.size) - place(b.size)); r.total = r.cells.reduce((n, v) => n + v.stock, 0); r.short = r.cells.filter(v => level(v) !== 'ok').length; }
    return [...out.values()].sort((a, b) => a.name.localeCompare(b.name) || a.colour.localeCompare(b.colour));
  }, [list.data, store]); // eslint-disable-line
  const add = async (v, n) => { const { item } = await post('/admin/stock/' + v.variantId, { delta: n, reason: 'restock' }); changed(); list.reload(); say(`${item.name} in ${item.size} is at ${item.stock}.`); };
  const low = list.data?.lowCount ?? 0, out = list.data?.outCount ?? 0;
  const columns = [
    { key: 'name', label: 'Product', show: v => <span className="a-with-pic"><Thumb src={v.image} /><span className="a-two-lines"><button type="button" className="a-strong" onClick={() => setCell(v)}>{v.name}</button><small><Swatch hex={v.hex} name={v.colour} /> {v.colour}</small></span></span> },
    { key: 'size', label: 'Size', num: true, show: v => <b>{v.size}</b> },
    { key: 'stock', label: 'Left', num: true, show: v => <span className="a-left" data-level={level(v)}>{v.stock <= 0 ? 'Sold out' : num(v.stock)}</span> },
    { key: 'sold', label: 'Sold in 30 days', num: true, show: v => num(v.sold30) },
    { key: 'act', label: 'Restock', hide: true, show: v => <span className="a-row-acts">{[1, 5, 10].map(n => <Act key={n} className="a-btn a-btn-small" run={() => add(v, n)} aria-label={`Add ${n} to ${v.name}, size ${v.size}`}>+{n}</Act>)}</span> },
  ];
  return (
    <Page title="Stock" lead={list.data && view !== 'moves' ? low ? <>{plural(low, 'size')} running low{out > 0 && <>, {num(out)} of them sold out</>}.</> : 'Nothing is running low.' : undefined}>
      <div className="a-tools">
        <Tabs label="View" value={view} onChange={v => set({ view: v })} items={[{ value: 'grid', label: 'All sizes' }, { value: 'low', label: 'Running low', count: low }, { value: 'moves', label: 'History' }]} />
        {view !== 'moves' && <><Pick label="Category" value={f.category} onChange={v => set({ category: v })} options={[{ value: '', label: 'Every category' }, ...(store?.categories || []).map(c => ({ value: c.slug, label: c.name }))]} /><Search label="Name, colour, size or SKU" value={f.q} onChange={q => set({ q })} /></>}
      </div>
      {view === 'moves' ? <Moves page={Number(f.page) || 1} onPage={page => set({ page })} />
        : view === 'low' ? <Table caption="Sizes that are running low" columns={columns} list={list} rowKey={v => v.variantId} onOpen={setCell} empty={f.q || f.category ? 'Nothing here is running low.' : 'Nothing is running low. This list fills up by itself when sizes start to go.'} />
          : list.error ? <Trouble error={list.error} retry={list.reload} /> : list.loading ? <Waiting count={8} />
            : <ul className="a-stock" data-busy={list.busy ? '' : undefined}>{rows.map(r => (
              <li key={r.key}>
                <Thumb src={r.image} size={64} />
                <div className="a-stock-name"><Link className="a-strong" to={'/admin/products/' + r.productId}>{r.name}</Link><span><Swatch hex={r.hex} name={r.colour} /> {r.colour}</span></div>
                <div className="a-cells">{r.cells.map(v => <button key={v.variantId} type="button" className="a-cell" data-level={level(v)} onClick={() => setCell(v)} aria-label={`Size ${v.size}: ${sentence(v)}`}><span>{v.size}</span><b className="num">{num(v.stock)}</b></button>)}</div>
                <p className="a-stock-sum num"><b>{num(r.total)}</b> in all</p>
              </li>))}{!rows.length && <Empty>Nothing matches these filters.</Empty>}</ul>}
      <CellPanel item={cell} onClose={() => setCell(null)} onSaved={() => list.reload()} />
    </Page>
  );
}
