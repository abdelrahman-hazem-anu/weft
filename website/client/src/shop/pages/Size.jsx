import { useState } from 'react';
import { useTitle } from '../../core/router.jsx';
import { useLoad } from '../../core/store.jsx';
import Tape from '../parts/Tape.jsx';
import { range, SIZES } from '../sizes.js';

export default function Size() {
  const { data } = useLoad('/products'), [who, setWho] = useState('women');
  useTitle('Size finder, WEFT', 'Put a measuring tape round your chest or waist and find your size.');
  return (
    <main id="main" className="page size-page">
      <header className="size-head"><h1>Which size are you?</h1><p className="lead">Pull the tape to your own number. A soft tape at home works, and so does a piece of string next to a ruler.</p></header>
      <Tape items={data?.items} />
      <div className="size-how">
        <div><h2>Where the tape goes</h2><ul><li><b>Chest.</b> Round the widest part, under your arms, flat across the back. Breathe out.</li><li><b>Waist.</b> Where you would tie a belt. Two fingers should still fit under the tape.</li><li><b>Between two sizes?</b> Take the larger one for coats and knitwear, and the smaller one for tees.</li></ul></div>
        <div><div className="either" role="group" aria-label="Table for">{[['women', 'Women'], ['men', 'Men']].map(([id, text]) => <button key={id} type="button" aria-pressed={who === id} onClick={() => setWho(id)}>{text}</button>)}</div>
          <table><caption className="sr">Sizes for {who}, in centimetres</caption><thead><tr><th scope="col">Size</th><th scope="col">Chest, cm</th><th scope="col">Waist, cm</th></tr></thead><tbody>{SIZES.map((s, i) => <tr key={s}><th scope="row">{s}</th><td className="num">{range(who, 'chest', i)}</td><td className="num">{range(who, 'waist', i)}</td></tr>)}</tbody></table></div>
      </div>
    </main>
  );
}
