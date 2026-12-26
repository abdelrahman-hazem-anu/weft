// Add-ons for a product, at most one of each kind. `value` is { group: { id, note } }.
import { money } from '../core/format.js';
import { calm } from '../core/motion.js';

export const groupsOf = extras => { const out = new Map(); for (const e of extras || []) out.set(e.group, [...(out.get(e.group) || []), e]); return [...out]; };
/** The list a bag line needs, with names and prices for showing it straight away. */
export const chosen = (extras, value) => Object.values(value).filter(Boolean).map(v => { const e = extras.find(x => x.id === v.id); return { id: v.id, note: v.note, name: e.name, price: e.price }; });
/** What is still missing, in plain words, or ''. Prescriptions are checked by the page that draws them. */
export const missing = (extras, value) => { for (const v of Object.values(value).filter(Boolean)) { const e = extras.find(x => x.id === v.id); if (e?.needs === 'text' && !(v.note || '').trim()) return `Write the text for “${e.name}”.`; } return ''; };
/** Brings the empty text field into view and puts the cursor in it. */
export const askForWords = () => { const field = document.querySelector('.extra-note input'); field?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); field?.focus({ preventScroll: true }); };

export default function ExtraPicker({ extras, value, onChange, title = 'Add something?', skip = [], renderNote, wrong = '' }) {
  const set = (group, v) => onChange({ ...value, [group]: v });
  const groups = groupsOf(extras).filter(([g]) => !skip.includes(g)); if (!groups.length) return null;
  return (
    <div className="extras">
      {title && <h2 className="extras-title">{title}</h2>}
      {groups.map(([group, list]) => (
        <fieldset key={group} className="extra-group"><legend>{group}</legend>
          {list.map(e => {
            const on = value[group]?.id === e.id, empty = !!wrong && !(value[group]?.note || '').trim();
            return (
              <div key={e.id} className="extra" data-on={on ? '' : undefined}>
                {/* One choice: a tick box. Several: pick one, and pick it again to take it off. */}
                <label><input type="checkbox" checked={on} onChange={() => set(group, on ? null : { id: e.id, note: e.needs === 'none' ? undefined : '' })} /><span className="extra-text"><b>{e.name}</b><span>{e.detail}</span></span><span className="extra-price num">{e.price ? '+ ' + money(e.price) : 'Free'}</span></label>
                {on && e.needs === 'text' && <div className="field extra-note" data-bad={empty ? '' : undefined}><label htmlFor={'note' + e.id}>Your words</label><input id={'note' + e.id} value={value[group].note || ''} maxLength="80" onChange={x => set(group, { id: e.id, note: x.target.value })} placeholder="Up to 80 letters" autoComplete="off" aria-invalid={empty || undefined} aria-describedby={empty ? 'wrong' + e.id : undefined} />{empty && <p id={'wrong' + e.id} className="field-error" role="alert">{wrong}</p>}</div>}
                {on && e.needs !== 'text' && e.needs !== 'none' && renderNote?.(e, value[group].note, note => set(group, { id: e.id, note }))}
              </div>
            );
          })}
        </fieldset>
      ))}
    </div>
  );
}
