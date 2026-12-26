import config from '../../shop.config.js'
import { extras, images, photo } from './catalogue.js'
import { integer, list, now, string } from './http.js'
import { settings } from './settings.js'

function inSteps(value, low, high, scale) {
  return typeof value === 'number' && value >= low && value <= high && Number.isInteger(value * scale)
}

function eye(input) {
  const { sph, cyl, axis } = input || {}
  if (!inSteps(sph, -12, 8, 4) || !inSteps(cyl, -6, 0, 4)) return
  if (!cyl && (axis == null || axis === '')) return { sph, cyl, axis: null }
  if (inSteps(axis, 1, 180, 1)) return { sph, cyl, axis }
}

function cleanNote(needs, note) {
  if (needs === 'none') return null
  if (needs === 'text') {
    if (typeof note === 'string' && note.trim() && note.trim().length <= 80) return note.trim()
    return
  }
  const right = eye(note?.right), left = eye(note?.left)
  if (right && left && inSteps(note?.pd, 48, 78, 2)) return { right, left, pd: note.pd }
}

function makeLine(db, item, available, requested, index) {
  const { variantId, qty } = item
  const v = db.get(`SELECT p.*,v.sku,v.colour_name colour,v.colour_hex hex,v.size,v.stock remaining
    FROM variant v JOIN v_product_card p ON p.id=v.product_id
    WHERE v.id=? AND v.active AND p.status='live'`, variantId)
  const key = variantId + '-' + index
  const max = Math.min(v?.remaining ?? 0, 10)
  let problem = null
  if (!v) problem = 'This is no longer for sale.'
  else if (requested > max) problem = max === 10 ? 'Choose at most 10 of this item.' : `Only ${max} left in this size.`

  const chosen = []
  for (const selection of list(item.extras ?? [])) {
    const e = available.find(e => e.id === selection.id)
    if (!e || (e.category && e.category !== v?.category)) {
      problem ||= 'This extra is unavailable.'
      continue
    }
    const { id, name, group, price } = e
    if (chosen.some(other => other.group === group)) {
      problem ||= 'Choose only one extra from each group.'
      continue
    }
    const note = cleanNote(e.needs, selection.note)
    if (note === undefined) problem ||= 'Enter a valid note for ' + name + '.'
    chosen.push({ id, name, group, price, note: note ?? null })
  }
  const extrasPrice = chosen.reduce((sum, e) => sum + e.price, 0)
  const unitPrice = v?.price ?? 0
  return {
    key, variantId, productId: v?.id ?? null, slug: v?.slug ?? null, name: v?.name ?? null,
    image: v ? photo(images(db, v.id), v.colour, v.image) : null, colour: v?.colour ?? null,
    hex: v?.hex ?? null, size: v?.size ?? null, sku: v?.sku ?? null, qty, max, unitPrice, was: v?.was ?? null,
    extras: chosen, extrasPrice, lineTotal: integer((unitPrice + extrasPrice) * qty), problem
  }
}

export function promoState(p, at) {
  if (!p.active) return 'off'
  if (p.starts_at && p.starts_at > at) return 'scheduled'
  if (p.ends_at && p.ends_at <= at) return 'ended'
  if (p.max_uses != null && p.uses >= p.max_uses) return 'used up'
  return 'live'
}

function invalidPromo(db, p, at, subtotal, user) {
  if (!p) return 'We do not know that code. Check the spelling.'
  const state = promoState(p, at)
  if (state !== 'live') return { off: 'That code is switched off.', scheduled: 'That code has not started yet.', ended: 'That code has ended.', 'used up': 'That code is used up.' }[state]
  if (subtotal < p.min_subtotal) return `This code needs a bag of ${config.currency} ${p.min_subtotal.toLocaleString('en')} or more.`
  // A cancelled order gives the code back.
  if (p.once_per_customer && db.get(`SELECT 1 FROM orders WHERE promo_id=? AND status<>'cancelled'
    AND (account_id=? OR email=? OR email=?)`, p.id, user?.id ?? null, user?.email ?? null, user?.contactEmail ?? null))
    return 'You have already used this code.'
  return null
}

export function quote(db, input, user, at = now()) {
  const items = list(input.items)
  const requested = new Map()
  for (const { variantId, qty } of items) {
    integer(variantId, 1)
    requested.set(variantId, (requested.get(variantId) || 0) + integer(qty, 1))
  }
  const available = extras(db)
  const lines = items.map((item, i) => makeLine(db, item, available, requested.get(item.variantId), i))
  const subtotal = integer(lines.reduce((sum, line) => sum + line.lineTotal, 0))
  const { deliveryFee, freeDeliveryFrom } = settings(db)
  let freeDeliveryLeft = Math.max(0, freeDeliveryFrom - subtotal)
  let delivery = lines.length && freeDeliveryLeft ? deliveryFee : 0
  let discount = 0, promo = null, promoProblem = null
  const code = string(input.promo).toUpperCase()
  if (code) {
    const p = db.get('SELECT * FROM v_promo_use WHERE code=?', code)
    promoProblem = invalidPromo(db, p, at, subtotal, user)
    if (!promoProblem) {
      if (p.kind === 'delivery') delivery = freeDeliveryLeft = 0
      if (p.kind === 'fixed') discount = Math.min(subtotal, p.value)
      if (p.kind === 'percent') discount = Number((BigInt(subtotal) * BigInt(p.value) + 50n) / 100n)
      promo = { code, label: p.note || code }
      Object.defineProperty(promo, 'id', { value: p.id })
    }
  }
  return {
    lines, subtotal, discount, delivery, total: integer(subtotal - discount + delivery), freeDeliveryLeft,
    promo, promoProblem, ok: lines.length > 0 && lines.every(line => !line.problem)
  }
}
