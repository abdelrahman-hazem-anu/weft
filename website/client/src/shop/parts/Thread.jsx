// One red thread runs down the page, pulled by its needle as you scroll. It passes through every [data-knot] it finds:
// a list of "x,y" points, in percent of the element that carries them. On small screens [data-knot-thin] is used instead, when there is one.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ease, onFrame, useAwake, useCalm, useSeen } from '../../core/motion.js';

/** A smooth line through all points, cut into one piece per pair, so only the piece that grows has to be drawn again. */
const pieces = p => {
  // At every point the line heads the way from the point before it to the point after it.
  const way = i => { const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; }, n = v => v.toFixed(1);
  return p.slice(0, -1).map((b, i) => { const c = p[i + 1], u = way(i), v = way(i + 1), k = Math.hypot(c[0] - b[0], c[1] - b[1]) * .36; return `M${n(b[0])} ${n(b[1])}C${n(b[0] + u[0] * k)} ${n(b[1] + u[1] * k)} ${n(c[0] - v[0] * k)} ${n(c[1] - v[1] * k)} ${n(c[0])} ${n(c[1])}`; });
};

export default function Thread({ ready }) {
  const box = useRef(null), needle = useRef(null), run = useRef(null), [shape, setShape] = useState(null);
  const still = useCalm(), awake = useAwake(), [seenRef, seen] = useSeen({ margin: '60px 0px' });

  useEffect(() => {
    if (!ready) return; const room = box.current.parentElement; let last = '';
    const lay = () => {
      const r = room.getBoundingClientRect(), key = Math.round(r.width) + 'x' + Math.round(r.height); if (key === last) return; last = key;
      const points = [], thin = r.width <= 900;
      for (const el of room.querySelectorAll('[data-knot]')) { const b = el.getBoundingClientRect(); for (const pair of ((thin && el.dataset.knotThin) || el.dataset.knot).split(' ')) { const [x, y] = pair.split(',').map(Number); points.push([b.left - r.left + b.width * x / 100, b.top - r.top + b.height * y / 100]); } }
      if (points.length > 1) setShape({ w: r.width, h: r.height, lines: pieces(points) });
    };
    lay(); const ro = new ResizeObserver(lay); ro.observe(room); return () => ro.disconnect();
  }, [ready]);

  // Measure each piece, and note how far down the page the thread has come at every step of its length.
  useLayoutEffect(() => {
    if (!shape || still) { run.current = null; return; }
    let from = 0, low = 0; const steps = [[0, 0]];
    const parts = [...box.current.querySelectorAll('.thread-line')].map(el => {
      const len = el.getTotalLength(), part = { el, from, len, shown: -1 };
      for (let i = 1; i <= 24; i++) { low = Math.max(low, el.getPointAtLength(len * i / 24).y); steps.push([from + len * i / 24, low]); }
      el.style.strokeDasharray = `${len} ${len + 10}`; from += len; return part;
    });
    run.current = { parts, steps, total: from, at: Math.min(run.current?.at || 0, from) }; draw(run.current, needle.current);
  }, [shape, still]);

  useEffect(() => {
    if (!shape || still || !seen || !awake) return;
    return onFrame((_, dt) => {
      const s = run.current; if (!s) return; const y = innerHeight * .66 - box.current.getBoundingClientRect().top;
      let i = s.steps.findIndex(x => x[1] >= y); i = i < 0 ? s.steps.length - 1 : i; const goal = s.steps[i][0];
      if (Math.abs(goal - s.at) < .6) return; s.at = ease(s.at, goal, 4.5, dt); draw(s, needle.current);
    });
  }, [shape, still, seen, awake]);

  return (
    <svg className="thread" ref={el => { box.current = el; seenRef(el); }} width={shape?.w} height={shape?.h} aria-hidden="true">
      {shape?.lines.map((d, i) => <path key={i} className="thread-line" d={d} />)}
      {shape && !still && <g ref={needle}><path className="needle" d="M-5-2.7L36-1.5 54 0 36 1.5-5 2.7Q-9 0-5-2.7Z" /><path className="needle-eye" d="M-3 0H6" /></g>}
    </svg>
  );
}

function draw(s, needle) {
  for (const p of s.parts) { const shown = Math.min(p.len, Math.max(0, s.at - p.from)); if (shown !== p.shown) { p.shown = shown; p.el.style.strokeDashoffset = p.len - shown; } }
  const p = s.parts.findLast(x => s.at >= x.from) || s.parts[0], here = Math.min(p.len, s.at - p.from), a = p.el.getPointAtLength(Math.max(0, here - 3)), b = p.el.getPointAtLength(here);
  needle?.setAttribute('transform', `translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${(here > .5 ? Math.atan2(b.y - a.y, b.x - a.x) * 57.296 : 90).toFixed(1)})`);
}
