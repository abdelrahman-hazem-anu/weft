import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, icons, Price, SaveButton, Trouble } from '../../common/bits.jsx';
import ExtraPicker, { askForWords, chosen, missing } from '../../common/Extras.jsx';
import { Sheet } from '../../core/dialog.jsx';
import { money } from '../../core/format.js';
import { calm, useSeen } from '../../core/motion.js';
import { Link, useRoute, useTitle } from '../../core/router.jsx';
import { useLoad, useStore } from '../../core/store.jsx';
import CareLabel from '../parts/CareLabel.jsx';
import Card from '../parts/Card.jsx';
import Print from '../parts/Print.jsx';
import Tape from '../parts/Tape.jsx';
import { keepSize, knownSize } from '../sizes.js';
import NotFound from './NotFound.jsx';

export default function Piece({ slug }) {
  const { query, go } = useRoute(), { bag, store, me } = useStore(), { data, error, reload } = useLoad('/products/' + slug), list = useLoad('/products');
  // The list already knows the name, price and picture, so the page has something to show before the details arrive.
  const p = data?.product || list.data?.items.find(x => x.slug === slug), full = !!data;
  const [size, setSize] = useState(knownSize), [extras, setExtras] = useState({}), [ask, setAsk] = useState(''), [noWords, setNoWords] = useState(''), [tape, setTape] = useState(false), sizes = useRef(null), [buy, buySeen] = useSeen({ margin: '-60px 0px 0px 0px' });
  const colour = p && (p.colours.find(c => c.name === query.get('colour')) || p.colours[0]);
  const variants = useMemo(() => (data?.product.variants || []).filter(v => v.colour === colour?.name), [data, colour?.name]), variant = variants.find(v => v.size === size && v.stock > 0);
  const photos = useMemo(() => { const own = (data?.product.images || []).filter(i => !i.colour || i.colour === colour?.name); return own.length ? own : p ? [{ file: colour?.image || p.image, alt: p.imageAlt }] : []; }, [data, colour?.name, p?.id]); // eslint-disable-line
  useTitle(p && `${p.name}, WEFT`, p?.short);
  useEffect(() => { setExtras({}); setAsk(''); setNoWords(''); }, [slug]);
  if (error?.status === 404) return <NotFound what="That piece is not in the shop." />;
  if (error && !p) return <main id="main" className="page"><Trouble error={error} retry={reload} /></main>;
  if (!p) return <main id="main" className="page piece" aria-busy="true"><div className="piece-top"><div className="print-side"><div className="hung" /></div><div className="piece-buy" /></div></main>;

  const picked = chosen(p.extras || [], extras), total = p.price + picked.reduce((n, e) => n + e.price, 0);
  const pick = s => { setSize(s); setAsk(''); keepSize(s); };
  const add = () => {
    if (!variant) { setAsk(size && variants.some(v => v.size === size) ? `Size ${size} is sold out in this colour. Pick another one.` : 'Pick your size first.'); sizes.current?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); sizes.current?.querySelector('button:not([disabled])')?.focus({ preventScroll: true }); return; }
    const gap = missing(p.extras, extras); setNoWords(gap); if (gap) { askForWords(); return; }
    bag.add({ variantId: variant.id, qty: 1, extras: picked, slug: p.slug, name: p.name, image: colour.image || p.image, colour: colour.name, size: variant.size, price: p.price, was: p.was }); setAsk(''); bag.setOpen(true);
  };
  const team = me && me.role !== 'customer', sold = full && !variants.some(v => v.stock > 0), low = p.category === 'trousers', half = p.model?.half;
  const label = sold ? 'Sold out in this colour' : variant ? `Add to bag, ${money(total)}` : 'Add to bag';
  return (
    <main id="main" className="page piece">
      <div className="piece-top">
        <Print key={slug} photos={photos} name={p.name} />
        <div className="piece-buy">
          <div className="piece-title"><h1>{p.name}</h1><Price price={p.price} was={p.was} /><p className="lead">{p.short}</p></div>
          {p.colours.length > 1 && <div className="piece-colours" role="group" aria-label="Colour">{p.colours.map(c => <button key={c.name} type="button" aria-pressed={c.name === colour.name} onClick={() => go(`/clothes/${slug}?colour=${encodeURIComponent(c.name)}`, { replace: true, keep: true })}><img src={c.image} alt="" width="64" height="80" /><span>{c.name}</span></button>)}</div>}
          <fieldset className="piece-sizes" ref={sizes}><legend>Your size</legend>
            <div className="patches big">{(full ? variants : p.sizes).map(v => <button key={v.size} type="button" aria-pressed={v.size === size && v.stock > 0} disabled={full && !v.stock} aria-label={`Size ${v.size}${full && !v.stock ? ', sold out' : ''}`} onClick={() => pick(v.size)}>{v.size}</button>)}</div>
            <div className="piece-size-note"><p role="status">{ask ? <span className="field-error">{ask}</span> : variant && variant.stock <= 3 ? `Only ${variant.stock} left in ${variant.size}.` : variant ? `Size ${variant.size} is in stock.` : ''}</p><button type="button" className="btn-plain" onClick={() => setTape(true)}>Which size am I?</button></div>
          </fieldset>
          {full && <ExtraPicker wrong={noWords} extras={p.extras} value={extras} onChange={v => { setExtras(v); setNoWords(''); }} title="" />}
          <div className="piece-go" ref={buy}>{team ? <p className="quiet">You are signed in as part of the team, so the bag is switched off.</p> : <button type="button" className="btn btn-main" disabled={!full || sold} onClick={add}>{label}</button>}<SaveButton product={p} withText /></div>
          {store && <p className="quiet">{store.settings.freeDeliveryFrom && p.price >= store.settings.freeDeliveryFrom ? 'Delivery is free for this piece.' : `Delivery is ${money(store.settings.deliveryFee)} to any city in Egypt.`}{half && <> <Link className="link" to={`/looks?${half}=${p.slug}`}>See it in an outfit</Link></>}</p>}
        </div>
      </div>
      {full && <section className="piece-facts">
        <div className="piece-words"><h2>{p.model?.cloth || p.name}</h2><p>{p.description}</p><dl className="specs">{p.specs.filter(s => s.label !== 'Cloth').map(s => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl></div>
        <CareLabel codes={p.model?.care} cloth={p.model?.cloth} />
      </section>}
      {!!data?.related.length && <section className="piece-more"><div className="head-row"><h2>Hangs well with</h2><Link className="link" to={'/clothes?category=' + p.category}>All {p.categoryName.toLowerCase()}</Link></div><div className="cards">{data.related.map((r, i) => <Card key={r.id} product={r} index={i} />)}</div></section>}
      {!team && full && !sold && <div className="buy-bar" data-on={buySeen ? undefined : ''} inert={buySeen ? '' : undefined}><span><b>{p.name}</b><span className="num">{variant ? `Size ${variant.size}, ` : ''}{money(total)}</span></span><button type="button" className="btn btn-main btn-small" onClick={add}>{variant ? 'Add to bag' : 'Pick a size'}</button></div>}
      <Sheet open={tape} onClose={() => setTape(false)} label="Which size am I?" className="low-sheet"><div className="low-in"><div className="bag-head"><h2>Which size am I?</h2><button type="button" className="close" onClick={() => setTape(false)} aria-label="Close"><Icon d={icons.close} /></button></div><Tape part={low ? 'waist' : 'chest'} who={p.audience} onPick={s => { pick(s); setTape(false); }} /></div></Sheet>
    </main>
  );
}
