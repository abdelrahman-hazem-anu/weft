import { useMemo } from 'react';
import { Trouble } from '../../common/bits.jsx';
import { Link, useTitle } from '../../core/router.jsx';
import { useLoad, useStore } from '../../core/store.jsx';
import Card from '../parts/Card.jsx';
import Fan from '../parts/Fan.jsx';
import Front from '../parts/Front.jsx';
import LookBook from '../parts/LookBook.jsx';
import PrintRail from '../parts/PrintRail.jsx';
import Thread from '../parts/Thread.jsx';

/** The same pieces, in an order where neighbours come from different corners of the shop. */
const mixed = list => { const left = [...list], out = []; while (left.length) { const [a, b] = out.slice(-2).map(p => p.category); let i = left.findIndex(p => p.category !== a && p.category !== b); if (i < 0) i = left.findIndex(p => p.category !== (b || a)); out.push(...left.splice(Math.max(i, 0), 1)); } return out; };

export default function Home() {
  const { store } = useStore(), { data, error, reload } = useLoad('/products'), items = data?.items;
  useTitle('WEFT: clothes that hang together', 'Coats, tailoring, knitwear, sweats, tees and trousers. Pull the cloth, put a look together, and have it delivered across Egypt.');
  const fresh = useMemo(() => mixed([...(items || [])].filter(p => p.stock > 0).sort((a, b) => b.isNew - a.isNew || b.id - a.id)).slice(0, 9), [items]);
  const loved = useMemo(() => { const f = (items || []).filter(p => p.featured && p.stock > 0 && !fresh.slice(0, 4).includes(p)); return (f.length >= 5 ? f : (items || []).filter(p => p.stock > 0)).slice(0, 5); }, [items, fresh]);
  return (
    <main id="main" className="home">
      <Front />
      {error && <div className="page"><Trouble error={error} retry={reload} /></div>}
      <div className="home-rest">
        <Thread ready={!!items && !!store} />
        {!!fresh.length && <PrintRail key={fresh.map(p => p.id).join()} items={fresh} title="New on the line"><Link className="link" to="/clothes?sort=new">See everything new</Link></PrintRail>}
        {!!store?.categories.length && <section className="home-fan"><div className="home-fan-text" data-knot="-3.4,-20 -3.4,64 -3,114 20,152" data-knot-thin="-2.6,-20 -2.6,60 -2.4,112"><h2>Start with the cloth.</h2><p className="lead">Six swatches, six corners of the shop. Pick the one you want to touch.</p></div><Fan categories={store.categories} items={items} /></section>}
        {!!items && <section className="home-look" data-knot="84,3 97.4,13 97.7,60 98,94" data-knot-thin="82,1.2 97.6,6 97.7,60 97.7,94"><LookBook items={items} /></section>}
        {!!loved.length && <section className="home-loved" data-knot="70,4 24,4.4 2,14 2.2,60 5,100" data-knot-thin="74,1.4 30,1.8 2.3,5 2.3,60 2.4,97 9,100.5"><div className="head-row"><h2>What we would wear</h2><Link className="link" to="/clothes">See all {data.total}</Link></div><div className="cards">{loved.map((p, i) => <Card key={p.id} product={p} big={i === 0} index={i} />)}</div></section>}
      </div>
    </main>
  );
}
