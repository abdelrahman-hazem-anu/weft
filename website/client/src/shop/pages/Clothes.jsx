import { useEffect, useMemo, useState } from 'react';
import { Icon, icons, Trouble } from '../../common/bits.jsx';
import { qs } from '../../core/api.js';
import { Sheet } from '../../core/dialog.jsx';
import { plural } from '../../core/format.js';
import { useMedia } from '../../core/motion.js';
import { srcOf } from '../../core/pictures.js';
import { Link, useRoute, useTitle } from '../../core/router.jsx';
import { useLoad, useStore } from '../../core/store.jsx';
import { countWith, families, find, isFiltered, readFilters } from '../find.js';
import Card from '../parts/Card.jsx';

const WHO = [['', 'For everyone'], ['women', 'For women'], ['men', 'For men']], SORTS = [['', 'Our order'], ['new', 'Newest'], ['price-asc', 'Price, low to high'], ['price-desc', 'Price, high to low'], ['name', 'Name']];
const flip = (list, v) => list.includes(v) ? list.filter(x => x !== v) : [...list, v];

/** The same choices twice: in one row on a wide screen, and under each other in a panel on a small one. */
function Filters({ items, f, set, sizes }) {
  const [q, setQ] = useState(f.q), colours = useMemo(() => families(items), [items]);
  useEffect(() => { setQ(f.q); }, [f.q]);
  useEffect(() => { if (q === f.q) return; const t = setTimeout(() => set({ q }), 220); return () => clearTimeout(t); }, [q, f]); // eslint-disable-line
  return (
    <div className="filters">
      <fieldset><legend>Size</legend><div className="patches">{sizes.map(s => { const n = countWith(items, f, 'size', s), on = f.size.includes(s); return <button key={s} type="button" aria-pressed={on} disabled={!n && !on} aria-label={`Size ${s}, ${plural(n, 'piece')}`} onClick={() => set({ size: flip(f.size, s) })}>{s}</button>; })}</div></fieldset>
      <fieldset><legend>Colour</legend><div className="reels">{colours.map(c => { const n = countWith(items, f, 'colour', c.name), on = f.colour.includes(c.name); return <button key={c.name} type="button" aria-pressed={on} disabled={!n && !on} title={c.name} aria-label={`${c.name}, ${plural(n, 'piece')}`} onClick={() => set({ colour: flip(f.colour, c.name) })}><i style={{ '--c': c.hex }} /><span>{c.name}</span></button>; })}</div></fieldset>
      <label className="pick"><span className="sr">For</span><select value={f.who} onChange={e => set({ who: e.target.value })}>{WHO.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label className="tick"><input type="checkbox" checked={f.sale} onChange={() => set({ sale: !f.sale })} /><span>Lower prices</span></label>
      <label className="look-for"><span className="sr">Search</span><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search" autoComplete="off" /></label>
    </div>
  );
}

export default function Clothes() {
  const { query, go } = useRoute(), { store } = useStore(), { data, error, reload } = useLoad('/products'), wide = useMedia('(min-width: 1180px)'), [sheet, setSheet] = useState(false);
  const f = useMemo(() => readFilters(query), [query]), all = data?.items || [], items = useMemo(() => find([...(data?.items || [])], f), [data, f]);
  const cat = store?.categories.find(c => c.slug === f.category), sizes = store?.sizes || [];
  const url = next => { const { category, q, who, colour, size, sale, sort } = { ...f, ...next }; return '/clothes' + qs({ category, q, who, colour, size, sale, sort }); };
  const set = next => go(url(next), { replace: true, keep: true }), clear = () => set({ q: '', who: '', colour: [], size: [], sale: false });
  useTitle(`${cat ? cat.name : 'All clothes'}, WEFT`, cat ? cat.blurb : 'Every piece in the shop, with sizes in stock.');
  const used = f.colour.length + f.size.length + (f.who ? 1 : 0) + (f.sale ? 1 : 0) + (f.q ? 1 : 0), filters = <Filters items={all} f={f} set={set} sizes={sizes} />;
  return (
    <main id="main" className="page clothes">
      <header className="clothes-head">
        <div key={f.category} className="clothes-title"><h1>{cat ? cat.name : 'All clothes'}</h1><p className="lead">{cat ? cat.blurb : 'Pick your size, and only what we have in it stays on the line.'}</p></div>
        <nav className="kinds" aria-label="Kinds of clothes">{[{ slug: '', name: 'Everything' }, ...(store?.categories || [])].map(c => <Link key={c.slug} to={url({ category: c.slug })} replace keep aria-current={c.slug === f.category ? 'page' : undefined}><span className="kind-pic"><img src={srcOf(c.slug ? `/swatches/${c.slug}.webp` : '/hero/folds.webp')} alt="" width="120" height="120" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} /></span><span className="kind-name">{c.name}</span></Link>)}</nav>
      </header>
      <div className="clothes-bar">
        {wide ? filters : <button type="button" className="btn btn-small" onClick={() => setSheet(true)}>Filter{used > 0 && ` (${used})`}</button>}
        <p aria-live="polite">{data ? plural(items.length, 'piece') : 'Loading'}{isFiltered(f) && <button type="button" className="btn-plain" onClick={clear}>Clear</button>}</p>
        <label className="pick sort"><span className="sr">Sort by</span><select value={f.sort} onChange={e => set({ sort: e.target.value })}>{SORTS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      </div>
      {error ? <Trouble error={error} retry={reload} /> : !data ? <div className="cards" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <div key={i} className="card card-wait"><span className="card-pic" /></div>)}</div>
        : items.length ? <div className="cards cards-all">{items.map((p, i) => <Card key={p.id} product={p} index={Math.min(i, 12)} eager={i < 3} big={items.length > 8 && i % 9 === 0} />)}</div>
          : <div className="nothing"><p className="lead">Nothing on the rail matches all of that. Try one filter less.</p><button type="button" className="btn btn-main" onClick={clear}>Clear the filters</button></div>}
      {!wide && <Sheet open={sheet} onClose={() => setSheet(false)} label="Filters" className="bag filter-sheet"><div className="bag-in"><div className="bag-head"><h2>Filter</h2><button type="button" className="close" onClick={() => setSheet(false)} aria-label="Close the filters"><Icon d={icons.close} /></button></div><div className="bag-body">{filters}</div><div className="bag-foot"><button type="button" className="btn btn-main" onClick={() => setSheet(false)}>Show {plural(items.length, 'piece')}</button></div></div></Sheet>}
    </main>
  );
}
