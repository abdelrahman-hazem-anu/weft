// The whole catalogue. Staff can look, managers and owners can also change what is on sale.
import { post, qs } from '../../core/api.js';
import { money, num, plural } from '../../core/format.js';
import { Link, useRoute } from '../../core/router.jsx';
import { useStore } from '../../core/store.jsx';
import { Act, Page, Pick, Search, Status, Table, Tabs, Thumb, useAdmin, useAsk, useFilters, useList, WORDS } from '../ui.jsx';

const STATES = ['all', 'live', 'draft', 'archived'];

export default function Products() {
  const { can, changed } = useAdmin(), { store, say } = useStore(), { go } = useRoute(), [ask, question] = useAsk();
  const [f, set] = useFilters({ status: 'all', category: '', q: '' }), status = STATES.includes(f.status) ? f.status : 'all', edit = can('products');
  const list = useList('/admin/products' + qs({ status: status === 'all' ? '' : status, category: f.category, q: f.q }));

  async function turn(p, to) {
    if (to === 'archived' && !(await ask({ title: `Archive ${p.name}?`, text: 'It leaves the shop but stays in old orders and reports. You can put it back on sale later.', yes: 'Archive it' }))) return;
    await post(`/admin/products/${p.id}/status`, { status: to }); changed({ shop: true }); list.reload();
    say(to === 'live' ? `${p.name} is on sale.` : to === 'draft' ? `${p.name} is off the shop.` : `${p.name} is archived.`);
  }
  const columns = [
    { key: 'name', label: 'Product', show: p => <span className="a-with-pic">{p.image ? <Thumb src={p.image} /> : <i className="a-thumb a-thumb-none" aria-hidden="true" />}<span className="a-two-lines"><Link className="a-strong" to={'/admin/products/' + p.id}>{p.name}</Link><small>{p.maker}</small></span></span> },
    { key: 'category', label: 'Category', show: p => p.categoryName },
    { key: 'status', label: 'Status', show: p => <Status value={p.status} /> },
    { key: 'price', label: 'Price', num: true, show: p => <span className="a-two-lines">{money(p.price)}{p.was && <small><s>{money(p.was)}</s></small>}</span> },
    { key: 'stock', label: 'In stock', num: true, show: p => <span className="a-two-lines">{num(p.stock)}{p.low > 0 && <small data-low="">{plural(p.low, 'size')} low</small>}</span> },
    { key: 'sold', label: 'Sold', num: true, show: p => num(p.sold) },
    ...(edit ? [{ key: 'act', label: 'Actions', hide: true, show: p => <span className="a-row-acts">
      {p.status === 'live' ? <Act className="a-btn a-btn-small" run={() => turn(p, 'draft')}>Take off</Act> : <Act className="a-btn a-btn-small" run={() => turn(p, 'live')}>Put on sale</Act>}
      {p.status !== 'archived' && <Act className="a-btn a-btn-small a-btn-quiet" run={() => turn(p, 'archived')}>Archive</Act>}</span> }] : []),
  ];
  return (
    <Page title="Products" lead={edit ? undefined : 'You can look everything up here. A manager or the owner can change it.'} actions={edit && <Link className="a-btn a-btn-main" to="/admin/products/new">Add a product</Link>}>
      <div className="a-tools">
        <Tabs label="Status" value={status} onChange={v => set({ status: v })} items={STATES.map(s => ({ value: s, label: s === 'all' ? 'All' : WORDS[s], count: list.data?.counts?.[s] ?? 0 }))} />
        <Pick label="Category" value={f.category} onChange={v => set({ category: v })} options={[{ value: '', label: 'Every category' }, ...(store?.categories || []).map(c => ({ value: c.slug, label: c.name }))]} />
        <Search label="Name or maker" value={f.q} onChange={q => set({ q })} />
      </div>
      <Table caption="Products" columns={columns} list={list} onOpen={p => go('/admin/products/' + p.id)} empty={f.q || f.category || status !== 'all' ? 'Nothing matches these filters.' : 'Add your first product and it will show up here.'} />
      {question}
    </Page>
  );
}
