import { money } from '../../core/format.js';
import { Link } from '../../core/router.jsx';
import { useStore } from '../../core/store.jsx';

const Mark = ({ d }) => <svg viewBox="0 0 48 40" width="48" height="40" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={d} /></svg>;
/** The foot of the page is a trouser leg turned up, with the shop's own care label sewn into the seam. */
export default function Foot() {
  const { store, me } = useStore(), s = store?.settings;
  return (
    <footer className="foot">
      <div className="foot-label">
        <div className="foot-name"><b>WEFT</b><p>100% class project.<br />Nothing here is really sold.</p></div>
        <dl>
          <div><Mark d="M5 12l19-8 19 8v17l-19 8-19-8zM5 12l19 8 19-8M24 20v17" /><dt>Delivery</dt><dd>{s ? <>{money(s.deliveryFee)} to any city in Egypt{s.freeDeliveryFrom > 0 && <>, free from {money(s.freeDeliveryFrom)}</>}.</> : 'To any city in Egypt.'}</dd></div>
          <div><Mark d="M4 8h40v24H4zM30 20a6 6 0 1 1-12 0 6 6 0 0 1 12 0M10 14v12M38 14v12" /><dt>Paying</dt><dd>Cash at your door, or a card.</dd></div>
          <div><Mark d="M6 34L40 8M42 32L8 6M10 36a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0" /><dt>Changed your mind?</dt><dd>Cancel in your account until we start to fold it.</dd></div>
          <div><Mark d="M3 12h42v16H3zM10 12v8M17 12v5M24 12v8M31 12v5M38 12v8" /><dt>Not sure about the size?</dt><dd><Link className="link" to="/size">Put the tape round you</Link>, it takes a minute.</dd></div>
        </dl>
      </div>
      <nav aria-label="More pages"><Link to="/clothes">Clothes</Link><Link to="/looks">Looks</Link><Link to="/size">Size finder</Link><Link to="/track">Track an order</Link><Link to={me ? '/account' : '/sign-in'}>{me ? 'Account' : 'Sign in'}</Link><Link to="/about">About and credits</Link></nav>
    </footer>
  );
}
