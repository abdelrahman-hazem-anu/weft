// Panels that slide in (bag, menus, admin editors). The browser's own <dialog> handles focus, Esc and the layer on top.
import { useEffect, useRef, useState } from 'react';

let openCount = 0;
const lock = on => { openCount = Math.max(0, openCount + (on ? 1 : -1)); document.documentElement.classList.toggle('locked', openCount > 0); };
export function Sheet({ open, onClose, label, className = '', children, ...rest }) {
  const ref = useRef(null), counted = useRef(false), [shown, setShown] = useState(open);
  const count = on => { if (counted.current !== on) { counted.current = on; lock(on); } };
  useEffect(() => { if (open) setShown(true); }, [open]);
  useEffect(() => {
    const d = ref.current; if (!d || !shown) return;
    if (open) {
      delete d.dataset.closing;
      if (!d.open) { d.showModal(); count(true); }
      return;
    }
    if (!d.open) { setShown(false); return; }
    let live = true; d.dataset.closing = '';
    const end = () => { if (!live) return; live = false; d.close(); delete d.dataset.closing; count(false); setShown(false); };
    // Wait for whatever closing animation the shop's own style sheet gives it.
    const moves = d.getAnimations({ subtree: true }).filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime));
    Promise.race([Promise.allSettled(moves.map(a => a.finished)), new Promise(r => setTimeout(r, 900))]).then(end);
    return () => { if (live) { live = false; } };
  }, [open, shown]);
  // A link inside an open panel takes the whole page away, panel and all. The next page must not stay locked.
  useEffect(() => () => count(false), []); // eslint-disable-line
  if (!shown) return null;
  return (
    <dialog ref={ref} aria-label={label} className={'sheet ' + className} {...rest}
      onCancel={e => { e.preventDefault(); onClose(); }}
      onPointerDown={e => { if (e.target === e.currentTarget) e.currentTarget.dataset.outside = ''; }}
      onClick={e => { const d = e.currentTarget, out = d.dataset.outside !== undefined; delete d.dataset.outside; if (out && e.target === d) onClose(); }}>
      {children}
    </dialog>
  );
}
