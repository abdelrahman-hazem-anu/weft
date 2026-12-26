// One order: what to pack, where it goes, what was paid, and the next step.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { noteText } from '../../common/Bag.jsx';
import { Trouble, Waiting } from '../../common/bits.jsx';
import { post } from '../../core/api.js';
import { dateTime, money, num } from '../../core/format.js';
import { Link } from '../../core/router.jsx';
import { useLoad, useStore } from '../../core/store.jsx';
import { Act, Mail, Panel, Status, Swatch, Thumb, useAdmin, useAsk, WORDS } from '../ui.jsx';

const STEP = {
  packed: { does: 'Mark as packed' }, shipped: { does: 'Hand to the driver' }, delivered: { does: 'Mark as delivered' },
  cancelled: { does: 'Cancel', title: 'Cancel this order?', text: 'Everything in it goes back into stock. This cannot be undone.', yes: 'Cancel the order' },
  returned: { does: 'Take back', title: 'Take this order back?', text: 'Everything in it goes back into stock, and what was paid is marked as refunded.', yes: 'Take it back' },
};
const signed = n => (n > 0 ? '+' : '') + Number(n).toFixed(2);

/** A lens prescription, laid out the way an optician reads it. */
function Prescription({ note }) {
  return (
    <table className="a-rx"><thead><tr><th scope="col"><span className="a-sr">Eye</span></th><th scope="col">Sphere</th><th scope="col">Cylinder</th><th scope="col">Axis</th></tr></thead>
      <tbody>{[['Right', note.right], ['Left', note.left]].map(([eye, e]) => <tr key={eye}><th scope="row">{eye}</th><td>{signed(e.sph)}</td><td>{Number(e.cyl) ? signed(e.cyl) : 'none'}</td><td>{Number(e.cyl) ? e.axis : 'none'}</td></tr>)}</tbody>
      <tfoot><tr><th scope="row">PD</th><td colSpan="3">{note.pd} mm between the pupils</td></tr></tfoot></table>
  );
}
const Totals = ({ o }) => (
  <dl className="a-sums">
    <div><dt>Items</dt><dd>{money(o.subtotal)}</dd></div>
    {o.discount > 0 && <div><dt>{o.promoCode || 'Discount'}</dt><dd>- {money(o.discount)}</dd></div>}
    <div><dt>Delivery</dt><dd>{o.delivery ? money(o.delivery) : 'Free'}</dd></div>
    <div data-total=""><dt>Total</dt><dd>{money(o.total)}</dd></div>
  </dl>
);
const payment = o => o.payMethod === 'card' ? `${o.cardBrand} ending ${o.cardLast4}` : 'Cash at the door';

/** Printed on its own: the list for the box, without the rest of the screen. */
function Slip({ o, shop }) {
  return createPortal(
    <div className="a-slip" aria-hidden="true">
      <header><b>{shop}</b><span>{o.number}</span></header>
      <p><b>{o.contact.first_name} {o.contact.last_name}</b><br />{o.contact.street}<br />{o.contact.city}<br />{o.contact.phone}</p>
      {o.contact.note && <p>Note: {o.contact.note}</p>}
      <table><thead><tr><th>Item</th><th>Colour and size</th><th>SKU</th><th>Qty</th></tr></thead>
        <tbody>{o.items.map((i, n) => <tr key={n}><td>{i.name}{i.extras.map(e => <div key={e.id}>+ {e.name}{e.note && `: ${noteText(e.note)}`}</div>)}</td><td>{i.colour}, {i.size}</td><td>{i.sku}</td><td>{i.qty}</td></tr>)}</tbody></table>
      <p>{o.payStatus === 'due' ? `Collect ${money(o.total)} in cash.` : 'Already paid.'}</p>
    </div>, document.body);
}

export default function OrderPanel({ id, onClose, onChanged }) {
  const [shown, setShown] = useState(id), { say, config } = useStore(), { can, changed } = useAdmin(), [ask, question] = useAsk();
  useEffect(() => { if (id) setShown(id); }, [id]);          // stays filled in while it slides away
  const { data, error, loading, reload } = useLoad(shown ? '/admin/orders/' + shown : null, { keep: false }), o = data?.order;

  async function move(status) {
    const step = STEP[status]; let note = '';
    if (step.title) { const yes = await ask({ ...step, danger: true, note: 'Why? This stays in the history' }); if (!yes) return; note = yes.note; }
    try {
      await post(`/admin/orders/${o.id}/status`, { status, note, expected: o.status });
      say(`${o.number} is now “${WORDS[status].toLowerCase()}”.`);
    } catch (e) {
      if (e.status !== 409) throw e;
      say('Someone else changed this order first. This is how it looks now.', { bad: true, stay: 6000 });
    }
    changed(); reload(); onChanged();
  }
  const next = data?.next || [], main = next.find(s => !STEP[s].title), rest = next.filter(s => s !== main);
  return (
    <>
      <Panel open={!!id} onClose={onClose} title={o ? o.number : 'Order'} sub={o && <><Status value={o.status} /> <span>{dateTime(o.placedAt)}</span></>}
        foot={o && <>{rest.map(s => <Act key={s} className="a-btn a-btn-quiet" run={() => move(s)}>{STEP[s].does}</Act>)}<button type="button" className="a-btn" onClick={() => print()}>Print packing slip</button>{main && <Act key={main} className="a-btn a-btn-main" run={() => move(main)}>{STEP[main].does}</Act>}</>}>
        {error ? <Trouble error={error} retry={reload} /> : loading || !o ? <Waiting count={6} /> : <>
          <ul className="a-items">
            {o.items.map((i, n) => (
              <li key={n}>
                <Thumb src={i.image} size={76} />
                <div><Link className="a-strong" to={'/admin/products/' + i.productId}>{i.name}</Link>
                  <p><Swatch hex={i.hex} name={i.colour} /> {i.colour}, size {i.size}{i.qty > 1 && <b>, {num(i.qty)} pieces</b>}</p><p className="a-small">{i.sku}</p>
                  {i.extras.map(e => <div key={e.id} className="a-item-extra"><p>+ {e.name}{e.price > 0 && ` (${money(e.price)})`}</p>{e.note && (typeof e.note === 'object' ? <Prescription note={e.note} /> : <p className="a-quote">{noteText(e.note)}</p>)}</div>)}
                </div>
                <b className="num">{money(i.lineTotal)}</b>
              </li>))}
          </ul>
          <Totals o={o} />
          <div className="a-facts">
            <section><h3>Send to</h3><p>{o.account_id && can('customers') ? <Link className="a-strong" to={'/admin/customers/' + o.account_id}>{o.contact.first_name} {o.contact.last_name}</Link> : <b>{o.contact.first_name} {o.contact.last_name}</b>}{!o.account_id && ' (guest)'}<br />{o.contact.street}<br />{o.contact.city}</p>{o.contact.note && <p className="a-quote">“{o.contact.note}”</p>}</section>
            <section><h3>Contact</h3><p><a href={'tel:' + o.contact.phone.replace(/\s/g, '')}>{o.contact.phone}</a><br /><a href={'mailto:' + o.contact.email}><Mail at={o.contact.email} /></a></p></section>
            <section><h3>Payment</h3><p>{payment(o)}<br /><Status value={o.payStatus} /></p></section>
          </div>
          <section><h3>History</h3><ol className="a-history">{[...o.events].reverse().map((e, n) => <li key={n}><b>{WORDS[e.status]}</b> <span>{dateTime(e.at)}{e.by && `, ${e.by}`}</span>{e.note && <p className="a-quote">“{e.note}”</p>}</li>)}</ol></section>
        </>}
      </Panel>
      {question}
      {o && id && <Slip o={o} shop={config.name} />}
    </>
  );
}
