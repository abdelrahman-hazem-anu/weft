// The few things the owner can change for the whole shop.
import { useMemo } from 'react';
import { Trouble, Waiting } from '../../common/bits.jsx';
import { ONLINE } from '../../common/Online.jsx';
import { put } from '../../core/api.js';
import { money } from '../../core/format.js';
import { Field, FormMessage, useForm } from '../../core/forms.jsx';
import { BASE } from '../../core/base.js';
import { startAgain } from '../../core/send.js';
import { useLoad, useStore } from '../../core/store.jsx';
import { onlyDigits, Page, useAdmin, useAsk } from '../ui.jsx';

const rules = { deliveryFee: v => v === '' ? 'Type 0 if delivery is always free.' : '', freeDeliveryFrom: v => v === '' ? 'Type 0 to switch this off.' : '' };

function Form({ now, onSaved }) {
  const start = useMemo(() => ({ deliveryFee: String(now.deliveryFee), freeDeliveryFrom: String(now.freeDeliveryFrom), announcement: now.announcement || '' }), [now]);
  const form = useForm(start, rules), { say } = useStore(), { changed } = useAdmin(), v = form.values, same = JSON.stringify(v) === JSON.stringify(start);
  const send = form.submit(async () => {
    await put('/admin/settings', { deliveryFee: Number(v.deliveryFee), freeDeliveryFrom: Number(v.freeDeliveryFrom), announcement: v.announcement.trim() });
    say('Saved. The shop shows it from now on.'); changed({ shop: true }); onSaved();
  });
  const fee = Number(v.deliveryFee), from = Number(v.freeDeliveryFrom);
  return (
    <form ref={form.ref} onSubmit={send} noValidate className="a-settings">
      <Field form={form} name="deliveryFee" label="Delivery fee, EGP" inputMode="numeric" format={onlyDigits} />
      <Field form={form} name="freeDeliveryFrom" label="Free delivery from, EGP" inputMode="numeric" format={onlyDigits} />
      <p className="a-note">{!fee ? 'Delivery is free for everyone.' : from ? `A bag of ${money(Math.max(0, from - 1))} pays ${money(fee)} for delivery. From ${money(from)} it is free.` : `Every order pays ${money(fee)} for delivery.`}</p>
      <Field form={form} name="announcement" label="Message at the top of the shop" as="textarea" rows="2" maxLength="140" optional hint={`${140 - v.announcement.length} letters left. Leave it empty to hide it.`} />
      <FormMessage form={form} />
      <div className="a-actions"><button className="a-btn a-btn-main" disabled={form.busy || same}>{form.busy ? 'Saving' : 'Save'}</button></div>
    </form>
  );
}

/** Only in the free copy online, which every visitor keeps in their own browser. */
function Again() {
  const [ask, question] = useAsk(), { say } = useStore();
  const go = async () => {
    if (!(await ask({ title: 'Start again?', text: 'Every order, account, photo and change you made in this browser is deleted. The shop is then as it was on your first visit.', yes: 'Start again', danger: true }))) return;
    try { await startAgain(); location.href = BASE + '/admin'; } catch (e) { say(e.message, { bad: true }); }
  };
  return <section className="a-settings a-again"><h2>This copy is yours alone</h2><p>It lives in this browser. Other people, and your other devices, have a copy of their own.</p><div className="a-actions"><button type="button" className="a-btn" onClick={go}>Start again with a fresh shop</button></div>{question}</section>;
}

export default function Settings() {
  const { data, error, reload } = useLoad('/admin/settings', { keep: false });
  return <Page title="Settings">{error ? <Trouble error={error} retry={reload} /> : data ? <Form key={JSON.stringify(data)} now={data} onSaved={reload} /> : <Waiting count={4} />}{ONLINE && <Again />}</Page>;
}
