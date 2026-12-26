import { useTitle } from '../../core/router.jsx';

const Out = ({ to, children }) => <a className="link" href={to} target="_blank" rel="noopener noreferrer">{children}</a>;
// Every photo in the shop, by the name it has in the shop, and who took it.
const CREDITS = [
  ['Ahmed Sharif', 'Grey blazer'], ['Alex Larrondo', 'Cable roll neck'], ['Ali Choubin', 'Denim gilet, and the front page'], ['Alireza Dolati', 'Slate pleats'], ['Ato Aikins', 'Red cable jumper'], ['Brian Lawson', 'Matt puffer'], ['Devin Santiago', 'Fine black crew'],
  ['engin akyurt', 'Red tee, big tee, stripe tee, cargo trousers, joggers, palm trousers, button skirt'], ['Erik Mclean', 'Rib crew'], ['Ernest Flowers', 'Quarter zip'], ['Gabriel Martin', 'Cropped dinner jacket'], ['Idowu Emmanuel', 'Track top'], ['Jacob Kahler', 'Band sweatshirt'],
  ['Jeremy McGilvrey', 'White shirt'], ['ola szkolda', 'Column dress'], ['Olha Ivanova', 'Long blazer'], ['otabek xatipov', 'Car coat, check trousers'], ['Pesce Huang', 'Straight jeans'], ['Praise Judah', 'Double-breasted jacket'], ['Prateek Saxena', 'Henley'], ['Rashmi Kalburgie', 'Red trench'],
  ['Redicul Pict', 'Heavy hoodie'], ['Temuujin Purevjav', 'Gloss puffer'], ['Zaven Baghdasaryan', 'Wide trousers'],
];
export default function About() {
  useTitle('About and credits, WEFT', 'Who made this shop, and where its photos, letters and tools come from.');
  return (
    <main id="main" className="page about">
      <h1>A clothes shop made of one thread</h1>
      <div className="about-text">
        <p className="lead">WEFT is a university database project. The shop works from the first click to the last order, but nothing is sold, no bank is called and no parcel is sent.</p>
        <h2>The clothes</h2>
        <p>The names, cloths, prices, sizes and stock are made up. The people in the photos and the photographers have nothing to do with this shop.</p>
        <h2>The photos</h2>
        <p>They come from <Out to="https://unsplash.com/license">Unsplash</Out>, where these photographers let anybody use them. We cropped them and took a few printed words off the clothes. Three were taken in black and white (the double-breasted jacket, the rib crew and the heavy hoodie), so we coloured those ourselves.</p>
        <dl className="credits">{CREDITS.map(([who, what]) => <div key={who}><dt>{who}</dt><dd>{what}</dd></div>)}</dl>
        <h2>The letters</h2>
        <p><Out to="https://fonts.google.com/specimen/Archivo">Archivo</Out> by Omnibus-Type and <Out to="https://fonts.google.com/specimen/Sofia+Sans+Condensed">Sofia Sans Condensed</Out> by Lettersoup, both under the SIL Open Font Licence.</p>
        <h2>The tools</h2>
        <p>The red cloth on the front page is our own: a net of about 1,700 points, each tied to its neighbours, drawn with WebGL. Around it are React and Vite for the pages, Express for the server, and one SQLite database for everything the shop knows.</p>
      </div>
    </main>
  );
}
