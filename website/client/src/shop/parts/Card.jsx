import { useState } from 'react';
import { Price, SaveButton } from '../../common/bits.jsx';
import { Link } from '../../core/router.jsx';
import { preload } from '../../core/store.jsx';
import { carried, carry } from '../carry.js';
import { largeOf } from '../find.js';

/** A photo hanging from the line, still and in full colour. Point at it and a row of red stitches runs around its edge. */
export default function Card({ product: p, big, index = 0, eager }) {
  const [at, setAt] = useState(0), colour = p.colours[at] || p.colours[0], image = colour?.image || p.image, large = largeOf(image), mine = carried.slug === p.slug && carried.from === 'card';
  const to = `/clothes/${p.slug}${at ? '?colour=' + encodeURIComponent(colour.name) : ''}`;
  return (
    <article className="card" data-big={big ? '' : undefined} style={{ '--i': index }}>
      <Link to={to} className="card-link" onClick={e => carry(p.slug, e.currentTarget.querySelector('.card-pic'))} onPointerEnter={() => preload('/products/' + p.slug)}>
        <span className="card-pic" style={mine ? { viewTransitionName: 'piece' } : undefined} data-carries={mine ? '' : undefined}>
          <img src={image} srcSet={large === image ? undefined : `${image} 640w, ${large} 1200w`} sizes={big ? '(max-width: 700px) 96vw, (max-width: 1100px) 64vw, 48vw' : '(max-width: 700px) 48vw, (max-width: 1100px) 32vw, 24vw'} alt={p.imageAlt} width="640" height="800" loading={eager ? 'eager' : 'lazy'} />
          <i className="sewn" />
        </span>
        <span className="card-text"><span className="card-name">{p.name}</span><span className="card-cloth">{p.isNew && <b>New</b>}{p.model?.cloth || p.maker}</span></span>
        {p.stock > 0 ? <Price price={p.price} was={p.was} /> : <span className="price quiet">Sold out</span>}
      </Link>
      <SaveButton product={p} />
      {p.colours.length > 1 && <div className="card-colours" role="group" aria-label={`Colours of ${p.name}`}>{p.colours.map((c, i) => <button key={c.name} type="button" aria-pressed={i === at} aria-label={c.name} title={c.name} onClick={() => setAt(i)}><i style={{ background: c.hex }} /></button>)}</div>}
    </article>
  );
}
