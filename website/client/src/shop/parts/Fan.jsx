// Six swatches on one ring, like the fan of samples in a cloth shop. It opens as it comes into view.
import { useSeen } from '../../core/motion.js';
import { plural } from '../../core/format.js';
import { srcOf } from '../../core/pictures.js';
import { Link } from '../../core/router.jsx';

export default function Fan({ categories, items }) {
  const [ref, seen] = useSeen({ once: true, margin: '0px 0px -22% 0px' }), n = categories.length;
  return (
    <div className="fan" ref={ref} data-open={seen ? '' : undefined} data-knot="50,95.5" style={{ '--n': n }}>
      {categories.map((c, i) => {
        const count = items?.filter(p => p.category === c.slug).length, [first, second] = c.name.split(' and ');
        return <Link key={c.slug} className="swatch" to={'/clothes?category=' + c.slug} style={{ '--i': i }}><span className="swatch-cloth"><img src={srcOf(`/swatches/${c.slug}.webp`)} alt="" width="560" height="560" loading="lazy" draggable="false" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} /></span><span className="swatch-name"><b>{first}{second && <span className="swatch-and"> and {second}</span>}</b>{count > 0 && <span>{plural(count, 'piece')}</span>}</span></Link>;
      })}
      <i className="fan-ring" aria-hidden="true" />
    </div>
  );
}
