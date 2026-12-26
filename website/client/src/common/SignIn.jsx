// Sign in and sign up. Staff use the same door and land in the admin.
import { useEffect, useMemo } from 'react';
import { emailError, passwordError } from '../../../shared/rules.js';
import { AddressFields, contactRules, EmailField, emptyContact, FormMessage, NameFields, PasswordField, PhoneField, useForm } from '../core/forms.jsx';
import { Link, useRoute, useTitle } from '../core/router.jsx';
import { useStore } from '../core/store.jsx';
import words from '../shop/words.js';
import { OnlineNote, TeamDoor } from './Online.jsx';

// Only addresses inside this shop, so a link cannot send people elsewhere after they sign in.
const safe = next => next && /^\/(?![/\\])/.test(next) ? next : '';
const inRules = { email: v => emailError(v, { customer: false }), password: v => v ? '' : 'Enter your password.' };
const upRules = { ...contactRules, password: (v, all) => passwordError(v, all.email) };

export default function SignIn({ join }) {
  const { me, auth, say } = useStore(), { go, query } = useRoute(), next = safe(query.get('next')), keep = next ? '?next=' + encodeURIComponent(next) : '';
  const form = useForm(useMemo(() => ({ ...emptyContact(), password: '' }), []), join ? upRules : inRules);
  useTitle(`${join ? 'New account' : 'Sign in'}, ${words.name}`);
  const leave = who => go(who.role === 'customer' ? next || '/account' : '/admin', { replace: true });
  useEffect(() => { if (me && !form.busy) leave(me); }, [me]); // eslint-disable-line
  const send = form.submit(async v => {
    const who = await (join ? auth.signup(v) : auth.login(v.email.trim(), v.password));
    say(join ? `Welcome, ${who.first_name}.` : `Good to see you, ${who.first_name}.`); leave(who);
  });
  return (
    <main id="main" className={'page sign ' + (join ? 'sign-up' : 'sign-in')}>
      <div className="sign-side"><h1>{join ? words.joinTitle : words.signTitle}</h1><p className="lead">{join ? words.joinMore : words.signMore}</p></div>
      <form ref={form.ref} onSubmit={send} noValidate>
        <div className={'fields' + (join ? '' : ' one')}>
          {join && <NameFields form={form} />}<EmailField form={form} />{join && <PhoneField form={form} />}{join && <AddressFields form={form} />}
          <PasswordField form={form} autoComplete={join ? 'new-password' : 'current-password'} hint={join ? 'At least 8 characters, with a letter and a number.' : undefined} />
        </div>
        <FormMessage form={form} />
        <button className="btn btn-main" disabled={form.busy}>{join ? (form.busy ? 'Making your account' : 'Make my account') : (form.busy ? 'Signing you in' : 'Sign in')}</button>
        <p className="quiet">{join ? <>Already have an account? <Link className="link" to={'/sign-in' + keep}>Sign in</Link></> : <>New here? <Link className="link" to={'/sign-up' + keep}>Make an account</Link></>}</p>
        {join && <OnlineNote />}
      </form>
      {!join && <TeamDoor />}
    </main>
  );
}
