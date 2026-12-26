// The cutting room's overview. Sales are one red thread, still on its needle; sizes are lengths of tape; and the plan says what to cut next.
import { useMemo, useState } from 'react';
import { Bars, busiest, Change, Chart, Heat, Plot, RangeTabs, useDash } from '../admin/charts.jsx';
import { Act, Empty, Page, Status, Thumb, useAdmin, useList } from '../admin/ui.jsx';
import { Trouble } from '../common/bits.jsx';
import { post } from '../core/api.js';
import { ago, date, dateShort, money, num, plural } from '../core/format.js';
import { srcOf } from '../core/pictures.js';
import { Link } from '../core/router.jsx';
import { useStore } from '../core/store.jsx';

const hello = () => { const h = new Date().getHours(); return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const share = n => (n * 100).toFixed(n * 100 < 10 ? 1 : 0) + '%';

/** A soft line through all points that never swings above or below its neighbours, so the picture tells no lies. */
function soft(p) {
  if (p.length < 2) return p.length ? `M${p[0]}h.1` : '';
  const slope = p.slice(1).map((b, i) => (b[1] - p[i][1]) / (b[0] - p[i][0])), m = p.map((_, i) => !i ? slope[0] : i === p.length - 1 ? slope[i - 1] : slope[i - 1] * slope[i] <= 0 ? 0 : 2 / (1 / slope[i - 1] + 1 / slope[i]));
  return 'M' + p[0].join(' ') + p.slice(1).map((b, i) => { const a = p[i], h = (b[0] - a[0]) / 3; return `C${a[0] + h} ${a[1] + m[i] * h} ${b[0] - h} ${b[1] - m[i + 1] * h} ${b[0]} ${b[1]}`; }).join('');
}
function thread({ points, x, y, at, top, bottom }) {
  const line = key => soft(points.map((p, i) => [x(i), y(p[key])])), last = points.length - 1, few = points.length <= 31, end = points[last];
  return <>
    <path className="sew-then" d={line('before')} /><path className="sew-now" d={line('value')} />
    {few && points.map((p, i) => i < last && <circle key={p.key} className="sew-knot" cx={x(i)} cy={y(p.value)} r="3.4" />)}
    {end && <g transform={`translate(${x(last)} ${y(end.value)})`}><path className="sew-needle" d="M-4 -2.400L26 -1.300 40 0 26 1.300 -4 2.400Q-7 0 -4 -2.400Z" /></g>}
    {at >= 0 && <><path className="sew-at" d={`M${x(at)} ${top}V${bottom}`} /><circle className="sew-point" cx={x(at)} cy={y(points[at].value)} r="6" /></>}
  </>;
}

/** Two measuring lines, as on a paper pattern: this period, and under it the one before. */
const Measure = ({ name, now, before, read = num, ...more }) => { const max = Math.max(now, before) || 1; return <div className="dim"><dt>{name}</dt><dd>{read(now)}</dd><span className="dim-lines" aria-hidden="true"><i style={{ '--v': now / max }} /><i data-then="" style={{ '--v': before / max }} /></span><Change now={now} before={before} {...more} /></div>; };

function Tapes({ sizes, order }) {
  const place = s => { const i = order.indexOf(s); return i < 0 ? 999 : i; }, rows = [...sizes].sort((a, b) => place(a.size) - place(b.size)), max = Math.max(1, ...rows.map(r => r.units));
  if (!rows.length) return <Empty>Sizes show up here with the first sale of the period.</Empty>;
  return <ul className="tapes">{rows.map(r => <li key={r.size} data-top={r.units === max ? '' : undefined}><span>{r.size}</span><i style={{ '--v': r.units / max }} aria-hidden="true" /><b className="num">{num(r.units)}</b></li>)}</ul>;
}

const DAYS = 14, left = c => !c ? null : !c.stock ? 0 : c.sold30 ? Math.round(c.stock / (c.sold30 / 30)) : Infinity;
/** What sold in the last 30 days against what is left: piece by size, so it is clear what has to be cut next. */
function Plan({ order }) {
  const { data, error, reload } = useList('/admin/stock'), [at, setAt] = useState(null);
  const rows = useMemo(() => {
    const map = new Map(); for (const v of data?.items || []) { const key = v.productId + v.colour, r = map.get(key) || { key, id: v.productId, name: v.name, colour: v.colour, image: v.image, sold: 0, cells: {} }; r.cells[v.size] = v; r.sold += v.sold30; map.set(key, r); }
    const names = [...map.values()].reduce((n, r) => ({ ...n, [r.name]: (n[r.name] || 0) + 1 }), {});
    return [...map.values()].filter(r => r.sold).sort((a, b) => b.sold - a.sold).slice(0, 10).map(r => ({ ...r, title: names[r.name] > 1 ? `${r.name}, ${r.colour.toLowerCase()}` : r.name }));
  }, [data]);
  const max = Math.max(1, ...rows.flatMap(r => Object.values(r.cells).map(c => c.sold30))), next = rows.flatMap(r => order.map(s => ({ r, s, c: r.cells[s], d: left(r.cells[s]) }))).filter(x => x.c && x.d < DAYS).sort((a, b) => a.d - b.d);
  const says = ({ r, s, c, d }) => `${r.title}, ${s}: ${num(c.sold30)} sold, ${num(c.stock)} left${!c.stock ? '' : d === Infinity ? '' : `, enough for about ${plural(d, 'day')}`}.`;
  const key = e => { const [r, s] = at || [0, 0], to = { ArrowRight: [r, Math.min(order.length - 1, s + 1)], ArrowLeft: [r, Math.max(0, s - 1)], ArrowDown: [Math.min(rows.length - 1, r + 1), s], ArrowUp: [Math.max(0, r - 1), s], Escape: null }[e.key]; if (to !== undefined) { e.preventDefault(); setAt(at ? to : to && [0, 0]); } };
  const now = at && rows[at[0]]?.cells[order[at[1]]] && { r: rows[at[0]], s: order[at[1]], c: rows[at[0]].cells[order[at[1]]], d: left(rows[at[0]].cells[order[at[1]]]) };
  return (
    <Chart className="dash-card dash-plan" title="What to cut next" note="Pieces sold in the last 30 days. A cut corner means the size runs out within two weeks." table={rows.length ? { columns: ['Piece', ...order.flatMap(s => [s + ' sold', s + ' left'])], rows: rows.map(r => [r.title, ...order.flatMap(s => [r.cells[s] ? num(r.cells[s].sold30) : '', r.cells[s] ? num(r.cells[s].stock) : ''])]) } : undefined}>
      {error ? <Trouble error={error} retry={reload} /> : !data ? <div className="plan-wait" /> : !rows.length ? <Empty>The first sales of the month put pieces here.</Empty> : <>
        <div className="plan" style={{ '--n': order.length }} role="img" aria-label={`Pieces sold by size. ${next.length ? 'Runs out first: ' + says(next[0]) : ''} Use the arrow keys to read each size.`} tabIndex={0} onKeyDown={key} onBlur={() => setAt(null)} onPointerLeave={() => setAt(null)}>
          <span />{order.map(s => <span key={s} className="plan-size">{s}</span>)}
          {rows.map((r, i) => [<span key={r.key} className="plan-name">{r.title}</span>, ...order.map((s, j) => { const c = r.cells[s]; return c ? <i key={r.key + s} style={{ '--v': c.sold30 / max }} data-some={c.sold30 ? '' : undefined} data-dark={c.sold30 / max > .55 ? '' : undefined} data-cut={left(c) < DAYS ? '' : undefined} data-at={at && at[0] === i && at[1] === j ? '' : undefined} onPointerEnter={() => setAt([i, j])} onPointerDown={() => setAt([i, j])}>{num(c.sold30)}</i> : <i key={r.key + s} data-none="" />; })])}
        </div>
        <p className="plan-says" role="status">{now ? says(now) : next.length ? <><b>Cut first:</b> {next.slice(0, 3).map(x => `${x.r.title} in ${x.s}`).join(', ')}. <Link className="a-link" to="/admin/stock?view=low">Open the stock</Link></> : 'Every size here lasts longer than two weeks.'}</p>
      </>}
    </Chart>
  );
}

export default function Dashboard({ me }) {
  const dash = useDash(), { store, say } = useStore(), { can, changed } = useAdmin(), d = dash.data, order = store?.sizes || [];
  const head = { title: `${hello()}, ${me.first_name}`, actions: <RangeTabs value={dash.range} onChange={dash.setRange} /> };
  if (dash.error && !d) return <Page {...head}><Trouble error={dash.error} retry={dash.reload} /></Page>;
  if (!d) return <Page {...head}><div className="dash-wait" role="status"><span className="a-sr">Loading the numbers</span><i /><i /><i /></div></Page>;
  const { kpis: k, previous: b } = d, weekly = d.range === 365, name = s => weekly ? `Week of ${dateShort(s.day)}` : dateShort(s.day);
  const points = d.series.map((s, i) => ({ key: s.day, label: dateShort(s.day), value: s.revenue, orders: s.orders, before: d.previousSeries[i]?.revenue || 0, full: name(s), then: d.previousSeries[i] && name(d.previousSeries[i]) }));
  const steps = [['new', 'to fold and pack'], ['packed', 'to hand to the driver'], ['shipped', 'on the road']];
  const restock = async v => { await post('/admin/stock/' + v.variantId, { delta: 10, reason: 'restock' }); say(`10 more ${v.name} in ${v.size}.`); changed(); dash.reload(); };
  return (
    <Page {...head} className="dash" lead={<>{date(d.from)} to {date(d.to)}</>}>
      <ul className="dash-tags">{steps.map(([s, text]) => <li key={s}><Link to={'/admin/orders?status=' + s} data-some={d.status[s] ? '' : undefined}><b className="num">{num(d.status[s])}</b><span>{d.status[s] === 1 ? 'order' : 'orders'} {text}</span></Link></li>)}<li><Link to="/admin/stock?view=low" data-some={d.lowCount ? '' : undefined}><b className="num">{num(d.lowCount)}</b><span>{d.lowCount === 1 ? 'size' : 'sizes'} running low</span></Link></li></ul>
      <div className="dash-top" data-busy={dash.busy ? '' : undefined}>
        <div className="dash-hero" style={{ '--c': num(k.revenue).length }}><h2>Sales</h2><p className="dash-money num"><small>EGP</small> {num(k.revenue)}</p><p><Change now={k.revenue} before={b.revenue} /> <span className="a-small">than the {weekly ? 'year' : plural(d.range, 'day')} before</span></p></div>
        <dl className="dims"><Measure name="Orders" now={k.orders} before={b.orders} /><Measure name="Average order" now={k.average} before={b.average} read={money} /><Measure name="Pieces sold" now={k.units} before={b.units} /><Measure name="Cancelled" now={k.cancelled} before={b.cancelled} read={share} share lessIsGood /></dl>
      </div>
      <Chart className="dash-card dash-wide" title={weekly ? 'Sales by week' : 'Sales by day'} extra={<ul className="dash-key"><li><i data-now="" />This period</li><li><i data-then="" />The period before</li></ul>} table={{ columns: [weekly ? 'Week' : 'Day', 'Sales', 'Orders', 'Period before'], rows: points.map(p => [p.full, money(p.value), num(p.orders), money(p.before)]) }}>
        <Plot label={`Sales from ${date(d.from)} to ${date(d.to)}`} points={points} height={300} draw={thread} tip={p => <><b>{money(p.value)}</b><span>{p.full}, {plural(p.orders, 'order')}</span>{p.then && <span>{money(p.before)} on {p.then.replace('Week', 'week')}</span>}</>} />
      </Chart>
      <Plan order={order} />
      <Chart className="dash-card dash-run" title="Size run" note="Pieces sold in every size." table={{ columns: ['Size', 'Pieces'], rows: d.sizes.map(s => [s.size, num(s.units)]) }}><Tapes sizes={d.sizes} order={order} /></Chart>
      <Chart className="dash-card dash-wide" title="Best sellers" table={{ columns: ['Piece', 'Sold', 'Sales', 'In stock'], rows: d.products.map(p => [p.name, num(p.units), money(p.revenue), num(p.stock)]) }}>
        {d.products.length ? <ol className="dash-best">{d.products.map((p, i) => <li key={p.id}><Link to={'/admin/products/' + p.id}><span className="dash-best-pic"><img src={p.image} alt="" width="160" height="200" loading="lazy" /><b>{i + 1}</b></span><strong>{p.name}</strong><span>{num(p.units)} sold</span><span className="num">{money(p.revenue)}</span></Link></li>)}</ol> : <Empty>The first sale of this period puts a piece here.</Empty>}
      </Chart>
      <section className="dash-card dash-half"><header className="dash-head"><h2>Running low</h2><Link className="a-link" to="/admin/stock?view=low">All {num(d.lowCount)}</Link></header>
        {d.low.length ? <ul className="dash-low">{d.low.slice(0, 6).map(v => <li key={v.variantId}><Thumb src={v.image} size={48} /><span className="a-two-lines"><b>{v.name}</b><small>{v.colour}, size {v.size}</small></span><b className="a-left" data-level={v.stock ? 'low' : 'out'}>{v.stock ? `${v.stock} left` : 'Sold out'}</b><Act className="a-btn a-btn-small" run={() => restock(v)} aria-label={`Add 10 to ${v.name}, size ${v.size}`}>+10</Act></li>)}</ul> : <Empty>Every size has enough stock.</Empty>}</section>
      <section className="dash-card dash-half"><header className="dash-head"><h2>Latest orders</h2><Link className="a-link" to="/admin/orders">All orders</Link></header>
        <ul className="dash-latest">{d.recent.slice(0, 7).map(o => <li key={o.id}><Link to={'/admin/orders/' + o.id}><span className="a-two-lines"><b>{o.name}</b><small className="num">{o.number}, {ago(o.placedAt)}</small></span><Status value={o.status} /><b className="num">{money(o.total)}</b></Link></li>)}</ul></section>
      <Chart className="dash-card dash-half" title="When people order" table={{ columns: ['Hour', 'Orders'], rows: Array.from({ length: 24 }, (_, h) => [`${String(h).padStart(2, '0')}:00`, num(d.hours.reduce((n, day) => n + day[h], 0))]) }}><Heat hours={d.hours}>{busiest(d.hours)}</Heat></Chart>
      <Chart className="dash-card dash-half" title="By kind" table={{ columns: ['Kind', 'Sales', 'Pieces'], rows: d.categories.map(c => [c.name, money(c.revenue), num(c.units)]) }}><Bars rows={d.categories.map(c => ({ key: c.slug, name: c.name, value: c.revenue, mark: <i className="kind-mark" style={{ backgroundImage: `url(${srcOf(`/swatches/${c.slug}.webp`)})` }} /> }))} read={money} /></Chart>
      <Chart className="dash-card dash-half" title="Where it goes" table={{ columns: ['City', 'Sales', 'Orders'], rows: d.cities.map(c => [c.city, money(c.revenue), num(c.orders)]) }}><Bars rows={d.cities.slice(0, 6).map(c => ({ key: c.city, name: c.city, value: c.orders }))} read={n => plural(n, 'order')} /></Chart>
      <Chart className="dash-card dash-half" title="Extras in the parcel" table={{ columns: ['Extra', 'Times', 'Sales'], rows: d.extras.map(e => [e.name, num(e.units), money(e.revenue)]) }}>{d.extras.length ? <Bars rows={d.extras.slice(0, 6).map(e => ({ key: e.group + e.name, name: e.name, value: e.units }))} read={n => plural(n, 'time')} /> : <Empty>Nobody added an extra in this period.</Empty>}</Chart>
      {!can('products') && <p className="a-small">You can pack orders and count stock. Prices, products and codes are changed by a manager.</p>}
    </Page>
  );
}
