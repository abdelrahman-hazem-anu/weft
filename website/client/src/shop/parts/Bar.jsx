import { useEffect, useRef, useState } from 'react';
import { Sheet } from '../../core/dialog.jsx';
import { Link, useRoute } from '../../core/router.jsx';
import { useStore } from '../../core/store.jsx';

const links = [['/clothes', 'Clothes'], ['/looks', 'Looks'], ['/size', 'Size finder'], ['/track', 'Track an order']];

export default function Bar() {
  const { bag, me, store } = useStore(), { path } = useRoute(), news = store ? store.settings.announcement : '\u00a0';
  const [away, setAway] = useState(false), [menu, setMenu] = useState(false), [bump, setBump] = useState(false), before = useRef(bag.count);
  // Down the page the rail steps aside, back up it returns. While the red cloth hangs from it, it stays.
  useEffect(() => {
    let last = scrollY;
    const f = () => { const y = scrollY; if (Math.abs(y - last) < 8) return; const front = document.querySelector('.front'); setAway(y > last && y > 240 && !(front && front.getBoundingClientRect().bottom > innerHeight * .6)); last = y; };
    addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f);
  }, []);
  useEffect(() => { setAway(false); setMenu(false); }, [path]);
  useEffect(() => { const more = bag.count > before.current; before.current = bag.count; if (!more) return; setBump(true); setAway(false); const t = setTimeout(() => setBump(false), 1500); return () => clearTimeout(t); }, [bag.count]);
  const account = me ? [me.role === 'customer' ? '/account' : '/admin', me.role === 'customer' ? 'Account' : 'Admin'] : ['/sign-in', 'Sign in'];
  return (
    <>
      <a className="skip" href="#main">Skip to the page</a>
      <header className="bar" data-away={away ? '' : undefined}>
        {news && <p className="notice">{news}</p>}
        <div className="rail">
          <Link to="/" className="tag mark">WEFT</Link>
          <nav className="bar-nav" aria-label="Main">{links.map(([to, text]) => <Link key={to} to={to} className="tag">{text}</Link>)}</nav>
          <div className="bar-tools">
            <Link to={account[0]} className="tag on-wide">{account[1]}</Link>
            <button type="button" className="tag bag-btn" data-full={bag.count ? '' : undefined} data-bump={bump ? '' : undefined} onClick={() => bag.setOpen(true)} aria-label={`Bag, ${bag.count} ${bag.count === 1 ? 'item' : 'items'}`}>Bag <b>{bag.count}</b></button>
            <button type="button" className="tag menu-btn" onClick={() => setMenu(true)} aria-haspopup="dialog">Menu</button>
          </div>
        </div>
      </header>
      <Sheet open={menu} onClose={() => setMenu(false)} label="Menu" className="menu">
        <div className="menu-in">
          <div className="menu-top"><span>WEFT</span><button type="button" onClick={() => setMenu(false)}>Close</button></div>
          <nav aria-label="Menu">{[['/', 'Home'], ...links].map(([to, text], i) => <Link key={to} to={to} style={{ '--i': i }} onClick={() => setMenu(false)}>{text}</Link>)}</nav>
          <div className="menu-foot"><Link to={account[0]} onClick={() => setMenu(false)}>{account[1]}</Link><Link to="/about" onClick={() => setMenu(false)}>About and credits</Link></div>
        </div>
      </Sheet>
    </>
  );
}
