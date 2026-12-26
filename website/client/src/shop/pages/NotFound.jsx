import { Link, useTitle } from '../../core/router.jsx';

/** 404, sewn in one go. The thread has come loose at the end and runs off the page. */
export default function NotFound({ what }) {
  useTitle('Not here, WEFT');
  return (
    <main id="main" className="page lost">
      <svg className="lost-thread" viewBox="0 0 1200 420" aria-hidden="true"><path pathLength="1" d="M-40 330C40 330 60 300 120 260L290 60C300 48 306 52 306 66V350C306 372 300 376 292 362 282 344 270 268 230 262H110C96 262 96 250 110 250H350C400 250 420 240 440 210 470 90 520 50 590 50 690 50 740 120 740 205S690 360 590 360 440 300 440 205C440 180 450 150 470 120 520 40 700 20 760 120 790 170 780 262 820 262H1060C1076 262 1076 250 1060 250H850C836 250 836 240 846 228L1000 60C1010 48 1016 52 1016 66V330C1016 390 1050 400 1090 370S1150 300 1120 290 1060 340 1110 380 1230 400 1260 392" /></svg>
      <h1>This page has come unravelled</h1><p className="lead">{what || 'There is no page at this address.'} The clothes are all still on the rail.</p>
      <div className="row"><Link className="btn btn-main" to="/clothes">See the clothes</Link><Link className="link" to="/">Back to the front</Link></div>
    </main>
  );
}
