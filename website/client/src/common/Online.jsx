// The free copy of the shop has no server: it runs in the browser of the visitor (see online/README.md).
// These words and buttons are only there. At its own address the shop draws none of them.
import { useState } from 'react';
import { post } from '../core/api.js';
import { useRoute } from '../core/router.jsx';
import { startAgain } from '../core/send.js';
import { useStore } from '../core/store.jsx';

export const ONLINE = !!startAgain;
const ROLES = [['owner', 'Owner', 'may do everything'], ['manager', 'Manager', 'all but the team and the settings'], ['staff', 'Staff', 'orders and stock']];

/** For the places where people type something about themselves. */
export const OnlineNote = () => ONLINE && <p className="online-note">This is a class project that runs in your own browser. Nothing is sold or sent, and nobody else can see what you type here.</p>;

/** The way into the dashboard. A visitor has this copy alone, so there is nothing to guard and no password to know. */
export function TeamDoor({ button = 'btn', main = 'btn-main', title: Title = 'h2', heading = 'See the dashboard' }) {
  const { auth, say } = useStore(), { go } = useRoute(), [busy, setBusy] = useState(false);
  if (!ONLINE) return null;
  const visit = async role => {
    setBusy(true);
    try { await post('/online/visit', { role }); await auth.refresh(); go('/admin', { replace: true }); } catch (e) { say(e.message, { bad: true }); setBusy(false); }
  };
  return (
    <div className="team-door">
      <Title>{heading}</Title><p>You have this copy of the shop for yourself, so you can walk in without a password and change whatever you like.</p>
      <ul>{ROLES.map(([role, name, may], i) => <li key={role}><button type="button" className={button + (i ? '' : ' ' + main)} disabled={busy} onClick={() => visit(role)}>{name}</button><span>{may}</span></li>)}</ul>
    </div>
  );
}
