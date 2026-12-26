// One order: where it is now, what is in it and what it cost. Used after paying, in the account and on the tracking page.
import { date, dateTime, money } from '../core/format.js';
import { Link } from '../core/router.jsx';
import words from '../shop/words.js';
import { ExtraList } from './Bag.jsx';

const STEPS = [['new', 'Placed'], ['packed', 'Packed'], ['shipped', 'On its way'], ['delivered', 'Delivered']];
export const statusWords = { new: 'Placed', packed: 'Packed', shipped: 'On its way', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned' };

export function Progress({ order }) {
  const at = Object.fromEntries(order.events.map(e => [e.status, e.at])), stopped = order.status === 'cancelled' || order.status === 'returned';
  const steps = stopped ? [...STEPS.filter(([s]) => at[s]), [order.status, statusWords[order.status]]] : STEPS;
  const now = steps.findIndex(([s]) => s === order.status);
  return (
    <ol className="progress" data-stopped={stopped ? '' : undefined} style={{ '--n': steps.length }}>
      {steps.map(([s, label], i) => <li key={s} data-done={i <= now ? '' : undefined} aria-current={i === now ? 'step' : undefined}><b>{label}</b>{at[s] && <span className="num">{dateTime(at[s])}</span>}</li>)}
    </ol>
  );
}

export default function OrderView({ order, children }) {
  const c = order.contact;
  return (
    <div className="order-view">
      <Progress order={order} />
      <ul className="lines">
        {order.items.map((i, n) => (
          <li key={n} className="line">
            <img className="line-pic" src={i.image} alt="" width="96" height="96" loading="lazy" />
            <div className="line-text"><Link className="line-name" to={words.path(i.slug)}>{i.name}</Link><p className="line-kind">{words.kind(i.colour, i.size)}{i.qty > 1 && `, ${i.qty} of them`}</p><ExtraList extras={i.extras} /></div>
            <div className="line-end"><span className="line-total num">{money(i.lineTotal)}</span></div>
          </li>
        ))}
      </ul>
      <div className="order-foot">
        <div className="order-facts">
          <div><h3>Going to</h3><p>{c.first_name} {c.last_name}<br />{c.street}<br />{c.city}<br /><span className="num">{c.phone}</span></p>{c.note && <p className="quiet">{c.note}</p>}</div>
          <div><h3>Payment</h3><p>{order.payMethod === 'card' ? `${order.cardBrand} ending ${order.cardLast4}` : 'Cash on delivery'}<br />{{ due: 'To pay at the door', paid: 'Paid', refunded: 'Refunded' }[order.payStatus]}</p></div>
        </div>
        <div className="totals"><dl>
          <div><dt>Subtotal</dt><dd className="num">{money(order.subtotal)}</dd></div>
          {order.discount > 0 && <div className="is-off"><dt>{order.promoCode}</dt><dd className="num">- {money(order.discount)}</dd></div>}
          <div><dt>Delivery</dt><dd className="num">{order.delivery ? money(order.delivery) : 'Free'}</dd></div>
          <div className="is-total"><dt>Total</dt><dd className="num">{money(order.total)}</dd></div>
        </dl></div>
      </div>
      <p className="quiet order-when">Ordered on {date(order.placedAt)}.</p>
      {children}
    </div>
  );
}
