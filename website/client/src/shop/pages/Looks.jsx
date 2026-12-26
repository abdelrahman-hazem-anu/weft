import { Trouble, Waiting } from '../../common/bits.jsx';
import { useRoute, useTitle } from '../../core/router.jsx';
import { useLoad } from '../../core/store.jsx';
import Card from '../parts/Card.jsx';
import LookBook, { BOTTOMS, TOPS } from '../parts/LookBook.jsx';

export default function Looks() {
  const { query } = useRoute(), { data, error, reload } = useLoad('/products'), book = [...TOPS, ...BOTTOMS].map(s => data?.items.find(p => p.slug === s)).filter(Boolean);
  useTitle('Put a look together, WEFT', 'Slide a top over a pair of trousers until it looks like you, and add both to your bag.');
  return (
    <main id="main" className="page looks">
      {error ? <Trouble error={error} retry={reload} /> : !data ? <Waiting label="Loading the looks" /> : <LookBook items={data.items} as="h1" first={[query.get('top'), query.get('bottom')]} />}
      {!!book.length && <section className="looks-all"><h2>Everything in the book</h2><div className="cards">{book.map((p, i) => <Card key={p.id} product={p} index={i} />)}</div></section>}
    </main>
  );
}
