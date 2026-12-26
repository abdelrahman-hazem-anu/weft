// The admin: who may open what, and which page belongs to which address. The frame around it comes from the shop's skin.
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Toast } from '../common/bits.jsx';
import { get } from '../core/api.js';
import { useAwake } from '../core/motion.js';
import { Link, match, useRoute, useTitle } from '../core/router.jsx';
import { forget, useStore } from '../core/store.jsx';
import Dashboard from '../skin/Dashboard.jsx';
import Shell from '../skin/Shell.jsx';
import Gate from './Gate.jsx';
import { AdminProvider } from './ui.jsx';
import './admin.css';
import '../skin/skin.css';

const page = load => lazy(load);
const Orders = page(() => import('./pages/Orders.jsx')), Products = page(() => import('./pages/Products.jsx')), ProductEditor = page(() => import('./pages/ProductEditor.jsx'));
const Stock = page(() => import('./pages/Stock.jsx')), Customers = page(() => import('./pages/Customers.jsx')), Promos = page(() => import('./pages/Promos.jsx'));
const Team = page(() => import('./pages/Team.jsx')), Log = page(() => import('./pages/Log.jsx')), Settings = page(() => import('./pages/Settings.jsx')), Mine = page(() => import('./pages/Mine.jsx'));

// key, address, name in the menu, permission it needs
const MENU = [
  ['home', '/admin', 'Overview', 'orders'], ['orders', '/admin/orders', 'Orders', 'orders'], ['stock', '/admin/stock', 'Stock', 'stock'], ['products', '/admin/products', 'Products', 'stock'],
  ['customers', '/admin/customers', 'Customers', 'customers'], ['promos', '/admin/promos', 'Promo codes', 'promos'], ['team', '/admin/team', 'Team', 'team'], ['log', '/admin/log', 'Log', 'log'], ['settings', '/admin/settings', 'Settings', 'settings'],
];
const PAGES = [
  ['/admin', 'home', Dashboard], ['/admin/orders', 'orders', Orders], ['/admin/orders/:id', 'orders', Orders], ['/admin/products', 'products', Products],
  ['/admin/products/:id', 'products', ProductEditor], ['/admin/stock', 'stock', Stock], ['/admin/customers', 'customers', Customers], ['/admin/customers/:id', 'customers', Customers],
  ['/admin/promos', 'promos', Promos], ['/admin/team', 'team', Team], ['/admin/log', 'log', Log], ['/admin/settings', 'settings', Settings], ['/admin/me', 'me', Mine],
];

function Inside({ me }) {
  const { auth, loadStore, say } = useStore(), { path, go } = useRoute(), awake = useAwake();
  const [badge, setBadge] = useState({});
  const count = useCallback(() => get('/admin/dashboard?range=7').then(d => setBadge({ orders: d.status.new, stock: d.lowCount }), e => { if (e.status === 401) auth.refresh(); }), [auth]);
  // New orders and low stock are counted again every minute, but only while someone is looking.
  useEffect(() => { if (!awake) return; count(); const t = setInterval(count, 60000); return () => clearInterval(t); }, [awake, count]);
  const admin = useMemo(() => ({ me, can: name => me.can.includes(name), changed: ({ shop } = {}) => { forget(); count(); if (shop) loadStore(); } }), [me, count, loadStore]);

  const nav = MENU.filter(([, , , need]) => admin.can(need)).map(([key, to, label]) => ({ key, to, label, badge: badge[key] || 0 }));
  const hit = PAGES.map(([pattern, key, Page]) => ({ key, Page, found: match(pattern, path) })).find(p => p.found);
  const need = MENU.find(([key]) => key === hit?.key)?.[3], allowed = hit && (hit.key === 'me' || admin.can(need));
  return (
    <AdminProvider value={admin}>
      <div className="a-root">
        <a className="skip" href="#main">Skip to the page</a>
        <Shell me={me} nav={nav} current={hit?.key} onLogout={async () => { try { await auth.logout(); go('/', { replace: true }); } catch (e) { say(e.message, { bad: true }); } }}>
          <main id="main" className="a-main" tabIndex={-1}>
            <Suspense fallback={<div className="a-page" aria-busy="true"><span className="a-sr">Loading</span></div>}>
              {allowed ? <hit.Page {...hit.found} me={me} /> : <Closed missing={!hit} />}
            </Suspense>
          </main>
        </Shell>
        <Toast />
      </div>
    </AdminProvider>
  );
}

function Closed({ missing }) {
  useTitle(missing ? 'Not here' : 'Not for this account');
  return <div className="a-page a-closed"><h1>{missing ? 'There is no page here' : 'Your account cannot open this page'}</h1><p>{missing ? 'The address may be mistyped, or the page has moved.' : 'Ask the owner if you need it. Everything you can use is in the menu.'}</p><Link className="a-btn a-btn-main" to="/admin">Back to the overview</Link></div>;
}

export default function AdminApp() {
  const { me } = useStore();
  if (me === undefined) return <main id="main" className="a-root a-boot" aria-busy="true"><span className="a-sr">Loading</span></main>;
  return me && me.role !== 'customer' ? <Inside key={me.id} me={me} /> : <Gate me={me} />;
}
