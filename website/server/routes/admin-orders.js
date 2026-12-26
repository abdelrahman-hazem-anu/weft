import { search } from '../lib/catalogue.js'
import { fail, found, log, paginate, string } from '../lib/http.js'
import { readOrder, steps, transition } from '../lib/order-store.js'
import { allow } from '../lib/permissions.js'
import { counts, dashboard } from '../lib/reports.js'

function listing(db, query) {
  const rows = db.all(`SELECT id,number,first_name||' '||last_name name,email,phone,city,total,status,
    pay_method payMethod,pay_status payStatus,placed_at placedAt,
    coalesce((SELECT sum(qty) FROM order_item WHERE order_id=o.id),0) units
    FROM orders o ORDER BY placed_at DESC,id DESC`).filter(o =>
    search(query.q, o.number, o.name, o.email, o.phone, '0' + o.phone.slice(4).replaceAll(' ', '')))
  const matches = rows.filter(o => !query.status || query.status === 'all' || o.status === query.status)
    .map(({ phone, ...item }) => item)
  const page = paginate(matches, query)
  // The first thing in each order, by name and picture: easier to find again than a number.
  const first = id => db.get('SELECT name what,image FROM order_item WHERE order_id=? ORDER BY id LIMIT 1', id)
  return { ...page, items: page.items.map(o => ({ ...o, ...first(o.id) })), counts: { all: rows.length, ...counts(rows) } }
}

function cell(value) {
  let text = String(value ?? '')
  if (/^\s*[=+\-@]/.test(text)) text = "'" + text
  return '"' + text.replaceAll('"', '""') + '"'
}

function csv(db, query) {
  const status = query.status === 'all' ? '' : string(query.status)
  const rows = db.all(`SELECT number,placed_at,status,first_name,last_name,email,phone,street,city,note,
    pay_method,pay_status,subtotal,discount,delivery,total,promo_code FROM orders
    WHERE (?='' OR status=?) AND local_day BETWEEN ? AND ? ORDER BY placed_at DESC,id DESC`,
    status, status, string(query.from) || '0000-01-01', string(query.to) || '9999-12-31')
  const columns = ['number','placed_at','status','first_name','last_name','email','phone','street','city','note',
    'pay_method','pay_status','subtotal','discount','delivery','total','promo_code']
  return [columns, ...rows.map(Object.values)].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n'
}

export function adminOrders(app, { db, config }) {
  const row = req => found(db.get('SELECT * FROM orders WHERE id=?', req.params.id))
  function send(req, res) {
    const order = readOrder(db, row(req), true)
    res.json({ order, next: steps[order.status] })
  }
  app.get('/api/admin/dashboard', allow('orders'), (req, res) => res.json(dashboard(db, config, req.query)))
  app.get('/api/admin/orders', allow('orders'), (req, res) => res.json(listing(db, req.query)))
  app.get('/api/admin/orders.csv', allow('export'), (req, res) => {
    // The mark in front tells Excel that the file is UTF-8, so Arabic names stay readable.
    res.attachment('orders.csv').type('text/csv').send('\ufeff' + csv(db, req.query))
  })
  app.get('/api/admin/orders/:id', allow('orders'), send)
  app.post('/api/admin/orders/:id/status', allow('orders'), (req, res) => {
    db.tx(() => {
      const order = row(req)
      const { status, expected, note } = req.body
      if (expected !== undefined && expected !== order.status) fail(409, 'The order status has changed.')
      transition(db, order, status, string(note), req.user.id)
      log(req, 'status', 'order', order.id, 'Marked ' + order.number + ' as ' + status)
    })
    send(req, res)
  })
}
