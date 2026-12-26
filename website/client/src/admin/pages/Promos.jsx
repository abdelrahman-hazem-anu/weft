// Promo codes: what they give, when they run, and how often they were used.
import { useEffect, useMemo, useState } from 'react';
import { del, post, put } from '../../core/api.js';
import { date, money, num, plural } from '../../core/format.js';
import { Field, FormMessage, useForm } from '../../core/forms.jsx';
import { useStore } from '../../core/store.jsx';
import { Act, asNumber, onlyDigits, Page, Panel, Status, Table, useAdmin, useAsk, useList, WORDS } from '../ui.jsx';

const KINDS = [{ value: 'percent', label: 'A percentage off' }, { value: 'fixed', label: 'Money off' }, { value: 'delivery', label: 'Free delivery' }];
const gives = p => p.kind === 'percent' ? `${p.value}% off` : p.kind === 'fixed' ? `${money(p.value)} off` : 'Free delivery';
const pad = n => String(n).padStart(2, '0');
// The date boxes work with local days: a code starts when the first day begins and ends when the last day is over.
const toBox = iso => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const lastDay = iso => iso ? toBox(new Date(new Date(iso) - 1)) : '';
const startOf = day => day ? new Date(day + 'T00:00:00').toISOString() : null;
const endOf = day => { if (!day) return null; const d = new Date(day + 'T00:00:00'); d.setDate(d.getDate() + 1); return d.toISOString(); };

const blank = p => ({ code: p?.code || '', kind: p?.kind || 'percent', value: p?.value ? String(p.value) : '', min: p?.min_subtotal ? String(p.min_subtotal) : '', from: toBox(p?.starts_at), to: lastDay(p?.ends_at), max: p?.max_uses ? String(p.max_uses) : '', once: !!p?.once_per_customer, active: p ? !!p.active : true, note: p?.note || '' });
const rules = {
  code: v => /^[A-Z0-9]{3,20}$/.test(v) ? '' : 'Use 3 to 20 letters and numbers.',
  value: (v, all) => all.kind === 'delivery' ? '' : !Number(v) ? 'How much?' : all.kind === 'percent' && Number(v) > 100 ? 'At most 100.' : '',
  to: (v, all) => v && all.from && v < all.from ? 'The last day is before the first.' : '',
};

function PromoForm({ promo, onDone }) {
  const form = useForm(useMemo(() => blank(promo), [promo]), rules), v = form.values, { say } = useStore(), { changed } = useAdmin(), [ask, question] = useAsk();
  const send = form.submit(async () => {
    const body = { code: v.code, kind: v.kind, value: Number(v.value || 0), min_subtotal: Number(v.min || 0), starts_at: startOf(v.from), ends_at: endOf(v.to), max_uses: asNumber(v.max), once_per_customer: v.once, active: v.active, note: v.note };
    const { promo: p } = await (promo ? put('/admin/promos/' + promo.id, body) : post('/admin/promos', body));
    say(`${p.code} is saved.`); changed(); onDone();
  });
  async function remove() {
    if (!(await ask({ title: `Delete ${promo.code}?`, text: promo.uses ? 'It was used, so it stays in the old orders and is only switched off.' : 'Nobody has used it, so it can go for good.', yes: promo.uses ? 'Switch it off' : 'Delete it', danger: true }))) return;
    await del('/admin/promos/' + promo.id); say(promo.uses ? `${promo.code} is off.` : `${promo.code} is deleted.`); changed(); onDone();
  }
  return <>
    <form ref={form.ref} onSubmit={send} noValidate>
      <div className="a-form">
        <Field form={form} name="code" label="Code" className="a-wide" format={t => t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20)} autoComplete="off" spellCheck="false" />
        <Field form={form} name="kind" label="It gives" as="select" options={KINDS} />
        {v.kind !== 'delivery' && <Field form={form} name="value" label={v.kind === 'percent' ? 'Percent' : 'EGP'} inputMode="numeric" format={onlyDigits} />}
        <Field form={form} name="from" label="First day" type="date" optional /><Field form={form} name="to" label="Last day" type="date" optional />
        <Field form={form} name="min" label="Bag worth at least, EGP" inputMode="numeric" format={onlyDigits} optional /><Field form={form} name="max" label="How many times in all" inputMode="numeric" format={onlyDigits} optional />
        <Field form={form} name="note" label="Shown to the customer" maxLength="120" className="a-wide" optional hint="For example: 10% off everything" />
        <label className="a-check a-wide"><input type="checkbox" checked={v.once} onChange={e => form.set('once', e.target.checked)} /> Once for each customer</label>
        <label className="a-check a-wide"><input type="checkbox" checked={v.active} onChange={e => form.set('active', e.target.checked)} /> Switched on</label>
      </div>
      <FormMessage form={form} />
      <div className="a-actions">{promo && <Act className="a-btn a-btn-quiet" run={remove}>{promo.uses ? 'Switch off' : 'Delete'}</Act>}<button className="a-btn a-btn-main" disabled={form.busy}>{form.busy ? 'Saving' : 'Save the code'}</button></div>
    </form>
    {question}
  </>;
}

export default function Promos() {
  const list = useList('/admin/promos'), { say } = useStore(), { changed } = useAdmin(), [edit, setEdit] = useState(null), [last, setLast] = useState(null);
  useEffect(() => { if (edit) setLast(edit); }, [edit]);
  const turn = async p => { await put('/admin/promos/' + p.id, { active: !p.active }); changed(); list.reload(); say(p.active ? `${p.code} is off.` : `${p.code} is on.`); };
  const when = p => p.starts_at || p.ends_at ? `${p.starts_at ? date(p.starts_at) : 'Now'} to ${p.ends_at ? date(new Date(new Date(p.ends_at) - 1)) : 'no end'}` : 'Always';
  const columns = [
    { key: 'code', label: 'Code', show: p => <span className="a-two-lines"><button type="button" className="a-strong a-code" onClick={() => setEdit({ promo: p })}>{p.code}</button><small>{p.note}</small></span> },
    { key: 'gives', label: 'Gives', show: p => <span className="a-two-lines">{gives(p)}{p.min_subtotal > 0 && <small>from {money(p.min_subtotal)}</small>}</span> },
    { key: 'state', label: 'State', show: p => <Status value={p.state}>{p.state === 'live' ? 'Running' : WORDS[p.state]}</Status> },
    { key: 'when', label: 'Runs', show: p => <span className="a-two-lines">{when(p)}{p.once_per_customer ? <small>once each</small> : null}</span> },
    { key: 'uses', label: 'Used', num: true, show: p => p.max_uses ? `${num(p.uses)} of ${num(p.max_uses)}` : num(p.uses) },
    { key: 'saved', label: 'Customers saved', num: true, show: p => money(p.saved) },
    { key: 'act', label: 'Actions', hide: true, show: p => <span className="a-row-acts"><Act className="a-btn a-btn-small" run={() => turn(p)}>{p.active ? 'Turn off' : 'Turn on'}</Act></span> },
  ];
  const now = list.data?.items.filter(p => p.state === 'live').length;
  return (
    <Page title="Promo codes" lead={now !== undefined ? `${plural(now, 'code')} running right now.` : undefined} actions={<button type="button" className="a-btn a-btn-main" onClick={() => setEdit({ promo: null })}>New code</button>}>
      <Table caption="Promo codes" columns={columns} list={list} onOpen={p => setEdit({ promo: p })} empty="Make your first code and it will show up here." />
      <Panel open={!!edit} onClose={() => setEdit(null)} title={(edit || last)?.promo?.code || 'New code'} className="a-panel-small">
        {(edit || last) && <PromoForm key={(edit || last).promo?.id || 'new'} promo={(edit || last).promo} onDone={() => { setEdit(null); list.reload(); }} />}
      </Panel>
    </Page>
  );
}
