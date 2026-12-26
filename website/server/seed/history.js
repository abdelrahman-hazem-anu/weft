import { CITIES } from '../../shared/rules.js'
import * as catalog from './catalog.js'
import { contact } from '../lib/accounts.js'
import { extras, variants } from '../lib/catalogue.js'
import { day } from '../lib/http.js'
import { logins } from '../lib/logins.js'
import { insertOrder, transition } from '../lib/order-store.js'
import { hashPassword } from '../lib/passwords.js'
import { quote } from '../lib/pricing.js'
import { localTime } from '../lib/time.js'

const iso = ms => new Date(ms).toISOString()
const hour = day / 24

function generator() {
  let state = 46297
  const random = () => (state = state * 16807 % 2147483647) / 2147483647
  function pick(rows, weight = () => 1) {
    const weights = rows.map(weight)
    let cut = random() * weights.reduce((a, b) => a + b, 0)
    return rows.find((_, i) => (cut -= weights[i]) < 0) ?? rows[0]
  }
  return { random, pick }
}

function customers(db, now, pick) {
  const first = 'Omar Malak Youssef Aya Ahmed Mariam Amr Salma Ali Dina Ziad Nada Farah Mostafa Mina Hala'.split(' ')
  const last = 'Adel Hassan Fahmy Fawzy Samir Salah Khalil Ibrahim Saad Hamdy Mansour Nabil Gamal Ashraf'.split(' ')
  const hash = hashPassword(logins().customers)
  return Array.from({ length: 70 }, (_, i) => {
    const first_name = pick(first), last_name = pick(last)
    const person = contact({
      first_name, last_name,
      email: `${first_name}.${last_name}${i + 1}@${pick(['gmail','gmail','outlook','yahoo'])}.com`,
      phone: pick(['010','011','012','015']) + (27396413 + i * 636193),
      street: `${i + 3} ${pick(['El Nasr','El Tahrir','El Galaa','El Nile','El Horreya'])} Street`,
      city: pick(CITIES, city => ({ Cairo: 34, Giza: 24, Alexandria: 20 })[city] ?? 1)
    })
    const id = db.run(`INSERT INTO account(email,first_name,last_name,phone,street,city,password_hash,created_at)
      VALUES(?,?,?,?,?,?,?,?)`, ...Object.values(person), hash, iso(now - (123 + i) * day)).lastInsertRowid
    return { ...person, id }
  })
}

function dates(now, zone, random) {
  const times = []
  // More sales near the present, on Fridays and Saturdays and after work.
  while (times.length < 312) {
    const age = 2 + random() * 118
    const time = now - age * day
    const { local_day, local_hour } = localTime(iso(time), zone)
    const weekend = new Date(local_day).getUTCDay() >= 5
    const traffic = local_hour >= 18 ? 1 : local_hour >= 9 ? 0.55 : 0.09
    if (random() < traffic * (weekend ? 1 : 0.7) * (1 - age / 240)) times.push(time)
  }
  for (const hours of [45, 37, 32, 23, 16, 9, 4, 0]) times.push(now - hours * hour)
  return times.sort((a, b) => a - b)
}

function progress(age, random) {
  if (age < 7) return []
  if (age < 24) return ['packed']
  if (age < 48) return ['packed', 'shipped']
  if (random() < 0.06) return ['cancelled']
  const steps = ['packed', 'shipped', 'delivered']
  if (random() < 0.04) steps.push('returned')
  return steps
}

function makeBag(products, customer, reversed, { pick, random }) {
  const available = products.filter(p => !reversed || p.options.some(v => v.stock > 0))
  const lines = []
  const count = pick([1, 2, 3], n => [0, 65, 25, 10][n])
  while (lines.length < count && available.length) {
    const product = pick(available, p => p.popularity)
    available.splice(available.indexOf(product), 1)
    const options = product.options.filter(v => !reversed || v.stock > 0)
    const sizes = [...new Set(options.map(v => v.size))]
    const variant = pick(options, v => {
      const position = (sizes.indexOf(v.size) + 0.5) / sizes.length
      return 1 + 6 * Math.min(position, 1 - position)
    })
    const selected = []
    for (const group of new Set(product.extras.map(e => e.group))) {
      if (random() >= (catalog.extraShare ?? 0.14)) continue
      const { id, slug, needs } = pick(product.extras.filter(e => e.group === group))
      const eye = { sph: -1.25, cyl: 0, axis: null }
      const words = catalog.sampleNotes?.[slug]
      const note = { text: words ? pick(words) : customer.first_name, rx: { right: eye, left: eye, pd: 62 }, none: null }
      selected.push({ id, note: note[needs] })
    }
    const qty = !reversed && random() < 0.08 ? 2 : 1
    lines.push({ variantId: variant.id, qty, extras: selected })
  }
  return lines
}

// Catalogue quantities are the desired closing balances. Work backwards, then replay.
function openingStock(db, plans, now) {
  for (const plan of plans) {
    if (plan.reversed) continue
    for (const { variantId, qty } of plan.items) {
      db.run('UPDATE variant SET stock=stock+? WHERE id=?', qty, variantId)
    }
  }
  db.run(`INSERT INTO stock_move(variant_id,delta,reason,at)
    SELECT id,stock,'opening',? FROM variant WHERE stock>0`, iso(now - 120 * day))
}

export function writeHistory(db, config, now, staff) {
  const rng = generator()
  const { pick, random } = rng
  const people = customers(db, now, pick)
  const offers = extras(db)
  const products = db.all("SELECT * FROM v_product_card WHERE status='live'").map(p => ({
    ...p, options: variants(db, p.id), extras: offers.filter(e => !e.category || e.category === p.category)
  })).filter(p => p.options.length)
  const promos = db.all('SELECT * FROM promo WHERE active')
  // The calendar changes which hours are weekends. Keep it independent of item choices.
  const plans = dates(now, config.timeZone, generator().random).map(time => {
    const user = pick(people)
    const steps = progress((now - time) / hour, random)
    const reversed = ['cancelled','returned'].includes(steps.at(-1))
    const items = makeBag(products, user, reversed, rng)
    return { time, user, items, steps, reversed }
  })
  openingStock(db, plans, now)
  for (const { time, user, items, steps } of plans) {
    if (!items.length) continue
    const at = iso(time)
    const live = promos.filter(p => (!p.starts_at || p.starts_at <= at) && (!p.ends_at || p.ends_at > at))
    const promo = live.length && random() < 0.24 ? pick(live).code : ''
    const priced = quote(db, { items, promo }, user, at)
    if (!priced.ok) throw new Error('A sample order cannot be filled.')
    const payment = random() < 0.62 ? { method: 'cash' }
      : { method: 'card', brand: pick(['Visa','Mastercard']), last4: String(1000 + Math.floor(random()*9000)) }
    const id = insertOrder(db, config, { accountId: user.id, contact: user, payment, quote: priced, at })
    for (const [i, status] of steps.entries()) {
      const event = iso(time + Math.min((now - time) * 0.9, [5, 20, 47, 96][i] * hour))
      const order = db.get('SELECT * FROM orders WHERE id=?', id), who = pick(staff) ?? null
      transition(db, order, status, '', who, event)
      if (who) db.run('INSERT INTO admin_log(account_id,action,entity,entity_id,summary,at) VALUES(?,?,?,?,?,?)',
        who, 'status', 'order', id, 'Marked ' + order.number + ' as ' + status, event)
    }
  }
}
