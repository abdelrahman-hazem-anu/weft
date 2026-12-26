// People with an account: what they bought, how to reach them, and the switch that stops an account.
import { useEffect, useState } from 'react';
import { Trouble, Waiting } from '../../common/bits.jsx';
import { post, qs } from '../../core/api.js';
import { ago, date, money, num, plural } from '../../core/format.js';
import { Link, useRoute } from '../../core/router.jsx';
import { useLoad, useStore } from '../../core/store.jsx';
import { Act, Empty, Mail, Page, Pager, Panel, Search, Status, Table, useAdmin, useAsk, useFilters, useList } from '../ui.jsx';

function CustomerPanel({ id, onClose, onChanged }) {
  const [shown, setShown] = useState(id), { say } = useStore(), { changed } = useAdmin(), [ask, question] = useAsk();
  useEffect(() => { if (id) setShown(id); }, [id]);
  const { data, error, loading, reload } = useLoad(shown ? '/admin/customers/' + shown : null, { keep: false }), c = data?.customer, blocked = c?.status === 'blocked';
  async function turn() {
    if (!blocked && !(await ask({ title: `Block ${c.name}?`, text: 'They are signed out everywhere and cannot sign in or order with this account. Their past orders stay.', yes: 'Block the account', danger: true }))) return;
    await post(`/admin/customers/${c.id}/status`, { status: blocked ? 'active' : 'blocked' });
    say(blocked ? `${c.name} can sign in again.` : `${c.name} is blocked.`); changed(); reload(); onChanged();
  }
  return (
    <>
      <Panel open={!!id} onClose={onClose} title={c ? c.name : 'Customer'} sub={c && <><Status value={c.status} /> <span>since {date(c.createdAt)}</span></>} foot={c && <Act className={'a-btn ' + (blocked ? '' : 'a-btn-quiet')} run={turn}>{blocked ? 'Unblock the account' : 'Block the account'}</Act>}>
        {error ? <Trouble error={error} retry={reload} /> : loading || !c ? <Waiting count={5} /> : <>
          <dl className="a-tiles"><div><dt>Spent</dt><dd>{money(c.spent)}</dd></div><div><dt>Orders</dt><dd>{num(c.orders)}</dd></div><div><dt>Last order</dt><dd>{c.lastOrder ? ago(c.lastOrder) : 'None yet'}</dd></div></dl>
          <section><h3>Contact</h3><p><a href={'mailto:' + c.email}><Mail at={c.email} /></a><br /><a href={'tel:' + c.phone.replace(/\s/g, '')}>{c.phone}</a><br />{c.city}</p></section>
          <section><h3>Orders</h3>{data.orders.length ? <ul className="a-mini-list">{data.orders.map(o => <li key={o.id}><Link className="a-strong num" to={'/admin/orders/' + o.id}>{o.number}</Link><span>{date(o.placedAt)}, {plural(o.items.reduce((n, i) => n + i.qty, 0), 'item')}</span><Status value={o.status} /><b className="num">{money(o.total)}</b></li>)}</ul> : <Empty>They have an account but no orders yet.</Empty>}</section>
        </>}
      </Panel>
      {question}
    </>
  );
}

export default function Customers({ id }) {
  const { go, search } = useRoute(), [f, set] = useFilters({ q: '', page: '1' });
  const list = useList('/admin/customers' + qs({ q: f.q, page: f.page === '1' ? '' : f.page })), to = c => '/admin/customers/' + c.id + search;
  const columns = [
    { key: 'name', label: 'Customer', show: c => <span className="a-two-lines"><Link className="a-strong" to={to(c)} keep move={null}>{c.name}</Link><small><Mail at={c.email} /></small></span> },
    { key: 'city', label: 'City', show: c => c.city },
    { key: 'status', label: 'Account', show: c => <Status value={c.status} /> },
    { key: 'orders', label: 'Orders', num: true, show: c => num(c.orders) },
    { key: 'spent', label: 'Spent', num: true, show: c => <b>{money(c.spent)}</b> },
    { key: 'last', label: 'Last order', num: true, show: c => c.lastOrder ? ago(c.lastOrder) : 'None yet' },
  ];
  return (
    <Page title="Customers" lead={list.data && !f.q ? `${plural(list.data.total, 'person', 'people')} with an account. Guests are only in their orders.` : undefined}>
      <div className="a-tools"><Search label="Name, email, phone or city" value={f.q} onChange={q => set({ q })} /></div>
      <Table caption="Customers" columns={columns} list={list} current={Number(id)} onOpen={c => go(to(c), { keep: true, move: null })} empty={f.q ? `Nobody matches “${f.q}”.` : 'Customers will show up here when they make an account.'} />
      <Pager data={list.data} onPage={page => set({ page })} />
      <CustomerPanel id={id} onClose={() => go('/admin/customers' + search, { keep: true, move: null })} onChanged={list.reload} />
    </Page>
  );
}
