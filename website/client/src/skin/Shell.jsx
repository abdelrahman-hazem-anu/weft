// The cutting room: a dark rail along the top, and every page hangs from it as a woven tab.
import { useEffect, useRef, useState } from 'react';
import marks from '../admin/marks.js';
import { WORDS } from '../admin/ui.jsx';
import { Icon, icons } from '../common/bits.jsx';
import { Sheet } from '../core/dialog.jsx';
import { num } from '../core/format.js';
import { Link, useRoute } from '../core/router.jsx';

const Tab = ({ n, current, icon, ...rest }) => (
  <Link to={n.to} aria-current={n.key === current ? 'page' : undefined} {...rest}>{icon && <Icon d={marks[n.key]} />}<span>{n.label}</span>{n.badge > 0 && <b className="room-badge" data-loud={n.key === 'orders' ? '' : undefined}>{num(n.badge)}<span className="a-sr">{n.key === 'orders' ? ' new' : ' low'}</span></b>}</Link>
);

export default function Shell({ me, nav, current, onLogout, children }) {
  const [menu, setMenu] = useState(false), { path } = useRoute(), tabs = useRef(null);
  useEffect(() => { setMenu(false); }, [path]);
  // On a narrow screen the tabs scroll sideways: bring the open one into view.
  useEffect(() => { const on = tabs.current?.querySelector('[aria-current=page]'); if (on) tabs.current.scrollLeft = on.offsetLeft - (tabs.current.clientWidth - on.offsetWidth) / 2; }, [current, nav.length]);
  const Me = props => <Link to="/admin/me" className="room-who" aria-current={current === 'me' ? 'page' : undefined} {...props}><b>{me.first_name} {me.last_name}</b> <span>{WORDS[me.role]}</span></Link>;
  return (
    <div className="room">
      <header className="room-head">
        <div className="room-top">
          <Link to="/admin" className="room-mark">WEFT<span>Cutting room</span></Link>
          <div className="room-me"><Me /><Link to="/" className="room-small">See the shop</Link><button type="button" className="room-small" onClick={onLogout}>Sign out</button></div>
          <button type="button" className="room-menu" onClick={() => setMenu(true)} aria-haspopup="dialog">Menu</button>
        </div>
        <nav className="room-tabs" aria-label="Admin" ref={tabs}>{nav.map(n => <Tab key={n.key} n={n} current={current} />)}</nav>
      </header>
      {children}
      <Sheet open={menu} onClose={() => setMenu(false)} label="Every page" className="room-drop">
        <div className="room-drop-head"><Me onClick={() => setMenu(false)} /><button type="button" className="a-close" onClick={() => setMenu(false)} aria-label="Close"><Icon d={icons.close} /></button></div>
        <nav aria-label="Every page">{nav.map(n => <Tab key={n.key} n={n} current={current} icon onClick={() => setMenu(false)} />)}</nav>
        <div className="room-drop-foot"><Link to="/" className="a-btn">See the shop</Link><button type="button" className="a-btn" onClick={onLogout}>Sign out</button></div>
      </Sheet>
    </div>
  );
}
