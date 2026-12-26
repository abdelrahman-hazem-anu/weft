// A customer's own corner: orders, saved things, details and password.
import { useEffect, useMemo, useRef, useState } from 'react';
import { passwordError } from '../../../shared/rules.js';
import { post, put } from '../core/api.js';
import { date, money, plural } from '../core/format.js';
import { AddressFields, contactRules, EmailField, emptyContact, FormMessage, NameFields, PasswordField, PhoneField, useForm } from '../core/forms.jsx';
import { Link, useRoute, useTitle } from '../core/router.jsx';
import { forget, useLoad, useStore } from '../core/store.jsx';
import Card from '../shop/parts/Card.jsx';
import words from '../shop/words.js';
import { Trouble, Waiting } from './bits.jsx';
import OrderView, { statusWords } from './Order.jsx';

function OneOrder({ order, reload, first }) {
  const { say } = useStore(), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), units = order.items.reduce((n, i) => n + i.qty, 0);
  const cancel = async () => {
    setBusy(true);
    try { await post(`/orders/${order.number}/cancel`); forget('/products'); say(`Order ${order.number} is cancelled.`); reload(); }
    catch (e) { say(e.message, { bad: true }); reload(); } finally { setBusy(false); setSure(false); }
  };
  return (
    <details className="order" open={first}>
      <summary><span className="order-pics" aria-hidden="true">{order.items.slice(0, 3).map((i, n) => <img key={n} src={i.image} alt="" width="56" height="56" loading="lazy" />)}</span>
        <span className="order-name"><b className="num">{order.number}</b><span>{date(order.placedAt)}, {plural(units, 'item')}</span></span>
        <span className="order-state" data-status={order.status}>{statusWords[order.status]}</span><span className="order-sum num">{money(order.total)}</span></summary>
      <OrderView order={order}>
        {order.status === 'new' && (sure
          ? <div className="row order-sure"><p>Cancel this order for good?</p><button type="button" className="btn btn-small" disabled={busy} onClick={cancel}>Yes, cancel it</button><button type="button" className="btn-plain" onClick={() => setSure(false)}>Keep it</button></div>
          : <button type="button" className="btn-plain" onClick={() => setSure(true)}>Cancel this order</button>)}
      </OrderView>
    </details>
  );
}

function Orders() {
  const { data, error, reload } = useLoad('/orders', { keep: false });
  if (error) return <Trouble error={error} retry={reload} />;
  if (!data) return <Waiting label="Loading your orders" />;
  if (!data.orders.length) return <div className="nothing"><p className="lead">You have not ordered anything yet.</p><Link className="btn btn-main" to={words.shop}>{words.shopLabel}</Link></div>;
  return <div className="orders">{data.orders.map((o, i) => <OneOrder key={o.id + o.status} order={o} reload={reload} first={i === 0} />)}</div>;
}

function Saved() {
  const { saved } = useStore(), ids = [...saved].sort((a, b) => a - b), { data, error, reload } = useLoad(ids.length ? '/products?ids=' + ids.join(',') : null);
  if (!ids.length) return <div className="nothing"><p className="lead">Nothing is saved yet. The heart on a picture keeps it here.</p><Link className="btn btn-main" to={words.shop}>{words.shopLabel}</Link></div>;
  if (error) return <Trouble error={error} retry={reload} />;
  if (!data) return <Waiting label="Loading what you saved" />;
  return <div className="cards">{data.items.filter(p => saved.has(p.id)).map(p => <Card key={p.id} product={p} />)}</div>;
}

function Details() {
  const { me, auth, say } = useStore(), form = useForm(useMemo(() => emptyContact(me), []), contactRules); // eslint-disable-line
  const secret = useForm(useMemo(() => ({ current: '', next: '' }), []), useMemo(() => ({ current: v => v ? '' : 'Enter the password you use now.', next: v => passwordError(v, me.email) }), [me.email]));
  return (
    <div className="details">
      <form ref={form.ref} noValidate onSubmit={form.submit(async v => { await auth.update(v); say('Your details are saved.'); })}>
        <h2>Your details</h2><div className="fields"><NameFields form={form} /><EmailField form={form} /><PhoneField form={form} /><AddressFields form={form} /></div>
        <FormMessage form={form} /><button className="btn btn-main" disabled={form.busy}>Save my details</button>
      </form>
      <form ref={secret.ref} noValidate onSubmit={secret.submit(async v => { await put('/account/password', v); secret.reset(); say('Your password is changed.'); })}>
        <h2>Password</h2><input type="hidden" autoComplete="username" value={me.email} readOnly />
        <div className="fields one"><PasswordField form={secret} name="current" label="The one you use now" autoComplete="current-password" /><PasswordField form={secret} name="next" label="New password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." /></div>
        <FormMessage form={secret} /><button className="btn" disabled={secret.busy}>Change my password</button>
      </form>
    </div>
  );
}

const TABS = [['', 'Orders', Orders], ['saved', 'Saved', Saved], ['details', 'Details', Details]];
export default function Account() {
  const { me, auth, say } = useStore(), { go, query, path, search } = useRoute(), leaving = useRef(false), tab = TABS.find(t => t[0] === (query.get('tab') || '')) || TABS[0], Body = tab[2];
  useTitle(`${tab[1]}, ${words.name}`);
  useEffect(() => { if (me === null) { if (!leaving.current) go('/sign-in?next=' + encodeURIComponent(path + search), { replace: true, move: null }); } else if (me && me.role !== 'customer') go('/admin', { replace: true, move: null }); }, [me, go]);
  if (!me || me.role !== 'customer') return <main id="main" className="page"><Waiting /></main>;
  return (
    <main id="main" className="page account">
      <div className="account-head"><h1>Hello, {me.first_name}</h1><button type="button" className="btn-plain" onClick={async () => { leaving.current = true; try { await auth.logout(); say('You are signed out.'); go('/', { replace: true }); } catch (e) { leaving.current = false; say(e.message, { bad: true }); } }}>Sign out</button></div>
      <nav className="tabs" aria-label="Your account">{TABS.map(([id, name]) => <Link key={id} to={'/account' + (id && '?tab=' + id)} keep aria-current={id === tab[0] ? 'page' : undefined}>{name}</Link>)}</nav>
      <Body />
    </main>
  );
}
