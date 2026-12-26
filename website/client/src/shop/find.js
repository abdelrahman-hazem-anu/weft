// Filtering happens in the browser: the whole shop is one small list, so every choice answers at once.
import { plain as nameOf } from '../core/pictures.js';
const FAMILIES = [
  ['Black', '#1a1a1c', /black|charcoal/i], ['Grey', '#9a9a9d', /grey|slate|charcoal/i], ['White', '#f7f7f5', /white|chalk/i], ['Red', '#fe3242', /red|rust/i], ['Blue', '#22384a', /blue|navy|denim/i],
  ['Brown', '#7a5e46', /brown|camel|sand|tan/i], ['Green', '#4d7a55', /green|olive|khaki/i], ['Pink', '#e78fa3', /pink/i], ['Yellow', '#e6c345', /yellow|gold/i],
];
export const families = items => FAMILIES.filter(([, , test]) => items.some(p => p.colours.some(c => test.test(c.name)))).map(([name, hex]) => ({ name, hex }));
const inFamily = (p, name) => { const f = FAMILIES.find(x => x[0] === name); return !!f && p.colours.some(c => f[2].test(c.name)); };
const plain = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const list = v => (v || '').split(',').filter(Boolean);
export const readFilters = query => ({ category: query.get('category') || '', q: query.get('q') || '', who: query.get('who') || '', colour: list(query.get('colour')), size: list(query.get('size')), sale: query.get('sale') === '1', sort: query.get('sort') || '' });
export const isFiltered = f => !!(f.q || f.who || f.colour.length || f.size.length || f.sale);

const TESTS = {
  category: (p, f) => !f.category || p.category === f.category,
  who: (p, f) => !f.who || p.audience === f.who || p.audience === 'unisex',
  colour: (p, f) => !f.colour.length || f.colour.some(c => inFamily(p, c)),
  size: (p, f) => !f.size.length || p.sizes.some(s => s.stock > 0 && f.size.includes(s.size)),
  sale: (p, f) => !f.sale || p.was > p.price,
  q: (p, f) => { if (!f.q) return true; const hay = plain([p.name, p.categoryName, p.short, p.model?.cloth, p.model?.fit, ...p.colours.map(c => c.name)].filter(Boolean).join(' ')); return plain(f.q).split(/\s+/).every(w => hay.includes(w)); },
};
/** `skip` leaves one filter out, to count what each of its choices would bring. */
export const passes = (p, f, skip) => Object.entries(TESTS).every(([k, test]) => k === skip || test(p, f));
const SORTS = { new: (a, b) => b.isNew - a.isNew || b.id - a.id, 'price-asc': (a, b) => a.price - b.price, 'price-desc': (a, b) => b.price - a.price, name: (a, b) => a.name.localeCompare(b.name) };
export const find = (items, f) => { const out = items.filter(p => passes(p, f)); return SORTS[f.sort] ? out.sort(SORTS[f.sort]) : out; };
export const countWith = (items, f, key, value) => items.filter(p => passes(p, f, key) && TESTS[key](p, { ...f, [key]: Array.isArray(f[key]) ? [value] : value })).length;

// The first photo of each of our own pieces also comes in a large version. Pictures an admin uploads have one size.
const ours = file => /^\/pieces\/[a-z0-9-]+\.webp$/.test(nameOf(file) || '');
export const largeOf = file => ours(file) && !/-\d\.webp(\?|$)/.test(file) ? file.replace('.webp', '-large.webp') : file;
