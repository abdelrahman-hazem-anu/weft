// New pieces, each hung from the line with two clips. The photos stay still and in their own colours; only the row moves, when you move it.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon, Price } from '../../common/bits.jsx';
import { useCalm } from '../../core/motion.js';
import { Link } from '../../core/router.jsx';
import { preload } from '../../core/store.jsx';
import { carried, carry } from '../carry.js';

const kept = { key: '', left: 0 };                                 // where the row was, for when you come back to it
export default function PrintRail({ items, title, children }) {
  const list = useRef(null), [ends, setEnds] = useState([true, false]), still = useCalm(), key = items.map(p => p.id).join();
  const edges = useCallback(() => { const l = list.current; if (l) setEnds(old => { const next = [l.scrollLeft < 8, l.scrollLeft > l.scrollWidth - l.clientWidth - 8]; return old[0] === next[0] && old[1] === next[1] ? old : next; }); }, []);
  useLayoutEffect(() => { if (kept.key === key) list.current.scrollLeft = kept.left; }, [key]);
  useEffect(edges, [key, edges]);
  const go = way => list.current.scrollBy({ left: way * list.current.clientWidth * .7, behavior: still ? 'auto' : 'smooth' });
  return (
    <section className="home-new" data-knot="2,0 1.7,52 2.3,92">
      <div className="head-row"><h2>{title}</h2><div className="row">{children}<div className="prints-go"><button type="button" onClick={() => go(-1)} disabled={ends[0]} aria-label="Move the row back"><Icon d="M16 10H4M9 5l-5 5 5 5" /></button><button type="button" onClick={() => go(1)} disabled={ends[1]} aria-label="Move the row on"><Icon d="M4 10h12M11 5l5 5-5 5" /></button></div></div></div>
      <div className="prints">
        <ul className="prints-list" ref={list} onScroll={e => { edges(); kept.key = key; kept.left = e.currentTarget.scrollLeft; }}>
          {items.map(p => {
            const mine = carried.slug === p.slug && carried.from === 'rail';
            return (
              <li key={p.id}><Link className="print" to={'/clothes/' + p.slug} onPointerEnter={() => preload('/products/' + p.slug)} onClick={e => carry(p.slug, e.currentTarget.querySelector('.print-pic'), 'rail')}>
                <span className="print-pic" style={mine ? { viewTransitionName: 'piece' } : undefined} data-carries={mine ? '' : undefined}><img src={p.image} alt={p.imageAlt} width="640" height="800" loading="lazy" draggable="false" /><i className="sewn" /></span>
                <span className="print-text"><b>{p.name}</b><span>{p.model?.cloth || p.categoryName}</span></span><Price price={p.price} was={p.was} />
              </Link></li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
