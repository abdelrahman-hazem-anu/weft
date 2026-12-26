// The bag: a panel on every page, and the same lines and totals again at the checkout.
import { useEffect, useId, useState } from 'react';
import { Sheet } from '../core/dialog.jsx';
import { money } from '../core/format.js';
import { Link, useRoute } from '../core/router.jsx';
import { useQuote, useStore } from '../core/store.jsx';
import words from '../shop/words.js';
import { Icon, icons, Qty, Toast, Trouble } from './bits.jsx';

/** A prescription is kept as numbers; this writes it the way an optician does. */
export function noteText(note) {
  if (!note) return '';
  if (typeof note === 'string') return `“${note}”`;
  const signed = n => (n > 0 ? '+' : '') + Number(n).toFixed(2);
  const eye = e => `${signed(e.sph)}${Number(e.cyl) ? ` / ${signed(e.cyl)} x ${e.axis}` : ''}`;
  return `Right ${eye(note.right)}, left ${eye(note.left)}, PD ${note.pd}`;
}
export const ExtraList = ({ extras }) => !!extras?.length && (
  <ul className="line-extras">{extras.map(e => <li key={e.id}>{e.name}{e.price > 0 && <span className="num"> + {money(e.price)}</span>}{e.note && <span className="line-note">{noteText(e.note)}</span>}</li>)}</ul>
);

// A line shows what this browser remembers straight away. The server's answer then corrects name, picture, price and stock.
export function BagLines({ quote, onLeave }) {
  const { bag, say } = useStore();
  const drop = (item, i) => { bag.remove(i); say(`${item.name} is out of your bag.`, { action: 'Put it back', run: () => bag.add(item), stay: 6000 }); };
  return (
    <ul className="lines">
      {bag.items.map((kept, i) => {
        const line = quote?.lines[i]?.variantId === kept.variantId ? quote.lines[i] : null, now = key => line?.[key] ?? kept[key];
        const item = { ...kept, name: now('name'), slug: now('slug'), image: now('image'), colour: now('colour'), size: now('size') };
        const each = (line?.unitPrice ?? item.price) + (line?.extrasPrice ?? (item.extras || []).reduce((n, e) => n + (e.price || 0), 0));
        return (
          <li key={i + '-' + item.variantId} className="line" data-problem={line?.problem ? '' : undefined}>
            <img className="line-pic" src={item.image} alt="" width="96" height="96" loading="lazy" />
            <div className="line-text">
              <Link className="line-name" to={words.path(item.slug)} onClick={onLeave}>{item.name}</Link>
              <p className="line-kind">{words.kind(item.colour, item.size)}</p>
              <ExtraList extras={line?.extras || item.extras} />
              {line?.problem && <p className="line-problem" role="alert">{line.problem}</p>}
            </div>
            <div className="line-end">
              <Qty value={item.qty} max={Math.max(1, line?.max ?? 10)} name={item.name} onChange={n => n < 1 ? drop(item, i) : bag.setQty(i, n)} />
              <span className="line-total num">{money(each * item.qty)}</span>
              <button type="button" className="line-drop" onClick={() => drop(item, i)}>Remove<span className="sr"> {item.name}</span></button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Promo({ quote }) {
  const { bag } = useStore(), id = useId(), [text, setText] = useState(bag.promo);
  if (quote?.promo) return <div className="promo-on"><p><b>{quote.promo.code}</b> <span>{quote.promo.label}</span></p><button type="button" className="btn-plain" onClick={() => { setText(''); bag.setPromo(''); }}>Take off</button></div>;
  const bad = bag.promo && quote?.promoProblem;
  return (
    <form className="promo" onSubmit={e => { e.preventDefault(); e.stopPropagation(); bag.setPromo(text.trim().toUpperCase()); }}>
      <label htmlFor={id}>Promo code</label>
      <div className="promo-row"><input id={id} value={text} onChange={e => { setText(e.target.value); if (bag.promo) bag.setPromo(''); }} autoComplete="off" autoCapitalize="characters" spellCheck="false" maxLength="20" aria-invalid={bad ? true : undefined} aria-describedby={bad ? id + 'e' : undefined} /><button className="btn btn-small" disabled={!text.trim()}>Use code</button></div>
      {bad && <p className="field-error" id={id + 'e'} role="alert">{quote.promoProblem}</p>}
    </form>
  );
}

export function Totals({ quote, loading }) {
  const { store } = useStore(), from = store?.settings.freeDeliveryFrom || 0;
  if (!quote) return <div className="totals" aria-busy="true"><span className="waiting-bar" /><span className="waiting-bar" /></div>;
  return (
    <div className="totals" data-loading={loading ? '' : undefined}>
      {from > 0 && <div className="to-free"><p>{quote.freeDeliveryLeft > 0 ? <>Add <b className="num">{money(quote.freeDeliveryLeft)}</b> more for free delivery.</> : 'Delivery is free on this order.'}</p>
        <span className="to-free-bar" aria-hidden="true"><i style={{ transform: `scaleX(${Math.min(1, 1 - quote.freeDeliveryLeft / from)})` }} /></span></div>}
      <dl>
        <div><dt>Subtotal</dt><dd className="num">{money(quote.subtotal)}</dd></div>
        {quote.discount > 0 && <div className="is-off"><dt>{quote.promo?.code || 'Promo'}</dt><dd className="num">- {money(quote.discount)}</dd></div>}
        <div><dt>Delivery</dt><dd className="num">{quote.delivery ? money(quote.delivery) : 'Free'}</dd></div>
        <div className="is-total"><dt>Total</dt><dd className="num">{money(quote.total)}</dd></div>
      </dl>
    </div>
  );
}

export default function BagSheet() {
  const { bag } = useStore(), { go, path } = useRoute(), { quote, error, loading, reload } = useQuote(bag.open);
  const close = () => bag.setOpen(false), empty = !bag.items.length;
  useEffect(() => { bag.setOpen(false); }, [path]); // eslint-disable-line -- the back button closes it too
  return (
    <Sheet open={bag.open} onClose={close} label="Your bag" className="bag">
      <div className="bag-in">
        <div className="bag-head"><h2>{empty ? words.bagEmpty : words.bag}</h2><button type="button" className="close" onClick={close} aria-label="Close the bag"><Icon d={icons.close} /></button></div>
        {empty
          ? <div className="bag-none"><p>{words.bagEmptyMore}</p><Link className="btn btn-main" to={words.shop} onClick={close}>{words.shopLabel}</Link></div>
          : <>
            <div className="bag-body"><BagLines quote={quote} onLeave={close} />{error && <Trouble error={error} retry={reload} />}</div>
            <div className="bag-foot"><Promo quote={quote} /><Totals quote={quote} loading={loading} />
              <button type="button" className="btn btn-main" disabled={!quote?.ok} onClick={() => { close(); if (path !== '/checkout') setTimeout(() => go('/checkout'), 200); }}>Go to checkout</button></div>
          </>}
      </div>
      <Toast />
    </Sheet>
  );
}
