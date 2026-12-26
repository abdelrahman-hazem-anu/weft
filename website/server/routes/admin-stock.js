import { search } from '../lib/catalogue.js'
import { choice, day, fail, found, integer, log, now, paginate, string } from '../lib/http.js'
import { allow } from '../lib/permissions.js'

function stock(db, category, id = null) {
  return db.all(`SELECT v.id variantId,p.id productId,p.name,p.image,v.sku,v.colour_name colour,v.colour_hex hex,
    v.size,v.stock,v.low_at lowAt,(SELECT coalesce(sum(i.qty),0) FROM order_item i JOIN orders o ON o.id=i.order_id
    WHERE i.variant_id=v.id AND o.status NOT IN ('cancelled','returned') AND o.placed_at>=?) sold30
    FROM variant v JOIN v_product_card p ON v.product_id=p.id
    WHERE (? IS NULL AND v.active AND p.status<>'archived' OR v.id=?) AND (?='' OR p.category=?)
    ORDER BY v.stock,p.name,v.sort`, new Date(Date.now() - 30 * day).toISOString(), id, id, category, category)
}

function adjust(db, req) {
  const v = found(db.get('SELECT * FROM variant WHERE id=?', req.params.variantId))
  const { delta, reason, note, lowAt } = req.body
  if (lowAt !== undefined && delta === undefined) {
    db.run('UPDATE variant SET low_at=? WHERE id=?', integer(lowAt), v.id)
    log(req, 'threshold', 'variant', v.id, 'Set low stock for ' + v.sku + ' to ' + lowAt)
  } else {
    choice(reason, ['restock', 'correction'])
    integer(delta, -Number.MAX_SAFE_INTEGER)
    if (!delta || (reason === 'restock' && delta < 0)) fail(400, 'Enter a valid stock change.')
    if (v.stock + delta < 0) fail(409, 'There is not enough stock.')
    db.run('UPDATE variant SET stock=? WHERE id=?', integer(v.stock + delta), v.id)
    db.run(`INSERT INTO stock_move(variant_id,delta,reason,by_account_id,note,at) VALUES(?,?,?,?,?,?)`,
      v.id, delta, reason, req.user.id, string(note), now())
    log(req, reason, 'variant', v.id, 'Changed stock for ' + v.sku + ' by ' + delta)
  }
  return stock(db, '', v.id)[0]
}

export function adminStock(app, { db }) {
  app.get('/api/admin/stock', allow('stock'), (req, res) => {
    const rows = stock(db, string(req.query.category)).filter(v => search(req.query.q, v.name, v.sku, v.colour, v.size))
    const low = rows.filter(v => v.stock <= v.lowAt)
    res.json({ items: req.query.low === '1' ? low : rows, lowCount: low.length, outCount: low.filter(v => !v.stock).length })
  })
  app.post('/api/admin/stock/:variantId', allow('stock'), (req, res) => {
    res.json({ item: db.tx(() => adjust(db, req)) })
  })
  app.get('/api/admin/stock/moves', allow('stock'), (req, res) => {
    const id = string(req.query.variant)
    const rows = db.all(`SELECT m.id,m.at,p.name,v.colour_name colour,v.size,m.delta,m.reason,o.number "order",
      a.first_name||' '||a.last_name "by",m.note FROM stock_move m JOIN variant v ON v.id=m.variant_id
      JOIN product p ON p.id=v.product_id LEFT JOIN orders o ON o.id=m.order_id LEFT JOIN account a ON a.id=m.by_account_id
      WHERE ?='' OR v.id=? ORDER BY m.at DESC,m.id DESC`, id, id)
    res.json(paginate(rows, req.query))
  })
}
