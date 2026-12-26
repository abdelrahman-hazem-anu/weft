// Every order, filtered by where it is. A row opens beside the list, at its own address.
import { useState } from 'react';
import { qs } from '../../core/api.js';
import { dateTime, money, num } from '../../core/format.js';
import { Link, useRoute } from '../../core/router.jsx';
import { Page, Pager, Panel, Search, Status, Table, Tabs, Thumb, useAdmin, useFilters, useList, WORDS } from '../ui.jsx';
import OrderPanel from './OrderPanel.jsx';

const STATES = ['all', 'new', 'packed', 'shipped', 'delivered', 'cancelled', 'returned'];

function Download({ status, open, onClose }) {
  const [from, setFrom] = useState(''), [to, setTo] = useState('');
  return (
    <Panel open={open} onClose={onClose} title="Download orders" className="a-panel-small"
      foot={<a className="a-btn a-btn-main" href={'/api/admin/orders.csv' + qs({ status: status === 'all' ? '' : status, from, to })} download onClick={onClose}>Download the file</a>}>
      <p>A file for Excel or Google Sheets with {status === 'all' ? 'every order' : `the orders marked “${WORDS[status].toLowerCase()}”`}. Leave the dates empty for all of them.</p>
      <div className="a-two">
        <div className="field"><label htmlFor="csv-from">From</label><input id="csv-from" type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} /></div>
        <div className="field"><label htmlFor="csv-to">Up to</label><input id="csv-to" type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} /></div>
      </div>
    </Panel>
  );
}

export default function Orders({ id }) {
  const { can } = useAdmin(), { go, search } = useRoute(), [file, setFile] = useState(false);
  const [f, set] = useFilters({ status: 'all', q: '', page: '1' }), status = STATES.includes(f.status) ? f.status : 'all';
  const list = useList('/admin/orders' + qs({ status: status === 'all' ? '' : status, q: f.q, page: f.page === '1' ? '' : f.page }));
  const open = o => go('/admin/orders/' + o.id + search, { keep: true, move: null }), counts = list.data?.counts;
  const columns = [
    { key: 'number', label: 'Order', show: o => <span className="a-with-pic">{o.image ? <Thumb src={o.image} /> : <i className="a-thumb a-thumb-none" aria-hidden="true" />}<span className="a-two-lines"><Link className="a-strong num" to={'/admin/orders/' + o.id + search} keep move={null}>{o.number}</Link><small>{o.what}{o.units > 1 && ` and ${num(o.units - 1)} more`}</small></span></span> },
    { key: 'name', label: 'Customer', show: o => <span className="a-two-lines"><b>{o.name}</b><small>{o.city}</small></span> },
    { key: 'status', label: 'Status', show: o => <Status value={o.status} /> },
    { key: 'pay', label: 'Payment', show: o => <span className="a-two-lines">{o.payMethod === 'card' ? 'Card' : 'Cash'}<small>{WORDS[o.payStatus]}</small></span> },
    { key: 'units', label: 'Items', num: true, show: o => num(o.units) },
    { key: 'total', label: 'Total', num: true, show: o => <b>{money(o.total)}</b> },
    { key: 'placed', label: 'Placed', num: true, show: o => dateTime(o.placedAt) },
  ];
  return (
    <Page title="Orders" actions={can('export') && <button type="button" className="a-btn" onClick={() => setFile(true)}>Download</button>}>
      <div className="a-tools">
        <Tabs label="Status" value={status} onChange={v => set({ status: v })} items={STATES.map(s => ({ value: s, label: s === 'all' ? 'All' : WORDS[s], count: counts?.[s] ?? 0 }))} />
        <Search label="Number, name, email or phone" value={f.q} onChange={q => set({ q })} />
      </div>
      <Table caption="Orders" columns={columns} list={list} onOpen={open} current={Number(id)} empty={f.q ? `No order matches “${f.q}”.` : 'Orders will show up here as soon as someone buys something.'} />
      <Pager data={list.data} onPage={page => set({ page })} />
      <OrderPanel id={id} onClose={() => go('/admin/orders' + search, { keep: true, move: null })} onChanged={list.reload} />
      <Download status={status} open={file} onClose={() => setFile(false)} />
    </Page>
  );
}
