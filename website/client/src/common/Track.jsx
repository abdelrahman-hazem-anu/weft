// Follow an order without an account: its number and the phone it was ordered with.
import { useMemo, useState } from 'react';
import { phoneError } from '../../../shared/rules.js';
import { post } from '../core/api.js';
import { Field, FormMessage, PhoneField, useForm } from '../core/forms.jsx';
import { Link, useRoute, useTitle } from '../core/router.jsx';
import { useStore } from '../core/store.jsx';
import words from '../shop/words.js';
import OrderView from './Order.jsx';

const rules = { number: v => new RegExp(`^${words.prefix}-\\d{5,}$`, 'i').test((v || '').trim()) ? '' : `It looks like ${words.prefix}-10234.`, phone: phoneError };
export default function Track() {
  const { query } = useRoute(), { me } = useStore(), [order, setOrder] = useState(null);
  const form = useForm(useMemo(() => ({ number: query.get('number') || '', phone: '' }), []), rules); // eslint-disable-line
  useTitle(`Track an order, ${words.name}`);
  return (
    <main id="main" className="page track">
      <div className="track-ask"><h1>{words.trackTitle}</h1><p className="lead">Type the order number and the mobile number you gave us.{me?.role === 'customer' && <> Orders from your account are <Link className="link" to="/account">listed here</Link>.</>}</p>
        <form ref={form.ref} noValidate onSubmit={form.submit(async v => { setOrder(null); setOrder((await post('/track', v)).order); })}>
          <div className="fields"><Field form={form} name="number" label="Order number" placeholder={words.prefix + '-10234'} autoComplete="off" autoCapitalize="characters" spellCheck="false" /><PhoneField form={form} /></div>
          <FormMessage form={form} /><button className="btn btn-main" disabled={form.busy}>{form.busy ? 'Looking' : 'Find my order'}</button>
        </form></div>
      {order && <section className="track-found" aria-label={'Order ' + order.number}><h2 className="num">{order.number}</h2><OrderView order={order} /></section>}
    </main>
  );
}
