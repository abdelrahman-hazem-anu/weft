// The front page: a red cloth clipped to the shop's own rail. Pull it, or scroll and the clips let go one by one.
import { useEffect, useRef, useState } from 'react';
import { clamp, onFrame, useAwake, useCalm, useSeen } from '../../core/motion.js';
import { srcOf } from '../../core/pictures.js';
import { Link } from '../../core/router.jsx';
import { Cloth } from '../fx/cloth.js';
import { loom } from '../fx/loom.js';

const LETTERS = ['W', 'E', 'F', 'T'], TALL = '(max-width: 760px), (max-aspect-ratio: 19/20)';   // the same line as in front.css
export default function Front() {
  const box = useRef(null), stage = useRef(null), view = useRef(null), scene = useRef(null);
  const [live, setLive] = useState(false), [pulled, setPulled] = useState(false), [seenRef, seen] = useSeen(), awake = useAwake(), still = useCalm();

  useEffect(() => {
    if (still) return;
    const room = stage.current, narrow = matchMedia(TALL).matches, cloth = new Cloth({ cols: narrow ? 30 : 46, rows: narrow ? 30 : 38, loops: 7 }), weave = loom(view.current, cloth); if (!weave) return;
    const count = narrow ? 5 : 7, s = scene.current = { cloth, weave, last: scrollY, tips: [] };
    s.fit = drawn => {
      const W = room.clientWidth, H = room.clientHeight, thin = matchMedia(TALL).matches, rail = (document.querySelector('.notice') ? 32 : 0) + 13, free = room.querySelector('.front-text').offsetTop;
      weave.size(W, H, thin ? 1.75 : 1.5); cloth.floor = H;
      cloth.hang({ x: W * (thin ? .09 : .468), y: rail, w: W * (thin ? .82 : .365), h: thin ? (free - rail) * .9 : H * .82, clips: count, gather: thin ? 1.16 : 1.2, drawn });
      s.tips = [...room.querySelectorAll('.front-clip')]; s.tips.forEach((tip, i) => { const c = cloth.clips[i]; tip.hidden = !c; if (c) tip.style.left = c.x + 'px'; });
      room.style.setProperty('--rail', rail + 'px');
    };
    s.fit(true);
    let wide = room.clientWidth, tall = room.clientHeight;
    const ro = new ResizeObserver(() => { if (room.clientWidth === wide && Math.abs(room.clientHeight - tall) < 2) return; wide = room.clientWidth; tall = room.clientHeight; s.fit(false); cloth.settle(60); }); ro.observe(room);
    const lost = e => { e.preventDefault(); setLive(false); scene.current = null; }; view.current.addEventListener('webglcontextlost', lost);
    setLive(true);
    return () => { ro.disconnect(); scene.current = null; weave.stop(); };
  }, [still]);

  useEffect(() => {
    if (!live || !seen || !awake) return;
    return onFrame((t, dt) => {
      const s = scene.current; if (!s) return; const { cloth, weave, tips } = s, r = box.current.getBoundingClientRect();
      const gone = clamp(-r.top / Math.max(1, r.height - innerHeight)), n = cloth.clips.length;
      // From the right to the left: the last clip on the left holds the longest.
      for (let k = 0; k < n; k++) { const at = .08 + (n - 1 - k) / (n - 1) * .58, on = gone < at - (cloth.clips[k].on ? 0 : .03); if (on !== cloth.clips[k].on) { cloth.clip(k, on); if (tips[k]) tips[k].dataset.open = on ? 'no' : 'yes'; } }
      stage.current.toggleAttribute('data-moved', gone > .03);
      // While the curtain is being drawn, the clips you see travel with it.
      if (!s.drawn) { let busy = false; cloth.clips.forEach((c, i) => { if (tips[i]) tips[i].style.translate = c.now - c.x + 'px 0'; busy ||= !!c.from; }); s.drawn = !busy; }
      const slid = scrollY - s.last; s.last = scrollY; if (slid) cloth.gust += clamp(slid / 900, -.05, .05);
      if (cloth.run(dt, t, 1)) weave.draw();
      else if (cloth.gone && !s.wiped) { weave.draw(); s.wiped = true; }
      if (!cloth.gone) s.wiped = false;
    });
  }, [live, seen, awake]);

  // The pointer brushes past the cloth; pressing takes hold of it.
  const spot = e => { const r = stage.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const on = live ? {
    onPointerMove: e => { const c = scene.current?.cloth; if (!c) return; const [x, y] = spot(e); if (c.grab) c.move(x, y); else if (e.pointerType === 'mouse') c.push(x, y, e.movementX, e.movementY); },
    onPointerDown: e => { const c = scene.current?.cloth; if (!c || e.button || e.target.closest('a, button')) return; const [x, y] = spot(e); if (c.take(x, y)) { stage.current.setPointerCapture(e.pointerId); stage.current.dataset.held = ''; setPulled(true); } },
    onPointerUp: () => { scene.current?.cloth.drop(); delete stage.current.dataset.held; }, onPointerCancel: () => { scene.current?.cloth.drop(); delete stage.current.dataset.held; },
  } : {};
  return (
    <section className="front" ref={el => { box.current = el; seenRef(el); }} data-live={live ? '' : undefined}>
      <div className="front-stage" ref={stage} {...on}>
        <p className="front-word" aria-hidden="true">{LETTERS.map((l, i) => <span key={l} style={{ '--i': i }}><b>{l}</b></span>)}</p>
        <img className="front-still" src={srcOf('/hero/cloth.webp')} alt="" width="1000" height="1300" fetchpriority="low" />
        <canvas ref={view} aria-hidden="true" />
        {Array.from({ length: 7 }, (_, i) => <i key={i} className="front-clip" aria-hidden="true" />)}
        <img className="front-model" src={srcOf('/hero/model.webp')} width="727" height="1240" alt="A man in sunglasses with his hands in his pockets, wearing the black denim gilet" fetchpriority="high" draggable="false" />
        <div className="front-text">
          <h1>Clothes that hang together.</h1>
          <div className="row"><Link className="btn btn-main" to="/clothes">See the clothes</Link><Link className="link" to="/looks">Put a look together</Link></div>
        </div>
        {live && <p className="front-hint" data-off={pulled ? '' : undefined}>Go on, pull the cloth</p>}
      </div>
    </section>
  );
}
