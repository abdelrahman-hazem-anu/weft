import { cleanPhone } from '../../shared/rules.js'
import { contact } from '../lib/accounts.js'
import { fail, found, string } from '../lib/http.js'
import { rateLimit } from '../lib/limits.js'
import { insertOrder, readOrder, transition } from '../lib/order-store.js'
import { payment } from '../lib/payment.js'
import { allow } from '../lib/permissions.js'
import { quote } from '../lib/pricing.js'

export function orders(app, { db, config, limits }) {
  const own = req => found(db.get('SELECT * FROM orders WHERE number=? AND account_id=?', req.params.number, req.user.id))
  app.post('/api/bag/quote', (req, res) => res.json(quote(db, req.body, req.user)))

  app.post('/api/orders', rateLimit(limits, 30, 60), (req, res) => {
    if (req.user && req.user.role !== 'customer') fail(403, 'Use a customer account to order.')
    const details = contact(req.body.contact || {})
    details.note = string(req.body.contact.note)
    if (details.note.length > 300) fail(400, 'Please keep the note under 300 letters.', { fields: { note: 'Please keep the note under 300 letters.' } })
    const pay = payment(req.body.payment)
    const id = db.tx(() => {
      const fresh = quote(db, req.body, { ...req.user, contactEmail: details.email })
      if (req.body.expectedTotal !== undefined && req.body.expectedTotal !== fresh.total)
        fail(409, 'The total has changed.', { quote: fresh })
      if (!fresh.lines.length) fail(400, 'Your bag is empty.')
      if (!fresh.ok) fail(409, 'Check the items in your bag.', { quote: fresh })
      if (fresh.promoProblem) fail(400, fresh.promoProblem, { quote: fresh })
      return insertOrder(db, config, { accountId: req.user?.id, contact: details, payment: pay, quote: fresh })
    })
    res.status(201).json({ order: readOrder(db, db.get('SELECT * FROM orders WHERE id=?', id)) })
  })

  // A post, so the phone number never ends up in an address bar or a server log.
  app.post('/api/track', rateLimit(limits, 30, 10), (req, res) => {
    const { phone, number } = req.body
    const row = typeof phone === 'string' && typeof number === 'string' &&
      db.get('SELECT * FROM orders WHERE number=? AND phone=?', number.trim().toUpperCase(), cleanPhone(phone))
    if (!row) fail(404, 'No order matches those details.')
    res.json({ order: readOrder(db, row) })
  })

  app.get('/api/orders', allow(), (req, res) => {
    const rows = db.all('SELECT * FROM orders WHERE account_id=? ORDER BY placed_at DESC,id DESC', req.user.id)
    res.json({ orders: rows.map(row => readOrder(db, row)) })
  })
  app.get('/api/orders/:number', allow(), (req, res) => res.json({ order: readOrder(db, own(req)) }))
  app.post('/api/orders/:number/cancel', allow(), (req, res) => {
    db.tx(() => {
      const row = own(req)
      if (row.status !== 'new') fail(409, 'This order can no longer be cancelled.')
      transition(db, row, 'cancelled', '', req.user.id)
    })
    res.json({ order: readOrder(db, own(req)) })
  })
}
