// Chart parts. They work out scales, hover, keyboard and the table view. How the marks look is up to each shop's skin.
import { useEffect, useId, useState } from 'react';
import { num, short } from '../core/format.js';
import { clamp } from '../core/motion.js';
import { useRoute } from '../core/router.jsx';
import { useFilters, useList } from './ui.jsx';

export const RANGES = [['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['365', 'A year']];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const hourName = h => h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${h} am` : `${h - 12} pm`;

/** The numbers behind a dashboard, for the range in the address. */
export function useDash() {
  const [f, set] = useFilters({ range: '30' }), range = RANGES.some(([r]) => r === f.range) ? f.range : '30';
  return { ...useList('/admin/dashboard?range=' + range), range, setRange: r => set({ range: r }) };
}
export const RangeTabs = ({ value, onChange }) => (
  <div className="a-tabs a-range" role="group" aria-label="Period">{RANGES.map(([r, label]) => <button key={r} type="button" aria-pressed={r === value} data-on={r === value ? '' : undefined} onClick={() => onChange(r)}>{label}</button>)}</div>
);

/** Round steps people can read. whole = no halves, for counts. */
export function scale(max, count = 4, whole = false) {
  if (!(max > 0)) return { top: 1, ticks: [0, 1] };
  const raw = max / count, p = 10 ** Math.floor(Math.log10(raw));
  let step = [1, 2, 2.5, 5, 10].map(n => n * p).find(n => n >= raw * .999); if (whole) step = Math.max(1, Math.ceil(step));
  const n = Math.ceil(max / step - 1e-9);
  return { top: n * step, ticks: Array.from({ length: n + 1 }, (_, i) => i * step) };
}
export function useBox() {
  const [el, ref] = useState(null), [w, setW] = useState(0);
  useEffect(() => { if (!el) return; const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width))); ro.observe(el); return () => ro.disconnect(); }, [el]);
  return [ref, w];
}

const Arrow = ({ up }) => <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d={up ? 'M5 1l4 7H1z' : 'M5 9L1 2h8z'} fill="currentColor" /></svg>;
/** Change against the period before, in words as well as an arrow. lessIsGood turns the colours round. */
export function Change({ now, before, lessIsGood, share }) {
  // Shares are compared in points: from 1% to 3% is 2 points, not "200% more".
  if (share) {
    const d = Math.round((now - before) * 1000) / 10;
    return d ? <span className="a-change" data-good={(d > 0) !== !!lessIsGood ? '' : undefined}><Arrow up={d > 0} />{Math.abs(d).toFixed(1)} {Math.abs(d) === 1 ? 'point' : 'points'} {d > 0 ? 'more' : 'less'}</span> : <span className="a-change" data-flat="">Same as before</span>;
  }
  if (!before) return <span className="a-change" data-flat="">{now ? 'Nothing to compare with yet' : 'Same as before'}</span>;
  const d = (now - before) / before, up = d > 0, p = Math.abs(d) < .0005 ? 0 : Math.abs(d) * 100;
  if (!p) return <span className="a-change" data-flat="">Same as before</span>;
  return <span className="a-change" data-good={up !== !!lessIsGood ? '' : undefined}><Arrow up={up} />{p < 10 ? p.toFixed(1) : num(p)}% {up ? 'more' : 'less'}</span>;
}

/** One chart with its heading and a button that swaps it for the plain numbers. table = { columns: [], rows: [[]] } */
export function Chart({ title, note, table, className = '', extra, children }) {
  const [plain, set] = useState(false), id = useId();
  return (
    <section className={'a-chart ' + className} aria-labelledby={id}>
      <header><div><h2 id={id}>{title}</h2>{note && <p>{note}</p>}</div>{extra}{table && <button type="button" className="a-swap" aria-pressed={plain} onClick={() => set(!plain)}>{plain ? 'Chart' : 'Table'}<span className="a-sr">: {title}</span></button>}</header>
      {plain && table
        ? <div className="a-numbers" tabIndex={0} role="region" aria-labelledby={id}><table><thead><tr>{table.columns.map((c, i) => <th key={c} scope="col" data-num={i ? '' : undefined}>{c}</th>)}</tr></thead><tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((v, j) => j ? <td key={j} data-num="">{v}</td> : <th key={j} scope="row">{v}</th>)}</tr>)}</tbody></table></div>
        : children}
    </section>
  );
}

/** Axes, cross-hair, tooltip and arrow keys around marks drawn by `draw`. points: [{ key, label, value, before }] */
export function Plot({ label, points, height = 260, axis = short, whole, draw, tip, left = 44, lines = 4 }) {
  const [box, w] = useBox(), [at, setAt] = useState(-1), top = 12, bottom = height - 28, right = Math.max(0, w - 6);
  const { top: max, ticks } = scale(Math.max(0, ...points.map(p => Math.max(p.value, p.before || 0))), lines, whole);
  const step = (right - left) / points.length, x = i => left + step * (i + .5), y = v => bottom - (bottom - top) * (v / max);
  const last = points.length - 1, pick = e => setAt(clamp(Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - left) / step), 0, last));
  const key = e => {
    const to = { ArrowRight: Math.min(last, at + 1), ArrowLeft: at < 0 ? last : Math.max(0, at - 1), Home: 0, End: last, Escape: -1 }[e.key];
    if (to !== undefined) { e.preventDefault(); setAt(to); }
  };
  // Leave out labels that would touch each other.
  const widest = Math.max(...points.map(p => p.label.length)) * 7.4 + 12, every = Math.max(1, Math.ceil(widest / step));
  return (
    <div className="a-plot" ref={box} style={{ height }}>
      {w > 60 && <svg width={w} height={height} role="img" aria-label={label + '. Use the arrow keys to read each value.'} tabIndex={0} onKeyDown={key} onBlur={() => setAt(-1)} onPointerMove={pick} onPointerDown={pick} onPointerLeave={e => { if (e.pointerType === 'mouse') setAt(-1); }}>
        <g className="a-grid">{ticks.map(t => <g key={t}><line x1={left} x2={right} y1={y(t)} y2={y(t)} data-zero={t ? undefined : ''} /><text x={left - 9} y={y(t) + 4} textAnchor="end">{axis(t)}</text></g>)}</g>
        {draw({ points, x, y, step, at, top, bottom, left, right })}
        <g className="a-axis">{points.map((p, i) => i % every === 0 && x(i) + widest / 2 - 6 <= w + 6 && <text key={p.key} x={x(i)} y={height - 8} textAnchor="middle" data-on={i === at ? '' : undefined}>{p.label}</text>)}</g>
      </svg>}
      {at >= 0 && points[at] && <div className="a-tip" role="status" style={{ left: clamp(x(at), 84, Math.max(84, w - 84)) }}>{tip(points[at])}</div>}
    </div>
  );
}

/** A plain ranked list with a bar behind every value. rows: [{ key, name, value, more, mark }] */
export function Bars({ rows, read = num }) {
  const max = Math.max(1, ...rows.map(r => r.value));
  return <ul className="a-bars">{rows.map(r => <li key={r.key}><span className="a-bar-name">{r.mark}{r.name}</span><span className="a-bar-value num">{read(r.value)}{r.more && <small>{r.more}</small>}</span><span className="a-bar" aria-hidden="true"><i style={{ '--v': r.value / max }} /></span></li>)}</ul>;
}

/** Orders by weekday and hour. The week starts on Saturday, like the Egyptian working week. */
export function Heat({ hours, children }) {
  const [at, setAt] = useState(null), rows = [6, 0, 1, 2, 3, 4, 5], max = Math.max(1, ...hours.flat());
  const key = e => {
    const [r, h] = at || [0, 0], to = { ArrowRight: [r, Math.min(23, h + 1)], ArrowLeft: [r, Math.max(0, h - 1)], ArrowDown: [Math.min(6, r + 1), h], ArrowUp: [Math.max(0, r - 1), h], Escape: null }[e.key];
    if (to !== undefined) { e.preventDefault(); setAt(at ? to : to && [0, 0]); }
  };
  return (
    <div className="a-heat" role="img" aria-label="Orders by weekday and hour. Use the arrow keys to read each hour." tabIndex={0} onKeyDown={key} onBlur={() => setAt(null)} onPointerLeave={() => setAt(null)}>
      {rows.map((d, r) => [<span key={d} className="a-heat-day">{DAYS[d].slice(0, 3)}</span>, ...hours[d].map((n, h) => <i key={d + '-' + h} style={{ '--v': n / max }} data-some={n ? '' : undefined} data-top={n && n === max ? '' : undefined} data-at={at && at[0] === r && at[1] === h ? '' : undefined} onPointerEnter={() => setAt([r, h])} onPointerDown={() => setAt([r, h])} />)])}
      <span />{Array.from({ length: 24 }, (_, h) => <span key={h} className="a-heat-hour">{h % 6 === 0 ? (h === 0 ? '12 am' : h === 12 ? '12 pm' : h < 12 ? h + ' am' : h - 12 + ' pm') : ''}</span>)}
      <p className="a-heat-says" role="status">{at ? <><b className="num">{num(hours[rows[at[0]]][at[1]])}</b> {hours[rows[at[0]]][at[1]] === 1 ? 'order' : 'orders'} on {DAYS[rows[at[0]]]}s at {hourName(at[1])}</> : children}</p>
    </div>
  );
}
/** The busiest hour, for a sentence next to the heat map. */
export function busiest(hours) {
  let best = { n: 0, d: 0, h: 0 }; hours.forEach((row, d) => row.forEach((n, h) => { if (n > best.n) best = { n, d, h }; }));
  return best.n ? `Busiest: ${DAYS[best.d]}s at ${hourName(best.h)}.` : 'No orders in this period yet.';
}

/** Opens a page of the admin and keeps the look of a link. */
export function useOpen() { const { go } = useRoute(); return to => go(to); }
