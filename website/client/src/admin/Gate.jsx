// The door to the admin. Customers who end up here are told so, and nothing about the admin is shown.
import { useMemo } from 'react';
import { emailError } from '../../../shared/rules.js';
import { Toast } from '../common/bits.jsx';
import { ONLINE, TeamDoor } from '../common/Online.jsx';
import { EmailField, FormMessage, PasswordField, useForm } from '../core/forms.jsx';
import { Link, useTitle } from '../core/router.jsx';
import { useStore } from '../core/store.jsx';
import { Act } from './ui.jsx';

const rules = { email: v => emailError(v, { customer: false }), password: v => v ? '' : 'Enter your password.' };

export default function Gate({ me }) {
  const { auth, config, say } = useStore(), form = useForm(useMemo(() => ({ email: '', password: '' }), []), rules);
  useTitle(`Team sign-in, ${config.name}`);
  const send = form.submit(async v => {
    const who = await auth.login(v.email.trim(), v.password);
    if (who.role !== 'customer') say(`Good to see you, ${who.first_name}.`);
  });
  return (
    <div className="a-root a-gate">
      <main id="main" className="a-gate-in">
        <Link className="a-gate-shop" to="/">{config.name}</Link>
        {me
          ? <><h1>This door is for the team</h1><p>You are signed in as {me.email}, which is a customer account.</p>
            <div className="a-actions"><Link className="a-btn a-btn-main" to="/account">Go to my account</Link><Act run={() => auth.logout()}>Sign out</Act></div></>
          : ONLINE ? <><TeamDoor button="a-btn" main="a-btn-main" title="h1" heading="Come in" /><p><Link className="a-link" to="/sign-in">Sign in with a password</Link>, for people you added to the team yourself.</p></>
          : <><h1>Team sign-in</h1>
            <form ref={form.ref} onSubmit={send} noValidate>
              <EmailField form={form} autoFocus /><PasswordField form={form} autoComplete="current-password" /><FormMessage form={form} />
              <button className="a-btn a-btn-main" disabled={form.busy}>{form.busy ? 'Signing you in' : 'Sign in'}</button>
            </form></>}
      </main>
      <Toast />
    </div>
  );
}
