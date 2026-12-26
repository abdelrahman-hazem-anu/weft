// Forms that check as you go: quiet while typing, clear once you leave a field, and the server has the last word.
import { useCallback, useId, useMemo, useRef, useState } from 'react';
import { CITIES, cityError, emailError, nameError, phoneError, streetError } from '../../../shared/rules.js';

export function useForm(initial, rules = {}) {
  const [values, setValues] = useState(initial), [seen, setSeen] = useState({}), [fromServer, setServer] = useState({});
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), ref = useRef(null);
  const errors = useMemo(() => {
    const out = {};
    for (const [k, rule] of Object.entries(rules)) { const e = rule(values[k], values); if (e) out[k] = e; }
    return out;
  }, [values, rules]);
  const set = useCallback((name, value) => {
    setValues(v => ({ ...v, [name]: typeof value === 'function' ? value(v[name]) : value }));
    setServer(s => { if (!(name in s)) return s; const n = { ...s }; delete n[name]; return n; });
    setMessage('');
  }, []);
  const errorOf = name => fromServer[name] || (seen[name] ? errors[name] : '') || '';
  const focusFirst = names => requestAnimationFrame(() => {
    const el = [...(ref.current?.elements || [])].find(e => names.includes(e.name)); el?.focus();
  });
  /** Marks these fields as checked; true when all of them are fine. */
  const check = (names = Object.keys(rules)) => {
    setSeen(s => ({ ...s, ...Object.fromEntries(names.map(n => [n, true])) }));
    const bad = names.filter(n => errors[n]); if (bad.length) focusFirst(bad);
    return !bad.length;
  };
  const submit = fn => async e => {
    e?.preventDefault(); if (busy || !check()) return;
    setBusy(true); setMessage(''); setServer({});
    try { await fn(values); }
    catch (err) {
      const fields = err.fields || {}; setServer(fields); setMessage(err.message || 'Something went wrong. Please try again.');
      if (Object.keys(fields).length) focusFirst(Object.keys(fields));
    } finally { setBusy(false); }
  };
  return { ref, values, set, setValues, errors, errorOf, touch: n => setSeen(s => s[n] ? s : { ...s, [n]: true }), check, submit, busy, message, setMessage, reset: v => { setValues(v || initial); setSeen({}); setServer({}); setMessage(''); } };
}

export function Field({ form, name, label, hint, as = 'input', options, optional, format, className = '', children, ...rest }) {
  const id = useId(), error = form.errorOf(name), Tag = as, value = form.values[name] ?? '';
  const describe = [hint && id + 'h', error && id + 'e'].filter(Boolean).join(' ') || undefined;
  return (
    <div className={'field ' + className} data-bad={error ? '' : undefined} data-filled={value !== '' ? '' : undefined}>
      <label htmlFor={id}>{label}{optional && <span className="field-optional"> (optional)</span>}</label>
      <Tag id={id} name={name} value={value} aria-invalid={error ? true : undefined} aria-describedby={describe} {...rest}
        onChange={e => form.set(name, format ? format(e.target.value) : e.target.value)} onBlur={() => form.touch(name)}>
        {as === 'select' ? <>{!options.some(o => (o.value ?? o) === '') && <option value="" disabled>Choose</option>}{options.map(o => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}</> : undefined}
      </Tag>
      {children}
      {hint && !error && <p className="field-hint" id={id + 'h'}>{hint}</p>}
      {error && <p className="field-error" id={id + 'e'}>{error}</p>}
    </div>
  );
}

export const contactRules = {
  first_name: v => nameError(v, 'First name'), last_name: v => nameError(v, 'Last name'),
  email: v => emailError(v), phone: phoneError, street: streetError, city: cityError,
};
export const emptyContact = me => ({ first_name: me?.first_name || '', last_name: me?.last_name || '', email: me?.email || '', phone: me?.phone || '', street: me?.street || '', city: me?.city || '' });

export const NameFields = ({ form }) => <><Field form={form} name="first_name" label="First name" autoComplete="given-name" /><Field form={form} name="last_name" label="Last name" autoComplete="family-name" /></>;
export const EmailField = ({ form, ...rest }) => <Field form={form} name="email" label="Email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck="false" {...rest} />;
export const PhoneField = ({ form }) => <Field form={form} name="phone" label="Mobile" type="tel" inputMode="tel" autoComplete="tel" hint="An Egyptian mobile, like 010 1234 5678." />;
export const AddressFields = ({ form }) => <><Field form={form} name="street" label="Street address" autoComplete="street-address" className="wide" hint="Building number, street, floor and flat." /><Field form={form} name="city" label="City" as="select" options={CITIES} autoComplete="address-level2" /></>;

/** Password box with a show / hide button. */
export function PasswordField({ form, name = 'password', label = 'Password', ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <Field form={form} name={name} label={label} type={show ? 'text' : 'password'} className="with-peek" autoCapitalize="none" spellCheck="false" {...rest}>
      <button type="button" className="peek" aria-pressed={show} onClick={() => setShow(s => !s)}>{show ? 'Hide' : 'Show'}</button>
    </Field>
  );
}
export const FormMessage = ({ form }) => <p className="form-message" role="alert" hidden={!form.message}>{form.message}</p>;
