import { choice, fail, flag, found, integer, log, now, string } from '../lib/http.js'
import { allow } from '../lib/permissions.js'
import { promoState } from '../lib/pricing.js'
import { saveSettings, settings } from '../lib/settings.js'

function date(value) {
  if (value == null || value === '') return null
  if (!Number.isFinite(Date.parse(string(value)))) fail(400, 'Choose a valid date.')
  return new Date(value).toISOString()
}

function withState(row) {
  return { ...row, state: promoState(row, now()) }
}

function writePromo(db, req) {
  const id = req.params.id
  const old = id && found(db.get('SELECT * FROM promo WHERE id=?', id))
  const p = { ...old, ...req.body }
  const code = string(p.code, true).toUpperCase()
  if (!/^[A-Z0-9]{3,20}$/.test(code)) fail(400, 'Use 3 to 20 letters or numbers for the code.')
  const kind = choice(p.kind, ['percent', 'fixed', 'delivery'])
  const value = kind === 'delivery' ? 0 : integer(p.value, 1, kind === 'percent' ? 100 : undefined)
  const start = date(p.starts_at), end = date(p.ends_at)
  if (start && end && end <= start) fail(400, 'The end date must follow the start date.')
  const values = [code, kind, value, integer(p.min_subtotal ?? 0), start, end,
    p.max_uses == null ? null : integer(p.max_uses, 1), flag(p.once_per_customer ?? false),
    flag(p.active ?? true), string(p.note)]
  let key = old?.id
  if (old) {
    db.run(`UPDATE promo SET code=?,kind=?,value=?,min_subtotal=?,starts_at=?,ends_at=?,max_uses=?,
      once_per_customer=?,active=?,note=? WHERE id=?`, ...values, key)
  } else {
    key = db.run(`INSERT INTO promo(code,kind,value,min_subtotal,starts_at,ends_at,max_uses,
      once_per_customer,active,note,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
      ...values, req.user.id, now()).lastInsertRowid
  }
  log(req, old ? 'update' : 'create', 'promo', key, (old ? 'Updated ' : 'Created ') + 'code ' + code)
  return withState(db.get('SELECT * FROM v_promo_use WHERE id=?', key))
}

export function adminStore(app, { db }) {
  app.get('/api/admin/settings', allow('settings'), (req, res) => res.json(settings(db)))
  app.put('/api/admin/settings', allow('settings'), (req, res) => {
    const { deliveryFee, freeDeliveryFrom, announcement } = req.body
    const values = { deliveryFee: integer(deliveryFee), freeDeliveryFrom: integer(freeDeliveryFrom), announcement: string(announcement).slice(0, 140) }
    db.tx(() => {
      saveSettings(db, values)
      log(req, 'update', 'settings', null, 'Updated store settings')
    })
    res.json(values)
  })

  app.get('/api/admin/promos', allow('promos'), (req, res) => {
    res.json({ items: db.all('SELECT * FROM v_promo_use ORDER BY id DESC').map(withState) })
  })
  function save(req, res) {
    const promo = db.tx(() => writePromo(db, req))
    res.status(req.params.id ? 200 : 201).json({ promo })
  }
  app.post('/api/admin/promos', allow('promos'), save)
  app.put('/api/admin/promos/:id', allow('promos'), save)
  app.delete('/api/admin/promos/:id', allow('promos'), (req, res) => {
    db.tx(() => {
      const p = found(db.get('SELECT * FROM v_promo_use WHERE id=?', req.params.id))
      if (p.uses) db.run('UPDATE promo SET active=0 WHERE id=?', p.id)
      else db.run('DELETE FROM promo WHERE id=?', p.id)
      log(req, p.uses ? 'disable' : 'delete', 'promo', p.id, (p.uses ? 'Disabled ' : 'Deleted ') + 'code ' + p.code)
    })
    res.json({ ok: true })
  })
}
