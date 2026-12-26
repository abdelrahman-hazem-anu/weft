import { CITIES } from '../../shared/rules.js'
import { allow } from '../lib/permissions.js'
import { found, integer, now, string } from '../lib/http.js'
import { settings } from '../lib/settings.js'
import { bySize, card, extras, images, search, variants } from '../lib/catalogue.js'

const sorts = new Map([
  ['featured', (a, b) => b.featured - a.featured || b.popularity - a.popularity],
  ['new', (a, b) => b.created_at.localeCompare(a.created_at)],
  ['price-asc', (a, b) => a.price - b.price],
  ['price-desc', (a, b) => b.price - a.price],
  ['name', (a, b) => a.name.localeCompare(b.name)]
])

function store(db, { name, currency }) {
  const categories = db.all(`SELECT c.slug,c.name,c.blurb,count(p.id) count FROM category c
    LEFT JOIN product p ON p.category_id=c.id AND p.status='live' GROUP BY c.id ORDER BY c.sort,c.id`)
  const colours = db.all(`SELECT colour_name name,colour_hex hex,count(DISTINCT product_id) count
    FROM variant v JOIN product p ON v.product_id=p.id WHERE active AND p.status='live'
    GROUP BY colour_name,colour_hex ORDER BY min(v.id)`)
  const sizes = db.all(`SELECT size FROM variant v JOIN product p ON v.product_id=p.id
    WHERE active AND p.status='live' GROUP BY size ORDER BY min(v.id)`).map(v => v.size).sort(bySize)
  const audiences = db.all("SELECT DISTINCT audience FROM product WHERE status='live'").map(p => p.audience)
  const price = db.get("SELECT coalesce(min(price),0) min,coalesce(max(price),0) max FROM product WHERE status='live'")
  return { name, currency, settings: settings(db), categories, audiences, colours, sizes, price, extras: extras(db), cities: CITIES }
}

function products(db, q) {
  const values = key => string(q[key]).split(',').map(v => v.trim().toLowerCase()).filter(Boolean)
  const categories = values('category'), sizes = values('size'), colours = values('colour'), ids = values('ids')
  const min = q.min ? integer(Number(q.min)) : 0
  const max = q.max ? integer(Number(q.max)) : Infinity
  const rows = db.all("SELECT * FROM v_product_card WHERE status='live'").sort(sorts.get(q.sort) || sorts.get('featured'))
  const items = []
  for (const p of rows) {
    if (p.price < min || p.price > max || (q.sale === '1' && !p.was)) continue
    if (categories.length && !categories.includes(p.category.toLowerCase())) continue
    if (ids.length && !ids.includes(String(p.id))) continue
    if (q.audience && p.audience !== q.audience && p.audience !== 'unisex') continue
    const options = variants(db, p.id)
    if (!options.some(v => (!sizes.length || sizes.includes(v.size.toLowerCase())) &&
      (!colours.length || colours.includes(v.colour.toLowerCase())) && (q.instock !== '1' || v.stock > 0))) continue
    if (!search(q.q, p.name, p.maker, p.category, p.category_name, p.short, ...options.map(v => v.colour))) continue
    items.push(card(db, p, options))
  }
  return { total: items.length, items }
}

function saved(db, user) {
  const items = db.all(`SELECT p.* FROM v_product_card p JOIN saved s ON s.product_id=p.id
    WHERE account_id=? AND p.status='live' ORDER BY s.at DESC`, user.id).map(p => card(db, p))
  return { ids: items.map(p => p.id), items }
}

export function shop(app, { db, config }) {
  app.get('/api/store', (req, res) => res.json(store(db, config)))
  app.get('/api/products', (req, res) => res.json(products(db, req.query)))
  app.get('/api/products/:slug', (req, res) => {
    const p = found(db.get("SELECT * FROM v_product_card WHERE slug=? AND status='live'", req.params.slug))
    const photos = images(db, p.id), options = variants(db, p.id)
    const product = {
      ...card(db, p, options, photos), description: p.description, specs: JSON.parse(p.specs),
      images: photos, variants: options, extras: extras(db).filter(e => !e.category || e.category === p.category)
    }
    const related = db.all(`SELECT * FROM v_product_card WHERE status='live' AND id<>?
      ORDER BY category_id=? DESC,popularity DESC,id LIMIT 4`, p.id, p.category_id).map(row => card(db, row))
    res.json({ product, related })
  })

  app.get('/api/saved', allow(), (req, res) => res.json(saved(db, req.user)))
  app.put('/api/saved/:productId', allow(), (req, res) => {
    const id = req.params.productId
    found(db.get("SELECT id FROM product WHERE id=? AND status='live'", id))
    db.run('INSERT OR IGNORE INTO saved(account_id,product_id,at) VALUES(?,?,?)', req.user.id, id, now())
    res.json(saved(db, req.user))
  })
  app.delete('/api/saved/:productId', allow(), (req, res) => {
    db.run('DELETE FROM saved WHERE account_id=? AND product_id=?', req.user.id, req.params.productId)
    res.json(saved(db, req.user))
  })
}
