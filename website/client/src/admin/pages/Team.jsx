// Who works here and what they may do. Only the owner sees this page.
import { useEffect, useMemo, useState } from 'react';
import { emailError, nameError, passwordError } from '../../../../shared/rules.js';
import { post, put } from '../../core/api.js';
import { ago } from '../../core/format.js';
import { EmailField, FormMessage, NameFields, PasswordField, useForm } from '../../core/forms.jsx';
import { useStore } from '../../core/store.jsx';
import { Act, Mail, Page, Panel, Status, Table, useAdmin, useAsk, useList, WORDS } from '../ui.jsx';

const ROLES = [
  ['staff', 'Packs orders and counts stock. Can look at products.'],
  ['manager', 'Everything staff can do, and changes products, prices, promo codes and customers.'],
  ['owner', 'Everything, with the team and the settings.'],
];
const newRules = { first_name: v => nameError(v, 'First name'), last_name: v => nameError(v, 'Last name'), email: v => emailError(v, { customer: false }), password: (v, all) => passwordError(v, all.email) };

const Roles = ({ value, onChange, disabled }) => (
  <fieldset className="a-roles" disabled={disabled}><legend>Role</legend>{ROLES.map(([r, text]) => <label key={r}><input type="radio" name="role" value={r} checked={value === r} onChange={() => onChange(r)} /><span><b>{WORDS[r]}</b><span>{text}</span></span></label>)}</fieldset>
);

function AddForm({ onDone }) {
  const form = useForm(useMemo(() => ({ first_name: '', last_name: '', email: '', password: '', role: 'staff' }), []), newRules), { say } = useStore(), { changed } = useAdmin();
  const send = form.submit(async v => { const { item } = await post('/admin/team', v); say(`${item.name} can sign in now.`); changed(); onDone(); });
  return (
    <form ref={form.ref} onSubmit={send} noValidate>
      <div className="a-form"><NameFields form={form} /><EmailField form={form} className="a-wide" autoComplete="off" /><PasswordField form={form} label="First password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number. They can change it later." /></div>
      <Roles value={form.values.role} onChange={r => form.set('role', r)} /><FormMessage form={form} />
      <div className="a-actions"><button className="a-btn a-btn-main" disabled={form.busy}>{form.busy ? 'Adding' : 'Add to the team'}</button></div>
    </form>
  );
}

function EditForm({ person, mine, onDone }) {
  const { say } = useStore(), { changed } = useAdmin(), [ask, question] = useAsk(), [role, setRole] = useState(person.role), blocked = person.status === 'blocked';
  const form = useForm(useMemo(() => ({ password: '' }), []), { password: v => passwordError(v, person.email) });
  const save = async (body, text) => { await put('/admin/team/' + person.id, body); say(text); changed(); onDone(); };
  return (
    <div className="a-stack">
      {mine && <p className="a-note">This is you. Another owner would have to change your role or block you.</p>}
      <Roles value={role} onChange={setRole} disabled={mine} />
      {!mine && <Act className="a-btn a-btn-main" disabled={role === person.role} run={() => save({ role }, `${person.name} is now ${WORDS[role].toLowerCase()}. They have to sign in again.`)}>Save the role</Act>}
      <form ref={form.ref} onSubmit={form.submit(v => save({ password: v.password }, mine ? 'Your password is changed.' : `${person.name} has a new password.`))} noValidate>
        <PasswordField form={form} label="New password" autoComplete="new-password" hint={mine ? undefined : 'Tell them yourself. They are signed out everywhere.'} /><FormMessage form={form} /><button className="a-btn" disabled={form.busy}>Set the password</button>
      </form>
      {!mine && <Act className={'a-btn ' + (blocked ? '' : 'a-btn-danger')} run={async () => { if (blocked || await ask({ title: `Block ${person.name}?`, text: 'They are signed out right away and cannot sign in again until you unblock them.', yes: 'Block', danger: true })) await save({ status: blocked ? 'active' : 'blocked' }, blocked ? `${person.name} can sign in again.` : `${person.name} is blocked.`); }}>{blocked ? 'Unblock' : 'Block this person'}</Act>}
      {question}
    </div>
  );
}

export default function Team({ me }) {
  const list = useList('/admin/team'), [open, setOpen] = useState(null), [last, setLast] = useState(null), shown = open || last;
  useEffect(() => { if (open) setLast(open); }, [open]);
  const columns = [
    { key: 'name', label: 'Name', show: p => <span className="a-two-lines"><button type="button" className="a-strong" onClick={() => setOpen(p)}>{p.name}{p.id === me.id && ' (you)'}</button><small><Mail at={p.email} /></small></span> },
    { key: 'role', label: 'Role', show: p => <span className="a-two-lines"><b>{WORDS[p.role]}</b><small>{ROLES.find(([r]) => r === p.role)[1]}</small></span> },
    { key: 'status', label: 'Account', show: p => <Status value={p.status} /> },
    { key: 'last', label: 'Last signed in', num: true, show: p => p.lastLoginAt ? ago(p.lastLoginAt) : 'Not yet' },
  ];
  const done = () => { setOpen(null); list.reload(); };
  return (
    <Page title="Team" actions={<button type="button" className="a-btn a-btn-main" onClick={() => setOpen({ id: 'new' })}>Add someone</button>}>
      <Table caption="Team" columns={columns} list={list} onOpen={setOpen} empty="Add the first person." />
      <Panel open={!!open} onClose={() => setOpen(null)} title={shown?.id === 'new' ? 'Add someone' : shown?.name || ''} sub={shown?.email} className="a-panel-small">
        {shown && (shown.id === 'new' ? <AddForm key={open ? 'a' : 'b'} onDone={done} /> : <EditForm key={shown.id + shown.role + shown.status} person={shown} mine={shown.id === me.id} onDone={done} />)}
      </Panel>
    </Page>
  );
}
