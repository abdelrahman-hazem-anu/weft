// Your own admin account: who you are here, and your password.
import { useMemo } from 'react';
import { passwordError } from '../../../../shared/rules.js';
import { put } from '../../core/api.js';
import { FormMessage, PasswordField, useForm } from '../../core/forms.jsx';
import { useStore } from '../../core/store.jsx';
import { Page, WORDS } from '../ui.jsx';

export default function Mine({ me }) {
  const { say } = useStore(), form = useForm(useMemo(() => ({ current: '', next: '' }), []), { current: v => v ? '' : 'Enter the password you use now.', next: (v, all) => passwordError(v, me.email) || (v === all.current ? 'Choose a different password.' : '') });
  const send = form.submit(async v => { await put('/account/password', v); form.reset(); say('Your password is changed. Other devices are signed out.'); });
  return (
    <Page title={`${me.first_name} ${me.last_name}`} lead={`${WORDS[me.role]}, ${me.email}`}>
      <form ref={form.ref} onSubmit={send} noValidate className="a-settings">
        <h2>Change your password</h2>
        <PasswordField form={form} name="current" label="The one you use now" autoComplete="current-password" />
        <PasswordField form={form} name="next" label="New password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." />
        <FormMessage form={form} />
        <div className="a-actions"><button className="a-btn a-btn-main" disabled={form.busy}>{form.busy ? 'Changing' : 'Change it'}</button></div>
      </form>
    </Page>
  );
}
