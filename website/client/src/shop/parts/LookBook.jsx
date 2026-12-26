// A flip book in two halves. Any top goes with any bottom, because every photo is cut at the waist on the same line.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../common/bits.jsx';
import { get } from '../../core/api.js';
import { money } from '../../core/format.js';
import { calm } from '../../core/motion.js';
import { srcOf } from '../../core/pictures.js';
import { Link } from '../../core/router.jsx';
import { useStore } from '../../core/store.jsx';
import { keepSize, knownSize, SIZES } from '../sizes.js';

export const TOPS = ['zip-gilet', 'black-knit', 'white-shirt', 'roll-neck', 'grey-blazer', 'quarter-zip'], BOTTOMS = ['wide-trousers', 'dark-jeans', 'cargo', 'palm-trousers', 'joggers', 'button-skirt'];

function Half({ kind, list, at, strip, onMove }) {
  const go = i => { const s = strip.current; s.scrollTo({ left: ((i + list.length) % list.length) * s.clientWidth, behavior: calm() ? 'auto' : 'smooth' }); };
  return (
    <div className="half" data-kind={kind} role="group" aria-roledescription="carousel" aria-label={kind === 'top' ? 'Top half' : 'Bottom half'}>
      <div className="half-strip" ref={strip} tabIndex="0" aria-label={`${list[at].name}, ${at + 1} of ${list.length}`} onScroll={e => onMove(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        onKeyDown={e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(at + d); } }}>
        {list.map((p, i) => <img key={p.id} src={srcOf(`/looks/${kind}-${p.slug}.webp`)} alt={i === at ? `${p.name}, ${kind} half of the photo` : ''} width="900" height={kind === 'top' ? 750 : 780} loading="lazy" draggable="false" />)}
      </div>
      <button type="button" className="half-go" data-way="back" onClick={() => go(at - 1)} aria-label={`Another ${kind}`}><Icon d="M12.5 4L6.5 10l6 6" size={26} /></button>
      <button type="button" className="half-go" data-way="on" onClick={() => go(at + 1)} aria-label={`Next ${kind}`}><Icon d="M7.5 4l6 6-6 6" size={26} /></button>
    </div>
  );
}

function Words({ p, size, setSize, bad }) {
  return (
    <div className="look-words">
      <Link className="look-name" to={'/clothes/' + p.slug}>{p.name}</Link><p className="quiet">{p.model?.cloth}</p><p className="look-price num">{money(p.price)}</p>
      <div className="patches" role="group" aria-label={`Size of ${p.name}`} data-bad={bad ? '' : undefined}>{SIZES.map(s => { const stock = p.sizes.find(x => x.size === s)?.stock || 0; return <button key={s} type="button" aria-pressed={size === s && stock > 0} disabled={!stock} aria-label={`Size ${s}${stock ? '' : ', sold out'}`} onClick={() => setSize(s)}>{s}</button>; })}</div>
    </div>
  );
}

/** `first` opens the book on a chosen top and bottom, by their slugs. */
export default function LookBook({ items, title = 'Put a look together', as: Title = 'h2', first }) {
  const { bag, say, me } = useStore(), topStrip = useRef(null), bottomStrip = useRef(null);
  const by = useMemo(() => new Map((items || []).map(p => [p.slug, p])), [items]), tops = TOPS.map(s => by.get(s)).filter(Boolean), bottoms = BOTTOMS.map(s => by.get(s)).filter(Boolean);
  const [a, setA] = useState(0), [b, setB] = useState(0), [sizes, setSizes] = useState(() => [knownSize(), knownSize()]), [ask, setAsk] = useState(false);
  useEffect(() => { [[topStrip, tops], [bottomStrip, bottoms]].forEach(([strip, list], n) => { const i = list.findIndex(p => p.slug === first?.[n]); if (i > 0 && strip.current) strip.current.scrollLeft = i * strip.current.clientWidth; }); }, [first?.[0], first?.[1], tops.length]); // eslint-disable-line
  if (!tops.length || !bottoms.length) return null;
  const top = tops[Math.min(a, tops.length - 1)], bottom = bottoms[Math.min(b, bottoms.length - 1)], pair = [top, bottom], has = (p, s) => (p.sizes.find(x => x.size === s)?.stock || 0) > 0;
  const pick = i => s => { setSizes(old => old.map((v, n) => n === i || !v ? s : v)); keepSize(s); setAsk(false); };
  const shake = () => { for (const [strip, n, now] of [[topStrip, tops.length, a], [bottomStrip, bottoms.length, b]]) { const next = (now + 1 + Math.floor(Math.random() * (n - 1))) % n; strip.current.scrollTo({ left: next * strip.current.clientWidth, behavior: calm() ? 'auto' : 'smooth' }); } };
  const add = async () => {
    if (!pair.every((p, i) => has(p, sizes[i]))) { setAsk(true); return; }
    // The list knows sizes and stock, but the bag needs the exact variant, which only the product itself has.
    const full = await Promise.all(pair.map(p => get('/products/' + p.slug).catch(() => null)));
    const lines = full.map((f, i) => { const p = f?.product, v = p?.variants.find(x => x.size === sizes[i] && x.stock > 0); return v && { variantId: v.id, qty: 1, extras: [], slug: p.slug, name: p.name, image: p.image, colour: v.colour, size: v.size, price: p.price, was: p.was }; }).filter(Boolean);
    if (lines.length < 2) { say('One of the two just sold out in that size.', { bad: true }); return; }
    lines.forEach(bag.add); bag.setOpen(true);
  };
  return (
    <div className="look">
      <div className="look-head"><Title>{title}</Title><p className="lead">{tops.length} tops and {bottoms.length} bottoms make {tops.length * bottoms.length} outfits. Slide either half.</p></div>
      <div className="look-book">
        <Half kind="top" list={tops} at={a} strip={topStrip} onMove={setA} />
        <i className="look-seam" aria-hidden="true" />
        <Half kind="bottom" list={bottoms} at={b} strip={bottomStrip} onMove={setB} />
      </div>
      <Words p={top} size={sizes[0]} setSize={pick(0)} bad={ask && !has(top, sizes[0])} />
      <Words p={bottom} size={sizes[1]} setSize={pick(1)} bad={ask && !has(bottom, sizes[1])} />
      <div className="look-end">
        <p role="status">{ask ? <span className="field-error">Pick a size for {pair.filter((p, i) => !has(p, sizes[i])).map(p => p.name.toLowerCase()).join(' and ')} first.</span> : <>Together <b className="num">{money(top.price + bottom.price)}</b></>}</p>
        <div className="row">{!(me && me.role !== 'customer') && <button type="button" className="btn btn-main" onClick={add}>Add both to the bag</button>}<button type="button" className="btn" onClick={shake}>Surprise me</button></div>
      </div>
    </div>
  );
}
