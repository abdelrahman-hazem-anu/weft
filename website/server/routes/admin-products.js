import { search } from '../lib/catalogue.js'
import { fail, found, log } from '../lib/http.js'
import { allow } from '../lib/permissions.js'
import { detail, saveProduct, setStatus } from '../lib/product-editor.js'

function products(db, { q, category, status }) {
  const rows = db.all(`SELECT id,slug,name,maker,category,category_name categoryName,image,price,was,status,
    featured,stock,updated_at updatedAt,
    (SELECT count(*) FROM variant WHERE product_id=p.id AND active AND stock<=low_at) low,
    (SELECT coalesce(sum(qty),0) FROM order_item WHERE product_id=p.id) sold
    FROM v_product_card p ORDER BY updated_at DESC,id DESC`)
    .filter(p => (!category || category === p.category) && search(q, p.name, p.maker, p.categoryName, p.slug))
  const counts = { all: rows.length, live: 0, draft: 0, archived: 0 }
  for (const p of rows) counts[p.status]++
  const items = rows.filter(p => !status || status === 'all' || p.status === status)
  return { items: items.map(p => ({ ...p, featured: Boolean(p.featured) })), counts }
}

export function adminProducts(app, { db }) {
  const base = '/api/admin/products'
  app.get(base, allow('stock'), (req, res) => res.json(products(db, req.query)))
  app.get(base + '/:id', allow('stock'), (req, res) => res.json({ product: detail(db, req.params.id) }))

  function save(req, res) {
    const editing = Boolean(req.params.id)
    const product = db.tx(() => {
      const p = saveProduct(db, req)
      log(req, editing ? 'update' : 'create', 'product', p.id, (editing ? 'Edited ' : 'Created ') + p.name)
      return p
    })
    res.status(editing ? 200 : 201).json({ product })
  }
  app.post(base, allow('products'), save)
  app.put(base + '/:id', allow('products'), save)
  app.post(base + '/:id/status', allow('products'), (req, res) => {
    const product = db.tx(() => {
      const p = setStatus(db, req.params.id, req.body.status)
      log(req, 'status', 'product', p.id, 'Marked ' + p.name + ' as ' + p.status)
      return p
    })
    res.json({ product })
  })
  app.delete(base + '/:id', allow('products'), (req, res) => {
    db.tx(() => {
      const p = found(db.get('SELECT id,name FROM product WHERE id=?', req.params.id))
      if (db.get('SELECT 1 FROM order_item WHERE product_id=?', p.id))
        fail(409, 'This product has sold. Archive it instead.')
      db.run('DELETE FROM product WHERE id=?', p.id)
      log(req, 'delete', 'product', p.id, 'Deleted ' + p.name)
    })
    res.json({ ok: true })
  })
}
