import { randomUUID } from 'node:crypto'
import { choice, fail, flag, found, integer, list, now, string } from './http.js'
import { images } from './catalogue.js'

export function detail(db, id) {
  const p = found(db.get('SELECT p.*,c.slug category FROM product p JOIN category c ON c.id=p.category_id WHERE p.id=?', id))
  const variants = db.all(`SELECT v.id,v.sku,v.colour_name colour,v.colour_hex hex,v.size,v.stock,v.low_at lowAt,
    v.active,coalesce(sum(i.qty),0) sold FROM variant v LEFT JOIN order_item i ON i.variant_id=v.id
    WHERE v.product_id=? GROUP BY v.id ORDER BY v.sort,v.id`, id)
  return { ...p, specs: JSON.parse(p.specs), model: JSON.parse(p.model), featured: Boolean(p.featured),
    images: images(db, id), variants: variants.map(v => ({ ...v, active: Boolean(v.active) })) }
}

function slugFor(db, name) {
  const base = name.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '') || 'product'
  let slug = base, n = 1
  while (db.get('SELECT 1 FROM product WHERE slug=?', slug)) slug = base + '-' + ++n
  return slug
}

function saveImages(db, id, photos) {
  db.run('DELETE FROM product_image WHERE product_id=?', id)
  for (const [sort, image] of list(photos).entries()) {
    const file = string(image.file, true)
    if (!/^\/(?!\/)/.test(file) || /[\\%?#\x00-\x1f]|\/\.\.?(?:\/|$)/.test(file))
      fail(400, 'Choose a photo on this site.')
    db.run('INSERT INTO product_image(product_id,file,alt,role,colour_name,sort) VALUES(?,?,?,?,?,?)',
      id, file, string(image.alt), choice(image.role, ['main', 'alt', 'detail']), string(image.colour) || null, sort)
  }
}

function saveVariants(db, id, old, rows, actor) {
  const retained = new Set()
  for (const row of list(rows)) {
    if (row.id == null) continue
    if (retained.has(row.id) || !old.some(v => v.id === row.id)) fail(400, 'Check the variant identifiers.')
    retained.add(row.id)
  }
  for (const v of old) {
    if (retained.has(v.id)) {
      // Free the unique colour/size pair while two variants swap places.
      db.run('UPDATE variant SET size=? WHERE id=?', randomUUID(), v.id)
    } else {
      if (v.sold) fail(409, 'Deactivate sold variants instead of deleting them.')
      db.run('DELETE FROM variant WHERE id=?', v.id)
    }
  }
  for (const [sort, row] of rows.entries()) {
    const values = [string(row.colour, true), string(row.hex, true), string(row.size, true),
      integer(row.lowAt ?? 3), flag(row.active ?? true), sort]
    if (row.id != null) {
      db.run('UPDATE variant SET colour_name=?,colour_hex=?,size=?,low_at=?,active=?,sort=? WHERE id=?', ...values, row.id)
    } else {
      const stock = integer(row.stock ?? 0)
      const variant = db.run(`INSERT INTO variant(colour_name,colour_hex,size,low_at,active,sort,product_id,sku,stock)
        VALUES(?,?,?,?,?,?,?,?,?)`, ...values, id, 'V-' + randomUUID().slice(0, 12).toUpperCase(), stock).lastInsertRowid
      if (stock) db.run(`INSERT INTO stock_move(variant_id,delta,reason,by_account_id,at)
        VALUES(?,?,'opening',?,?)`, variant, stock, actor, now())
    }
  }
}

export function setStatus(db, id, status) {
  choice(status, ['draft', 'live', 'archived'])
  const p = detail(db, id)
  if (status === 'live' && (!p.images.length || !p.variants.some(v => v.active)))
    fail(400, 'Add a photo and an active variant before publishing.')
  db.run('UPDATE product SET status=?,updated_at=? WHERE id=?', status, now(), id)
  return detail(db, id)
}

export function saveProduct(db, req) {
  const old = req.params.id && detail(db, req.params.id)
  const p = { ...old, ...req.body }
  const name = string(p.name, true)
  const category = db.get('SELECT id FROM category WHERE slug=?', string(p.category, true))
  if (!category) fail(400, 'Choose a category.')
  const price = integer(p.price)
  const specs = list(p.specs ?? []).map(s => ({ label: string(s.label, true), value: string(s.value, true) }))
  const fields = [name, string(p.maker), category.id, string(p.audience, true), string(p.short), string(p.description),
    price, p.was == null ? null : integer(p.was, price + 1), flag(p.featured ?? false), JSON.stringify(specs), now()]
  let id = old?.id
  if (old) {
    db.run(`UPDATE product SET name=?,maker=?,category_id=?,audience=?,short=?,description=?,price=?,
      was=?,featured=?,specs=?,updated_at=? WHERE id=?`, ...fields, id)
  } else {
    id = db.run(`INSERT INTO product(name,maker,category_id,audience,short,description,price,was,featured,specs,
      updated_at,slug) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`, ...fields, slugFor(db, name)).lastInsertRowid
  }
  if (req.body.images !== undefined) saveImages(db, id, p.images)
  if (req.body.variants !== undefined) saveVariants(db, id, old?.variants || [], p.variants, req.user.id)
  return setStatus(db, id, p.status ?? 'draft')
}
