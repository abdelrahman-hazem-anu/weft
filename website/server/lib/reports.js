import { choice, now } from './http.js'
import { steps } from './order-store.js'
import { localTime, shift } from './time.js'

export function counts(rows) {
  const result = Object.fromEntries(Object.keys(steps).map(status => [status, 0]))
  for (const row of rows) result[row.status]++
  return result
}

function period(rows, start, range) {
  const width = range === 365 ? 7 : 1
  const series = []
  const buckets = new Map()
  for (let i = 0; i < range; i++) {
    const day = shift(start, i)
    if (i % width === 0) series.push({ day, revenue: 0, orders: 0 })
    buckets.set(day, series.at(-1))
  }
  let revenue = 0, units = 0, kept = 0, cancelled = 0
  const customers = new Set()
  for (const row of rows) {
    const point = buckets.get(row.local_day)
    point.orders++
    customers.add(row.account_id ?? row.email)
    if (row.status === 'cancelled') cancelled++
    if (!row.kept) continue
    kept++
    point.revenue += row.total
    revenue += row.total
    units += row.units
  }
  return {
    kpis: {
      revenue, orders: rows.length, average: kept ? Math.round(revenue / kept) : 0, units,
      customers: customers.size, cancelled: rows.length ? cancelled / rows.length : 0
    }, series
  }
}

function add(map, key, fields, qty, revenue) {
  if (!map.has(key)) map.set(key, { ...fields, units: 0, ...(revenue !== undefined && { revenue: 0 }) })
  const row = map.get(key)
  row.units += qty
  if (revenue !== undefined) row.revenue += revenue
}

const ranked = (map, key = 'revenue') => [...map.values()].sort((a, b) => b[key] - a[key])

function merchandise(db, from, to) {
  const rows = db.all(`SELECT i.*,p.category,p.category_name,p.slug,p.stock FROM order_item i
    JOIN orders o ON o.id=i.order_id JOIN v_product_card p ON p.id=i.product_id
    WHERE o.local_day BETWEEN ? AND ? AND o.status NOT IN ('cancelled','returned') ORDER BY i.id`, from, to)
  const categories = new Map(), products = new Map(), sizes = new Map(), colours = new Map(), extras = new Map()
  // Line revenue includes extras. Order-wide shipping and discounts belong to the KPIs.
  for (const row of rows) {
    const { qty, line_total, product_id, slug, name, image, stock, size } = row
    add(categories, row.category, { slug: row.category, name: row.category_name }, qty, line_total)
    add(products, product_id, { id: product_id, slug, name, image, stock }, qty, line_total)
    add(sizes, size, { size }, qty)
    add(colours, row.colour_name, { name: row.colour_name, hex: row.colour_hex }, qty)
    for (const { name, group, price } of JSON.parse(row.extras))
      add(extras, group + '|' + name, { name, group }, qty, qty * price)
  }
  return {
    categories: ranked(categories), products: ranked(products).slice(0, 8), sizes: ranked(sizes, 'units'),
    colours: ranked(colours, 'units'), extras: ranked(extras)
  }
}

function activity(rows) {
  const hours = Array.from({ length: 7 }, () => Array(24).fill(0))
  const cities = new Map()
  for (const { local_day, local_hour, city, total, kept } of rows) {
    hours[new Date(local_day).getUTCDay()][local_hour]++
    if (!cities.has(city)) cities.set(city, { city, orders: 0, revenue: 0 })
    const item = cities.get(city)
    item.orders++
    if (kept) item.revenue += total
  }
  return { hours, cities: ranked(cities) }
}

export function dashboard(db, config, query) {
  const range = choice(Number(query.range ?? 30), [7, 30, 90, 365])
  const to = localTime(now(), config.timeZone).local_day
  const from = shift(to, 1 - range), prior = shift(from, -range)
  const rows = db.all(`SELECT o.*,o.status NOT IN ('cancelled','returned') kept,
    coalesce((SELECT sum(qty) FROM order_item WHERE order_id=o.id),0) units
    FROM orders o WHERE local_day BETWEEN ? AND ?`, prior, to)
  const current = rows.filter(row => row.local_day >= from)
  const previous = period(rows.filter(row => row.local_day < from), prior, range)
  const low = db.all(`SELECT id variantId,product_id productId,name,image,colour_name colour,size,stock,low_at lowAt
    FROM v_low_stock ORDER BY stock,low_at DESC,id LIMIT 12`)
  const recent = db.all(`SELECT id,number,first_name||' '||last_name name,total,status,placed_at placedAt,
    coalesce((SELECT sum(qty) FROM order_item WHERE order_id=o.id),0) units,
    (SELECT name FROM order_item WHERE order_id=o.id ORDER BY id LIMIT 1) what,
    (SELECT image FROM order_item WHERE order_id=o.id ORDER BY id LIMIT 1) image
    FROM orders o ORDER BY placed_at DESC,id DESC LIMIT 8`)
  // Pictures of what is in the open orders, the longest waiting first.
  const waiting = Object.fromEntries(['new', 'packed', 'shipped'].map(status => [status, db.all(`SELECT i.image
    FROM orders o JOIN order_item i ON i.order_id=o.id WHERE o.status=? AND i.image IS NOT NULL GROUP BY i.image
    ORDER BY min(o.placed_at) LIMIT 4`, status).map(row => row.image)]))
  return {
    range, from, to, ...period(current, from, range), previous: previous.kpis, previousSeries: previous.series,
    ...merchandise(db, from, to), ...activity(current), status: counts(db.all('SELECT status FROM orders')),
    low, lowCount: db.get('SELECT count(*) n FROM v_low_stock').n, recent, waiting
  }
}
