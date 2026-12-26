// The photo of a piece, hanging flat from three clips. It never moves: another photo fades in over the last one.
import { useLayoutEffect, useRef, useState } from 'react';
import { Icon, icons } from '../../common/bits.jsx';
import { Sheet } from '../../core/dialog.jsx';
import { largeOf } from '../find.js';

const loaded = e => { e.currentTarget.dataset.on = ''; };
export default function Print({ photos, name }) {
  const [{ file, was }, setShown] = useState({ file: photos[0].file, was: null }), [near, setNear] = useState(false), press = useRef(0), spot = useRef([.5, .42]), files = photos.map(p => p.file).join();
  const show = next => setShown(old => old.file === next ? old : { file: next, was: old.file });
  useLayoutEffect(() => { show(photos[0].file); }, [files]); // eslint-disable-line       (a new colour brings its own photos)
  const at = Math.max(0, photos.findIndex(p => p.file === file)), pic = photos[at], large = largeOf(pic.file), many = photos.length > 1;
  // The close-up opens on the spot that was pressed.
  const look = (x, y) => { spot.current = [x, y]; setNear(true); };
  const aim = e => { const el = e.currentTarget.parentElement; el.scrollLeft = el.scrollWidth * spot.current[0] - el.clientWidth / 2; el.scrollTop = el.scrollHeight * spot.current[1] - el.clientHeight / 2; };
  // On a phone a swipe brings the next photo, and a tap opens it.
  const swiped = e => { const way = e.clientX - press.current; if (many && e.pointerType !== 'mouse' && Math.abs(way) > 44) show(photos[(at + (way < 0 ? 1 : photos.length - 1)) % photos.length].file); };
  return (
    <div className="print-side">
      <div className="hung">
        <span className="hung-pic" data-carries="" style={{ viewTransitionName: 'piece' }} onPointerDown={e => { press.current = e.clientX; }} onPointerUp={swiped} onClick={e => { if (Math.abs(e.clientX - press.current) > 8) return; const r = e.currentTarget.getBoundingClientRect(); look((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }}>
          {was && was !== pic.file && <img key={'was ' + was} src={was} alt="" draggable="false" />}
          <img key={pic.file} src={pic.file} alt={pic.alt} width="640" height="800" data-fade={was ? '' : undefined} onLoad={loaded} fetchpriority="high" draggable="false" />
          {large !== pic.file && <img key={large} src={large} alt="" width="1200" height="1500" data-fade="" onLoad={loaded} draggable="false" />}
        </span>
        <i /><i /><i />
        <button type="button" className="hung-near" onClick={() => look(.5, .42)}><Icon d={icons.more} size={18} /> Look closer</button>
      </div>
      {many && <div className="hung-more" role="group" aria-label="Photos">{photos.map((p, i) => <button key={p.file} type="button" aria-pressed={i === at} aria-label={`Photo ${i + 1}: ${p.alt}`} onClick={() => show(p.file)}><img src={p.file} alt="" width="96" height="120" loading="lazy" draggable="false" /></button>)}</div>}
      <Sheet open={near} onClose={() => setNear(false)} label={`${name}, close up`} className="near"><div className="near-in" tabIndex="0" role="group" aria-label="Scroll to move around the photo"><img src={large} alt={pic.alt} width="1200" height="1500" onLoad={aim} /></div><button type="button" className="btn near-close" onClick={() => setNear(false)}>Close</button></Sheet>
    </div>
  );
}
