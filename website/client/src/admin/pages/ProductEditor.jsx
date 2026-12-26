// One product: words, price, photos, and a grid of colours and sizes.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, icons, Trouble, Waiting } from '../../common/bits.jsx';
import { del, post, put, upload } from '../../core/api.js';
import { num } from '../../core/format.js';
import { Field, FormMessage, useForm } from '../../core/forms.jsx';
import { holdBack, Link, useRoute } from '../../core/router.jsx';
import { useLoad, useStore } from '../../core/store.jsx';
import words from '../../shop/words.js';
import { asNumber, onlyDigits, Page, Status, Swatch, useAdmin, useAsk } from '../ui.jsx';

let lastKey = 0; const newKey = () => 'n' + ++lastKey;
const AUDIENCE = [{ value: 'unisex', label: 'Everyone' }, { value: 'women', label: 'Women' }, { value: 'men', label: 'Men' }];
const ROLES = [{ value: 'main', label: 'Main photo' }, { value: 'alt', label: 'Second photo' }, { value: 'detail', label: 'Detail' }];
const rules = {
  name: v => v.trim().length < 2 ? 'Give it a name.' : '', maker: v => v.trim() ? '' : 'Who makes it?', category: v => v ? '' : 'Choose a category.', short: v => v.trim() ? '' : 'One line for the shop.',
  price: v => Number(v) > 0 ? '' : 'Enter the price in whole pounds.', was: (v, all) => v !== '' && Number(v) <= Number(all.price) ? 'The old price must be higher than the price.' : '',
};

/** Phone photos are huge. This makes them small enough to send, in the browser, before they are uploaded. */
async function shrink(file) {
  try {
    const pic = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(pic.width, pic.height));
    if (k === 1 && file.size < 900000) return file;
    const c = document.createElement('canvas'); c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k);
    c.getContext('2d').drawImage(pic, 0, 0, c.width, c.height);
    return await new Promise(done => c.toBlob(b => done(b || file), 'image/webp', .88));
  } catch { return file; }
}

function start(p) {
  const colours = [], cells = {}, sizes = [];
  for (const v of p?.variants || []) {
    let c = colours.find(x => x.name === v.colour); if (!c) colours.push(c = { key: newKey(), name: v.colour, hex: v.hex });
    if (!sizes.includes(v.size)) sizes.push(v.size);
    cells[c.key + '|' + v.size] = { id: v.id, stock: v.stock, lowAt: v.lowAt, active: v.active, sold: v.sold };
  }
  return {
    words: { name: p?.name || '', maker: p?.maker || '', category: p?.category || '', audience: p?.audience || 'unisex', short: p?.short || '', description: p?.description || '', price: p ? String(p.price) : '', was: p?.was ? String(p.was) : '', featured: !!p?.featured },
    more: { specs: (p?.specs || []).map(s => ({ ...s, key: newKey() })), images: (p?.images || []).map(i => ({ ...i, colour: i.colour || '', key: newKey() })), colours, cells, sizes },
  };
}
const moved = (list, from, to) => { const next = [...list]; next.splice(to, 0, next.splice(from, 1)[0]); return next; };

const Order = ({ i, n, what, onMove }) => <><button type="button" className="a-mini" disabled={i === 0} onClick={() => onMove(i, i - 1)} aria-label={`Move ${what} earlier`}><Icon size={16} d="M10 15V5M5.5 9.5L10 5l4.5 4.5" /></button><button type="button" className="a-mini" disabled={i === n - 1} onClick={() => onMove(i, i + 1)} aria-label={`Move ${what} later`}><Icon size={16} d="M10 5v10M5.5 10.5L10 15l4.5-4.5" /></button></>;

function Photos({ images, colours, set }) {
  const { say } = useStore(), [sending, setSending] = useState([]), input = useRef(null), [over, setOver] = useState(false);
  async function take(files) {
    const other = [...files].find(f => !/^image\/(jpeg|png|webp)$/.test(f.type)); if (other) say(`${other.name} is not a JPEG, PNG or WebP photo.`, { bad: true, stay: 6000 });
    const list = [...files].filter(f => /^image\/(jpeg|png|webp)$/.test(f.type)).map(file => ({ file, key: newKey(), error: '' })); if (!list.length) return;
    setSending(s => [...s, ...list]);
    await Promise.all(list.map(async item => {
      try {
        const { file } = await upload('/admin/uploads', await shrink(item.file));
        set(old => [...old, { key: item.key, file, alt: '', role: old.some(i => i.role === 'main') ? old.some(i => i.role === 'alt') ? 'detail' : 'alt' : 'main', colour: '' }]);
        setSending(s => s.filter(x => x.key !== item.key));
      } catch (e) { setSending(s => s.map(x => x.key === item.key ? { ...x, error: e.message } : x)); }
    }));
  }
  const change = (i, part) => set(old => old.map((x, n) => n === i ? { ...x, ...part } : part.role === 'main' && x.role === 'main' && x.colour === (part.colour ?? old[i].colour) ? { ...x, role: 'detail' } : x));
  return (
    <div className="a-photos">
      <ul>{images.map((im, i) => (
        <li key={im.key}>
          <img src={im.file} alt={im.alt} width="160" height="160" loading="lazy" />
          <div className="a-photo-fields">
            <label>Use as<select value={im.role} onChange={e => change(i, { role: e.target.value })}>{ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}</select></label>
            <label>Colour<select value={im.colour} onChange={e => change(i, { colour: e.target.value })}><option value="">Every colour</option>{[...new Set([...colours.map(c => c.name), im.colour].filter(Boolean))].map(c => <option key={c}>{c}</option>)}</select></label>
            <label className="a-wide">What is in the photo<input value={im.alt} maxLength="160" onChange={e => change(i, { alt: e.target.value })} placeholder="Read aloud to people who cannot see it" /></label>
          </div>
          <div className="a-photo-acts"><Order i={i} n={images.length} what="photo" onMove={(a, b) => set(old => moved(old, a, b))} /><button type="button" className="a-mini" onClick={() => set(old => old.filter((_, n) => n !== i))} aria-label="Remove photo"><Icon size={16} d={icons.close} /></button></div>
        </li>))}
        {sending.map(s => <li key={s.key} className="a-photo-wait" data-bad={s.error ? '' : undefined}><p>{s.file.name}</p><p role="status">{s.error || 'Uploading'}</p>{s.error && <button type="button" className="a-btn a-btn-small" onClick={() => setSending(l => l.filter(x => x.key !== s.key))}>Remove</button>}</li>)}
      </ul>
      <div className="a-drop" data-over={over ? '' : undefined} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={e => { take(e.target.files); e.target.value = ''; }} />
        <button type="button" className="a-btn" onClick={() => input.current.click()}>Choose photos</button><span>or drop them here. JPEG, PNG or WebP.</span>
      </div>
    </div>
  );
}

function Grid({ more, setMore, allSizes, low, setLow }) {
  const { colours, sizes, cells } = more, [size, setSize] = useState('');
  const order = s => { const i = allSizes.indexOf(s); return i < 0 ? 999 : i; }, shown = [...sizes].sort((a, b) => order(a) - order(b));
  const setCell = (key, cell) => setMore(m => { const next = { ...m.cells }; if (cell) next[key] = cell; else delete next[key]; return { ...m, cells: next }; });
  const addSize = s => { const clean = s.trim(); if (clean && !sizes.includes(clean)) setMore(m => ({ ...m, sizes: [...m.sizes, clean] })); setSize(''); };
  const editColour = (key, part) => setMore(m => ({ ...m, colours: m.colours.map(c => c.key === key ? { ...c, ...part } : c) }));
  const free = allSizes.filter(s => !sizes.includes(s));
  return (
    <div className="a-variants">
      {colours.map(c => (
        <fieldset key={c.key}>
          <legend className="a-sr">{c.name || 'New colour'}</legend>
          <div className="a-colour"><label className="a-colour-pick"><span className="a-sr">Colour of {c.name || 'the new colour'}</span><input type="color" value={c.hex} onChange={e => editColour(c.key, { hex: e.target.value })} /><Swatch hex={c.hex} name={c.name} /></label>
            <label className="a-colour-name"><span className="a-sr">Name of the colour</span><input value={c.name} maxLength="40" placeholder="Name of the colour" onChange={e => editColour(c.key, { name: e.target.value })} /></label>
            {!shown.some(s => cells[c.key + '|' + s]?.id) && <button type="button" className="a-btn a-btn-small a-btn-quiet" onClick={() => setMore(m => ({ ...m, colours: m.colours.filter(x => x.key !== c.key), cells: Object.fromEntries(Object.entries(m.cells).filter(([k]) => !k.startsWith(c.key + '|'))) }))}>Remove</button>}</div>
          <div className="a-sizes">{shown.map(s => {
            const key = c.key + '|' + s, cell = cells[key];
            if (!cell) return <button key={s} type="button" className="a-size a-size-off" onClick={() => setCell(key, { stock: '', active: true, fresh: true })} aria-label={`Sell size ${s}${c.name ? ' in ' + c.name : ''}`}><b>{s}</b><span>Add</span></button>;
            if (cell.fresh) return <div key={s} className="a-size a-size-new"><b>{s}</b><input inputMode="numeric" value={cell.stock} placeholder="0" onChange={e => setCell(key, { ...cell, stock: onlyDigits(e.target.value) })} aria-label={`Pieces of size ${s}${c.name ? ' in ' + c.name : ''}`} /><button type="button" onClick={() => setCell(key, null)}>Undo</button></div>;
            return <label key={s} className="a-size" data-off={cell.active ? undefined : ''}><b>{s}</b><span className="num">{num(cell.stock)} left</span><input type="checkbox" checked={cell.active} onChange={e => setCell(key, { ...cell, active: e.target.checked })} aria-label={`Sell size ${s} in ${c.name}`} /></label>;
          })}</div>
        </fieldset>))}
      <div className="a-add-row">
        <button type="button" className="a-btn" onClick={() => setMore(m => ({ ...m, colours: [...m.colours, { key: newKey(), name: '', hex: '#7c7f8a' }] }))}>Add a colour</button>
        {free.length > 0 && <div className="a-pick"><label className="a-sr" htmlFor="add-size">Add a size</label><select id="add-size" value="" onChange={e => addSize(e.target.value)}><option value="">Add a size</option>{free.map(s => <option key={s}>{s}</option>)}</select></div>}
        <span className="a-other-size"><label className="a-sr" htmlFor="new-size">Another size</label><input id="new-size" value={size} maxLength="12" placeholder="Another size" onChange={e => setSize(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addSize(size); } }} />{size.trim() && <button type="button" className="a-btn a-btn-small" onClick={() => addSize(size)}>Add</button>}</span>
      </div>
      <p className="a-small">New sizes start with the number you type. After that, stock is counted on the <Link className="a-link" to="/admin/stock">Stock page</Link>. Warn when a new size falls to <input className="a-tiny" inputMode="numeric" value={low} onChange={e => setLow(onlyDigits(e.target.value).slice(0, 3))} aria-label="Low stock warning for new sizes" />.</p>
    </div>
  );
}

function Editor({ product, onSaved }) {
  const { store, say } = useStore(), { changed } = useAdmin(), { go } = useRoute(), [ask, question] = useAsk();
  const first = useMemo(() => start(product), [product]), form = useForm(first.words, rules), [more, setMore] = useState(first.more), [low, setLow] = useState('3'), [saved, setSaved] = useState(false);
  const dirty = !saved && (form.values !== first.words && JSON.stringify(form.values) !== JSON.stringify(first.words) || JSON.stringify(more) !== JSON.stringify(first.more));
  // Unsaved work is easy to lose with one wrong click, so leaving asks first.
  useEffect(() => {
    if (!dirty) return;
    const sure = () => confirm('Leave without saving your changes?'), close = e => e.preventDefault(), click = e => { const a = e.target.closest?.('a[href]'); if (a && !a.target && !sure()) { e.preventDefault(); e.stopPropagation(); } };
    const free = holdBack(sure); addEventListener('beforeunload', close); document.addEventListener('click', click, true);
    return () => { free(); removeEventListener('beforeunload', close); document.removeEventListener('click', click, true); };
  }, [dirty]);
  const part = name => fn => setMore(m => ({ ...m, [name]: typeof fn === 'function' ? fn(m[name]) : fn }));

  const save = status => form.submit(async v => {
    const { colours, sizes, cells, specs, images } = more, names = colours.map(c => c.name.trim().toLowerCase());
    if (names.some(n => !n)) throw new Error('Every colour needs a name.');
    if (new Set(names).size < names.length) throw new Error('Two colours have the same name.');
    const variants = colours.flatMap(c => sizes.filter(s => cells[c.key + '|' + s]).map(s => {
      const cell = cells[c.key + '|' + s], row = { colour: c.name.trim(), hex: c.hex, size: s, active: cell.active, lowAt: cell.fresh ? Number(low || 0) : cell.lowAt };
      return cell.fresh ? { ...row, stock: Number(cell.stock || 0) } : { ...row, id: cell.id };
    }));
    const body = {
      name: v.name, maker: v.maker, category: v.category, audience: v.audience, short: v.short, description: v.description, price: Number(v.price), was: asNumber(v.was), featured: v.featured, status,
      specs: specs.filter(s => s.label.trim() && s.value.trim()).map(({ label, value }) => ({ label, value })),
      images: images.map(({ file, alt, role, colour }) => ({ file, alt: alt || v.name, role, colour: colour || null })), variants,
    };
    const { product: p } = await (product ? put('/admin/products/' + product.id, body) : post('/admin/products', body));
    setSaved(true); changed({ shop: true }); say(status === 'live' ? `${p.name} is saved and on sale.` : `${p.name} is saved.`);
    if (product) onSaved(p); else go('/admin/products/' + p.id, { replace: true });
  });
  async function remove() {
    if (!(await ask({ title: `Delete ${product.name}?`, text: 'It has never been sold, so it can go for good. Its photos and stock history go with it.', yes: 'Delete it', danger: true }))) return;
    try { await del('/admin/products/' + product.id); setSaved(true); changed({ shop: true }); say(`${product.name} is deleted.`); go('/admin/products', { replace: true }); } catch (e) { say(e.message, { bad: true, stay: 6000 }); }
  }
  const status = product?.status || 'draft', sold = product?.variants.some(v => v.sold > 0), cats = (store?.categories || []).map(c => ({ value: c.slug, label: c.name }));
  return (
    <Page title={product ? product.name : 'New product'} className="a-editor" lead={<><Link className="a-link" to="/admin/products">All products</Link>{product && <> <Status value={status} />{status === 'live' && <> <Link className="a-link" to={words.path(product.slug)}>See it in the shop</Link></>}</>}</>}>
      <form ref={form.ref} onSubmit={save(status)} noValidate>
        <section><h2>Words and price</h2>
          <div className="a-form">
            <Field form={form} name="name" label="Name" maxLength="80" /><Field form={form} name="maker" label="Maker" maxLength="60" />
            <Field form={form} name="category" label="Category" as="select" options={cats} /><Field form={form} name="audience" label="For" as="select" options={AUDIENCE} />
            <Field form={form} name="price" label="Price, EGP" inputMode="numeric" format={onlyDigits} /><Field form={form} name="was" label="Old price, EGP" optional inputMode="numeric" format={onlyDigits} hint="Shown crossed out, with the saving." />
            <Field form={form} name="short" label="One line" maxLength="120" className="a-wide" hint="Under the name, in lists and at the top of the page." /><Field form={form} name="description" label="Description" as="textarea" rows="4" maxLength="2000" className="a-wide" optional />
            <label className="a-check a-wide"><input type="checkbox" checked={form.values.featured} onChange={e => form.set('featured', e.target.checked)} /> Show it among the favourites on the front page</label>
          </div></section>
        <section><h2>Photos</h2><Photos images={more.images} colours={more.colours} set={part('images')} /></section>
        <section><h2>Colours and sizes</h2><Grid more={more} setMore={setMore} allSizes={store?.sizes || []} low={low} setLow={setLow} /></section>
        <section><h2>Details</h2>
          <ul className="a-specs">{more.specs.map((s, i) => <li key={s.key}><input value={s.label} maxLength="40" placeholder="What" aria-label="What it is about" onChange={e => part('specs')(l => l.map((x, n) => n === i ? { ...x, label: e.target.value } : x))} /><input value={s.value} maxLength="120" placeholder="Answer" aria-label="The answer" onChange={e => part('specs')(l => l.map((x, n) => n === i ? { ...x, value: e.target.value } : x))} /><Order i={i} n={more.specs.length} what="detail" onMove={(a, b) => part('specs')(l => moved(l, a, b))} /><button type="button" className="a-mini" aria-label="Remove detail" onClick={() => part('specs')(l => l.filter((_, n) => n !== i))}><Icon size={16} d={icons.close} /></button></li>)}</ul>
          <button type="button" className="a-btn" onClick={() => part('specs')(l => [...l, { key: newKey(), label: '', value: '' }])}>Add a detail</button></section>
        <div className="a-save"><FormMessage form={form} />
          {product && !sold && <button type="button" className="a-btn a-btn-quiet" onClick={remove}>Delete</button>}
          {status === 'live' ? <button className="a-btn a-btn-main" disabled={form.busy}>{form.busy ? 'Saving' : 'Save'}</button> : <><button className="a-btn" disabled={form.busy}>{form.busy ? 'Saving' : 'Save, not on sale yet'}</button><button type="button" className="a-btn a-btn-main" disabled={form.busy} onClick={save('live')}>Save and put on sale</button></>}</div>
      </form>
      {question}
    </Page>
  );
}

function ReadOnly({ p }) {
  const { variants } = p;
  return (
    <Page title={p.name} lead={<><Link className="a-link" to="/admin/products">All products</Link> <Status value={p.status} /></>}>
      <div className="a-read"><ul className="a-read-pics">{p.images.slice(0, 4).map(i => <li key={i.file}><img src={i.file} alt={i.alt} width="220" height="220" loading="lazy" /></li>)}</ul>
        <div><p className="a-big">{p.short}</p><p>{p.description}</p><dl className="a-pairs">{p.specs.map(s => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl>
          <h2>Stock</h2>{[...new Set(variants.map(v => v.colour))].map(c => <div key={c} className="a-read-stock"><h3><Swatch hex={variants.find(v => v.colour === c).hex} name={c} /> {c}</h3><div className="a-sizes">{variants.filter(v => v.colour === c).map(v => <span key={v.id} className="a-size" data-off={v.active ? undefined : ''}><b>{v.size}</b><span className="num">{num(v.stock)} left</span></span>)}</div></div>)}</div></div>
    </Page>
  );
}

export default function ProductEditor({ id }) {
  const { can } = useAdmin(), fresh = id === 'new', [now, setNow] = useState(null);      // now = what the last save answered
  const { data, error, reload } = useLoad(fresh ? null : '/admin/products/' + id, { keep: false });
  if (fresh) return can('products') ? <Editor key="new" onSaved={() => {}} /> : <Page title="Products"><Trouble>Your account can look at products but not add them.</Trouble></Page>;
  if (error) return <Page title="Product"><Trouble error={error} retry={reload} /></Page>;
  if (!data || String(data.product.id) !== String(id)) return <Page title="Product"><Waiting count={7} /></Page>;
  const product = now?.id === data.product.id ? now : data.product;
  return can('products') ? <Editor key={product.id + '-' + product.updated_at} product={product} onSaved={setNow} /> : <ReadOnly p={product} />;
}
