// A measuring tape round a person in a photo. Pull the slider to your own number and the size answers.
import { useMemo, useState } from 'react';
import { Icon, icons } from '../../common/bits.jsx';
import { plural } from '../../core/format.js';
import { srcOf } from '../../core/pictures.js';
import { Link } from '../../core/router.jsx';
import { range, sizeFor, SIZES, spread } from '../sizes.js';

// Where the tape goes, in pixels of the photo: the part of it to show, then the middle, height and half width of the body.
const PEOPLE = {
  women: { photo: srcOf('/pieces/knit-dress-large.webp'), alt: 'A woman in a long black knitted dress', view: [372, 262, 490, 560], chest: [617, 458, 128], waist: [615, 622, 104] },
  men: { photo: srcOf('/pieces/henley-large.webp'), alt: 'A man in a dark henley with his arms at his sides', view: [70, 262, 1058, 1238], chest: [636, 716, 312], waist: [651, 1262, 300] },
};
const KEY = 'weft.body', START = { who: 'women', part: 'chest', women: { chest: 90, waist: 72 }, men: { chest: 98, waist: 84 } };
const kept = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v?.women?.chest && v?.men?.waist ? { ...START, ...v } : START; } catch { return START; } };

function Band({ at: [cx, cy, rx], cm, part }) {
  // The tape starts in front, goes round the back and meets itself again: right of the middle it counts from 0, left of it up to your number.
  const h = 26 + rx * .115, ry = rx * .15, spot = deg => { const r = deg / 57.296; return [cx + rx * Math.sin(r), cy + ry * Math.cos(r), Math.cos(r)]; };
  const marks = []; for (let v = 0; v <= cm / 4; v++) if (v > 1) marks.push([v, v / cm * 360]); for (let v = Math.ceil(cm * .75); v < cm - 1; v++) marks.push([v, (v - cm) / cm * 360]);
  const edge = lower => `A${rx} ${ry} 0 0 ${lower ? 1 : 0} ${cx + (lower ? -rx : rx)} ${cy + (lower ? h : 0)}`, tail = h * 2.9;
  return (
    <g className="tape" style={{ '--u': h / 10 + 'px' }}>
      <path className="tape-shade" d={`M${cx - rx} ${cy + h * .4}A${rx} ${ry} 0 0 0 ${cx + rx} ${cy + h * .4}V${cy + h * 1.22}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy + h * 1.22}Z`} />
      <path className="tape-band" d={`M${cx - rx} ${cy}${edge(false)}V${cy + h}${edge(true)}Z`} /><path fill="url(#tape-round)" d={`M${cx - rx} ${cy}${edge(false)}V${cy + h}${edge(true)}Z`} />
      {marks.map(([v, deg]) => { const [x, y, near] = spot(deg), five = v % 5 === 0; return near > .1 && <g key={v} transform={`translate(${x} ${y}) scale(${near} 1)`}><path className="tape-tick" d={`M0 0V${h * (five ? .34 : .2)}`} strokeWidth={h * (five ? .05 : .034)} />{five && near > .3 && <text y={h * .84} fontSize={h * .54}>{v}</text>}</g>; })}
      <g transform={`translate(${cx} ${cy + ry})`}>
        <path className="tape-band" d={`M${-h * .5} ${h * .1}h${h}v${tail}h${-h}z`} /><path d={`M${-h * .5} ${h}h${h}v${h * .5}h${-h}z`} fill="url(#tape-fold)" />
        {Array.from({ length: 6 }, (_, i) => <path key={i} className="tape-tick" d={`M${-h * .5} ${h * (1.32 + i * .27)}h${h * (i % 5 === 2 ? .5 : .24)}`} strokeWidth={h * .036} />)}
        <path className="tape-tip" d={`M${-h * .53} ${tail - h * .1}h${h * 1.06}v${h * .42}h${-h * 1.06}z`} />
        <path className="tape-end" d={`M${-h * 1.25} ${-h * .13}h${h * 2.5}v${h * 1.26}h${-h * 2.5}z`} /><text className="tape-now" y={h * .82} fontSize={h * .94}>{cm}</text>
      </g>
      <title>{`${part} ${cm} centimetres`}</title>
    </g>
  );
}

const Pick = ({ now, name, onChange, options }) => <div className="either" role="group" aria-label={name}>{options.map(([id, text]) => <button key={id} type="button" aria-pressed={now === id} onClick={() => onChange(id)}>{text}</button>)}</div>;

export default function Tape({ items, part: fixed, who: start, onPick }) {
  const [v, setV] = useState(() => { const k = kept(); return { ...k, part: fixed || k.part, who: start === 'men' || start === 'women' ? start : k.who }; });
  const { who, part } = v, cm = v[who][part], [min, max] = spread(who, part), size = sizeFor(who, part, cm), person = PEOPLE[who], [x, y, w, h] = person.view;
  const save = next => { setV(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private window */ } };
  const set = n => save({ ...v, [who]: { ...v[who], [part]: Math.min(max, Math.max(min, n)) } });
  const count = useMemo(() => items?.filter(p => (p.audience === who || p.audience === 'unisex') && p.sizes.some(s => s.size === size && s.stock > 0)).length, [items, who, size]);
  return (
    <div className="measure">
      <svg className="measure-pic" viewBox={person.view.join(' ')} role="img" aria-label={`${person.alt}, with a tape round the ${part} at ${cm} centimetres`}>
        <defs><linearGradient id="tape-round"><stop offset="0" stopColor="#4a0008" stopOpacity=".72" /><stop offset=".16" stopColor="#6b000c" stopOpacity=".2" /><stop offset=".4" stopColor="#fff" stopOpacity=".12" /><stop offset=".84" stopColor="#6b000c" stopOpacity=".2" /><stop offset="1" stopColor="#4a0008" stopOpacity=".72" /></linearGradient><linearGradient id="tape-fold" x2="0" y2="1"><stop stopColor="#4a0008" stopOpacity=".5" /><stop offset="1" stopColor="#4a0008" stopOpacity="0" /></linearGradient></defs>
        <image key={who} href={person.photo} width="1200" height="1500" /><Band key={who + part} at={person[part]} cm={cm} part={part} />
        <rect x={x} y={y} width={w} height={h} fill="none" />
      </svg>
      <div className="measure-ask">
        <div className="row"><Pick name="Whose sizes" now={who} onChange={id => save({ ...v, who: id })} options={[['women', 'Women'], ['men', 'Men']]} />{!fixed && <Pick name="Where to measure" now={part} onChange={id => save({ ...v, part: id })} options={[['chest', 'Chest'], ['waist', 'Waist']]} />}</div>
        <div className="measure-cm">
          <label htmlFor="tape-cm">Your {part}, in centimetres</label>
          <div className="row"><button type="button" className="round" disabled={cm <= min} onClick={() => set(cm - 1)} aria-label="One centimetre less"><Icon d={icons.less} /></button><input id="tape-cm" type="range" min={min} max={max} value={cm} onChange={e => set(Number(e.target.value))} aria-valuetext={`${cm} centimetres, size ${size}`} style={{ '--at': (cm - min) / (max - min) }} /><button type="button" className="round" disabled={cm >= max} onClick={() => set(cm + 1)} aria-label="One centimetre more"><Icon d={icons.more} /></button></div>
        </div>
        <div className="measure-answer" aria-live="polite"><b className="measure-size" key={size}>{size}</b><p><b>Take size {size}.</b><br />It fits a {part} of {range(who, part, SIZES.indexOf(size))} cm.</p></div>
        {onPick ? <button type="button" className="btn btn-main" onClick={() => onPick(size)}>Use size {size}</button>
          : <Link className="btn btn-main" to={`/clothes?size=${size}&who=${who}`}>{count === undefined ? `See clothes in ${size}` : `See ${plural(count, 'piece')} in ${size}`}</Link>}
      </div>
    </div>
  );
}
