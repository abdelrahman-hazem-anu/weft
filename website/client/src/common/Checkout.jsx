// The checkout: three parts, one open at a time. Finished parts fold into one line you can go back to.
import { useEffect, useMemo, useRef, useState } from 'react';
import { cardBrand, cardNumberError, cvcError, digits } from '../../../shared/card.js';
import { cardHolderError, expiryError } from '../../../shared/rules.js';
import { post } from '../core/api.js';
import { money, plural } from '../core/format.js';
import { AddressFields, contactRules, emptyContact, Field, FormMessage, NameFields, EmailField, PhoneField, useForm } from '../core/forms.jsx';
import { Link, useRoute, useTitle } from '../core/router.jsx';
import { forget, useQuote, useStore } from '../core/store.jsx';
import words from '../shop/words.js';
import { BagLines, Promo, Totals } from './Bag.jsx';
import { Icon, icons, Trouble } from './bits.jsx';
import { OnlineNote } from './Online.jsx';
import OrderView from './Order.jsx';

const card = check => (value, all) => all.method === 'card' ? check(value, all) : '';
const rules = {
  ...contactRules, note: v => (v || '').length > 300 ? 'Please keep the note under 300 letters.' : '',
  number: card(v => cardNumberError(v)), holder: card(v => cardHolderError(v)), expiry: card(v => expiryError(v)), cvc: card((v, all) => cvcError(v, all.number)),
};
const PARTS = [
  ['you', 'You', ['first_name', 'last_name', 'email', 'phone'], v => `${v.first_name} ${v.last_name}, ${v.email}, ${v.phone}`],
  ['address', 'Address', ['street', 'city', 'note'], v => `${v.street}, ${v.city}`],
  ['payment', 'Payment', ['number', 'holder', 'expiry', 'cvc']],
];
const asCard = v => { const d = digits(v).replace(/\D/g, '').slice(0, 16); return (/^3[47]/.test(d) ? [d.slice(0, 4), d.slice(4, 10), d.slice(10, 15)] : d.match(/.{1,4}/g) || []).filter(Boolean).join(' '); };
const asExpiry = v => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; };
const LAST = words.id + '.order';

export default function Checkout() {
  const { bag, me } = useStore(), { go } = useRoute(), { quote, error, loading, reload } = useQuote();
  const start = useMemo(() => ({ ...emptyContact(me), note: '', method: 'cash', number: '', holder: '', expiry: '', cvc: '' }), []); // eslint-disable-line
  const form = useForm(start, rules), [step, setStep] = useState(0), heads = useRef([]), moved = useRef(false), v = form.values;
  useTitle(`Checkout, ${words.name}`);
  // Signed-in customers find their details already filled in; anything typed by hand stays.
  useEffect(() => { if (me) form.setValues(old => { const mine = emptyContact(me), next = { ...old }; for (const k in mine) next[k] ||= mine[k]; return next; }); }, [me?.id]); // eslint-disable-line
  useEffect(() => { if (moved.current) { heads.current[step]?.focus({ preventScroll: true }); heads.current[step]?.closest('.step').scrollIntoView({ block: 'nearest' }); } }, [step]);
  const to = n => { moved.current = true; setStep(n); };
  // On a phone the bag is folded to one line, and opens by itself when something in it needs a look.
  const [showBag, setShowBag] = useState(false), openBag = showBag || !!error || !!quote?.lines.some(l => l.problem);

  const place = form.submit(async values => {
    const payment = values.method === 'card' ? { method: 'card', number: values.number, holder: values.holder, expiry: values.expiry, cvc: values.cvc } : { method: 'cash' };
    const contact = Object.fromEntries(['first_name', 'last_name', 'email', 'phone', 'street', 'city', 'note'].map(k => [k, values[k]]));
    try {
      const { order } = await post('/orders', { items: bag.items.map(({ variantId, qty, extras }) => ({ variantId, qty, extras: (extras || []).map(({ id, note }) => ({ id, note })) })), promo: bag.promo || undefined, contact, payment, expectedTotal: quote.total });
      try { sessionStorage.setItem(LAST, JSON.stringify(order)); } catch { /* the thank-you page then asks for the order number instead */ }
      forget('/products'); forget('/orders'); go('/thanks', { replace: true }); bag.clear();
    } catch (e) {
      if (e.body?.quote) { reload(); e.message = 'Something in your bag has changed since you started. Look over the total and place the order again.'; }
      const where = PARTS.findIndex(([, , names]) => names.some(n => e.fields?.[n])); if (where >= 0) to(where);
      throw e;
    }
  });
  const next = e => {
    e.preventDefault(); if (step < 2) { if (form.check(PARTS[step][2])) to(step + 1); return; }
    // Autofill can change a part that is already folded away, so a mistake there opens that part again.
    const folded = PARTS.findIndex(([, , names], i) => i < 2 && names.some(n => form.errors[n]));
    if (folded < 0) place(); else { form.check(PARTS[folded][2]); to(folded); }
  };

  if (me && me.role !== 'customer') return <main id="main" className="page narrow"><h1>Checkout</h1><Trouble>You are signed in as part of the team. Orders are placed from a customer account or as a guest.</Trouble><Link className="btn" to="/admin">Go to the admin</Link></main>;
  if (!bag.items.length) return <main id="main" className="page narrow"><h1>{words.bagEmpty}</h1><p className="lead">{words.bagEmptyMore}</p><Link className="btn btn-main" to={words.shop}>{words.shopLabel}</Link></main>;

  const brand = cardBrand(v.number);
  const body = [
    <><OnlineNote /><div className="fields"><NameFields form={form} /><EmailField form={form} /><PhoneField form={form} /></div>{me === null && <p className="quiet">Have an account? <Link className="link" to="/sign-in?next=/checkout">Sign in</Link> and we fill this in for you.</p>}</>,
    <div className="fields"><AddressFields form={form} /><Field form={form} name="note" label="Note for the driver" as="textarea" rows="2" optional className="wide" maxLength="300" /></div>,
    <>
      <fieldset className="pay"><legend className="sr">How do you want to pay?</legend>
        {[['cash', 'Cash on delivery', 'Pay the driver at your door.'], ['card', 'Card', 'Visa, Mastercard, Meeza or American Express.']].map(([id, name, text]) => (
          <label key={id} className="pay-way"><input type="radio" name="method" value={id} checked={v.method === id} onChange={() => form.set('method', id)} /><span><b>{name}</b><span>{text}</span></span></label>))}
      </fieldset>
      {v.method === 'card' && <div className="fields card-fields">
        <Field form={form} name="number" label="Card number" inputMode="numeric" autoComplete="cc-number" format={asCard} className="wide" placeholder="0000 0000 0000 0000" hint={brand ? `This is a ${brand} card.` : undefined} />
        <Field form={form} name="holder" label="Name on the card" autoComplete="cc-name" className="wide" />
        <Field form={form} name="expiry" label="Expires" inputMode="numeric" autoComplete="cc-exp" format={asExpiry} placeholder="MM/YY" />
        <Field form={form} name="cvc" label="Security code" inputMode="numeric" autoComplete="cc-csc" format={t => t.replace(/\D/g, '').slice(0, 4)} />
        <p className="quiet wide">This shop is a class project. No bank is contacted and no money is taken, so please use a test card, not your own. Only the card's brand and last four digits are kept.</p>
      </div>}
    </>,
  ];
  return (
    <main id="main" className="page checkout">
      <h1>Checkout</h1>
      <div className="checkout-form">
        <form ref={form.ref} onSubmit={next} noValidate>
          {PARTS.map(([id, title, , sum], i) => {
            const state = i === step ? 'open' : i < step ? 'done' : 'todo';
            return (
              <section key={id} className="step" data-state={state} style={{ '--i': i }} aria-label={title}>
                <div className="step-head"><h2 ref={el => { heads.current[i] = el; }} tabIndex={-1}>{title}</h2>{state === 'done' && <><p>{sum(v)}</p><button type="button" className="btn-plain" onClick={() => to(i)}>Change<span className="sr"> {title.toLowerCase()}</span></button></>}</div>
                <div className="step-body" inert={state === 'open' ? undefined : ''}><div className="step-in">{body[i]}
                  {i === 2 && <FormMessage form={form} />}
                  <button className="btn btn-main" disabled={i === 2 && (form.busy || !quote?.ok || loading)}>{i < 2 ? `Next: ${PARTS[i + 1][1].toLowerCase()}` : form.busy ? 'Placing your order' : `Place the order${quote ? `, ${money(quote.total)}` : ''}`}</button></div></div>
              </section>
            );
          })}
        </form>
      </div>
      <aside className="checkout-bag" aria-label="Your order" data-open={openBag ? '' : undefined}>
        <h2>{words.bag}</h2>
        <button type="button" className="bag-fold" aria-expanded={openBag} onClick={() => setShowBag(!showBag)}><b>{words.bag}, {plural(bag.count, 'item')}</b><span className="num">{quote && money(quote.total)}</span><Icon d={icons.down} /></button>
        <div className="bag-all"><BagLines quote={quote} />{error && <Trouble error={error} retry={reload} />}<Promo quote={quote} /><Totals quote={quote} loading={loading} /></div>
      </aside>
    </main>
  );
}

/** After the order. The order is remembered for this tab, so a refresh keeps it on screen. */
export function Thanks() {
  const order = useMemo(() => { try { return JSON.parse(sessionStorage.getItem(LAST)); } catch { return null; } }, []), { me } = useStore();
  useTitle(`Thank you, ${words.name}`);
  if (!order) return <main id="main" className="page narrow"><h1>Looking for your order?</h1><p className="lead">You can follow it with its number and your phone number.</p><Link className="btn btn-main" to="/track">Track an order</Link></main>;
  return (
    <main id="main" className="page thanks">
      <div className="thanks-head"><h1>{words.thanks}</h1><p className="lead">Your order number is <b className="num">{order.number}</b>. {me ? 'You can follow it in your account.' : 'Keep it: with your phone number it lets you follow the order.'}</p>
        <div className="row"><Link className="btn btn-main" to={me ? '/account' : '/track?number=' + order.number}>Follow the order</Link><Link className="btn" to={words.shop}>Keep looking</Link></div></div>
      <OrderView order={order} />
    </main>
  );
}
