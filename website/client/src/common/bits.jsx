// Small pieces that many pages use. They carry no looks of their own: each shop dresses them in its style sheet.
import { money, saving } from '../core/format.js';
import { useStore } from '../core/store.jsx';

export const Price = ({ price, was }) => (
  <span className="price">
    <span className="price-now num">{money(price)}</span>
    {was > price && <><s className="price-was num"><span className="sr">Before: </span>{money(was)}</s> <span className="price-cut num">{saving(price, was)}% off</span></>}
  </span>
);

export const Icon = ({ d, size = 20 }) => <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
export const icons = { close: 'M5 5l10 10M15 5L5 15', less: 'M5 10h10', more: 'M10 5v10M5 10h10', heart: 'M10 16.5S3 12.6 3 7.7C3 5.4 4.7 4 6.5 4 8.1 4 9.3 4.9 10 6.2 10.7 4.9 11.9 4 13.5 4 15.3 4 17 5.4 17 7.7c0 4.9-7 8.8-7 8.8z', tick: 'M4 10.5l4 4 8-9', next: 'M4 10h12M11 5l5 5-5 5', down: 'M4.5 7.5l5.5 5.5 5.5-5.5' };

export function Qty({ value, max = 10, onChange, name }) {
  return (
    <div className="qty" role="group" aria-label={`Quantity of ${name}`}>
      <button type="button" onClick={() => onChange(value - 1)} aria-label={value === 1 ? 'Take it out' : 'One less'}><Icon d={icons.less} size={16} /></button>
      <output className="num">{value}</output>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="One more"><Icon d={icons.more} size={16} /></button>
    </div>
  );
}

export const Trouble = ({ error, retry, children }) => (
  <div className="trouble" role="alert"><p>{children || error?.message || error}</p>{retry && <button type="button" className="btn btn-small" onClick={retry}>Try again</button>}</div>
);
export const Waiting = ({ label = 'Loading', count = 3 }) => (
  <div className="waiting" role="status"><span className="sr">{label}</span>{Array.from({ length: count }, (_, i) => <span key={i} className="waiting-bar" aria-hidden="true" />)}</div>
);

export function Toast() {
  const { toast, hush } = useStore();
  return (
    <div className="toast" role="status" data-on={toast ? '' : undefined} data-bad={toast?.bad ? '' : undefined}>
      {toast && <div className="toast-in" key={toast.id}><span>{toast.text}</span>{toast.run && <button type="button" onClick={() => { toast.run(); hush(); }}>{toast.action}</button>}</div>}
    </div>
  );
}

export function SaveButton({ product, withText }) {
  const { saved, toggleSaved, me } = useStore(), on = saved.has(product.id);
  if (me && me.role !== 'customer') return null;
  return (
    <button type="button" className="save" aria-pressed={on} aria-label={withText ? undefined : `Save ${product.name}`} onClick={() => toggleSaved(product.id, product.name)}>
      <Icon d={icons.heart} />{withText && <span>{on ? 'Saved' : 'Save for later'}</span>}
    </button>
  );
}
