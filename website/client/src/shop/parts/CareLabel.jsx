// The washing label. Each code in the database becomes its symbol, with the words next to it.
const TUB = 'M4 11l5 22h30l5-22M4 11q5 6 10 0t10 0 10 0 10 0', IRON = 'M4 32h40l-4-19H20C11 13 5 22 4 32zM18 13V7h16', RING = 'M39 21a15 15 0 1 1-30 0 15 15 0 0 1 30 0', BOX = 'M7 4h34v33H7z', NO = 'M5 5l38 32M43 5L5 37';
const dots = n => Array.from({ length: n }, (_, i) => `M${26 + (i - (n - 1) / 2) * 8} 24h.01`).join('');
const CARE = {
  w30: [TUB, 'Wash at 30 degrees', '30'], w40: [TUB, 'Wash at 40 degrees', '40'], hand: [TUB + 'M17 24c3-4 6-5 9-5l7-5M17 24l3 5h8l6-8', 'Wash by hand'], nowash: [TUB + NO, 'Do not wash'],
  nobleach: ['M24 4l20 33H4z' + NO, 'No bleach'],
  tumble: [BOX + 'M37 20.5a13 13 0 1 1-26 0 13 13 0 0 1 26 0M24 20.5h.01', 'Tumble dry, low'], notumble: [BOX + 'M37 20.5a13 13 0 1 1-26 0 13 13 0 0 1 26 0' + NO, 'Keep out of the dryer'], flat: [BOX + 'M14 20.5h20', 'Dry it flat'],
  iron1: [IRON + dots(1), 'Cool iron'], iron2: [IRON + dots(2), 'Warm iron'], iron3: [IRON + dots(3), 'Hot iron'], noiron: [IRON + NO, 'Do not iron'],
  dry: [RING, 'Dry cleaning is fine', 'P'], nodry: [RING + NO, 'No dry cleaning'],
};
export default function CareLabel({ codes = [], cloth, children }) {
  const list = codes.filter(c => CARE[c]);
  if (!list.length && !cloth) return null;
  return (
    <div className="care">
      <p className="care-top"><b>WEFT</b><span>{cloth}</span></p>
      <ul>{list.map(c => { const [d, words, inside] = CARE[c]; return <li key={c}><svg viewBox="0 0 48 41" width="48" height="41" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={d} />{inside && <text x="24" y={inside === 'P' ? 27 : 29} textAnchor="middle">{inside}</text>}</svg><span>{words}</span></li>; })}</ul>
      {children}
    </div>
  );
}
