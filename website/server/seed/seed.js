import * as catalog from './catalog.js'
import { createAccount } from '../lib/accounts.js'
import { logins } from '../lib/logins.js'
import { saveSettings } from '../lib/settings.js'
import { day } from '../lib/http.js'
import { writeHistory } from './history.js'

function addProducts(db, ago, prefix) {
  const sizeOrder = (catalog.sizeOrder ?? []).map(String)
  for (const p of catalog.products) {
    const added = ago(p.addedDaysAgo ?? 0)
    const id = db.run(`INSERT INTO product(slug,name,maker,category_id,audience,short,description,
      price,was,specs,model,status,featured,popularity,created_at,updated_at)
      VALUES(?,?,?,(SELECT id FROM category WHERE slug=?),?,?,?,?,?,?,?,?,?,?,?,?)`,
      p.slug, p.name, p.maker, p.category, p.audience, p.short ?? '', p.description ?? '',
      p.price, p.was ?? null, JSON.stringify(p.specs ?? []), p.model == null ? null : JSON.stringify(p.model),
      p.status ?? 'live', Number(p.featured ?? false), p.popularity ?? 1, added, added).lastInsertRowid

    for (const [sort, image] of (p.images ?? []).entries()) {
      db.run('INSERT INTO product_image(product_id,file,alt,role,colour_name,sort) VALUES(?,?,?,?,?,?)',
        id, image.file, image.alt ?? p.name, image.role, image.colour ?? null, sort)
    }
    let index = 0
    for (const colour of p.colours) {
      const sizes = Array.isArray(colour.sizes) ? colour.sizes : Object.entries(colour.sizes)
      for (const [size, stock] of sizes) {
        if (!sizeOrder.includes(String(size))) sizeOrder.push(String(size))
        db.run(`INSERT INTO variant(product_id,sku,colour_name,colour_hex,size,stock,sort)
          VALUES(?,?,?,?,?,?,?)`, id, `${prefix}${String(id).padStart(3, '0')}-${String(++index).padStart(2, '0')}`, colour.name, colour.hex, String(size),
          stock, sizeOrder.indexOf(String(size)))
      }
    }
  }
  saveSettings(db, catalog.settings)
}

function addOffers(db, ago, creator) {
  for (const e of catalog.extras) {
    db.run(`INSERT INTO extra(slug,group_name,name,detail,price,needs,category_slug,sort,active)
      VALUES(?,?,?,?,?,?,?,?,?)`, e.slug, e.group, e.name, e.detail ?? '', e.price, e.needs ?? 'none',
      e.category ?? null, e.sort ?? 0, Number(e.active ?? true))
  }
  for (const p of catalog.promos) {
    const start = p.startsDaysAgo == null ? p.starts_at ?? null : ago(p.startsDaysAgo)
    const end = p.endsInDays == null ? p.ends_at ?? null : ago(-p.endsInDays)
    db.run(`INSERT INTO promo(code,kind,value,min_subtotal,starts_at,ends_at,max_uses,
      once_per_customer,active,note,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
      p.code, p.kind, p.value ?? 0, p.min_subtotal ?? 0, start, end, p.max_uses ?? null,
      Number(p.once_per_customer ?? false), Number(p.active ?? true), p.note ?? '',
      creator, ago(Math.max(120, p.startsDaysAgo ?? 0)))
  }
}

export function seed(db, config) {
  return db.tx(() => {
    if (db.get('SELECT 1 FROM category UNION ALL SELECT 1 FROM account LIMIT 1')) return false
    const now = Date.now()
    const ago = days => new Date(now - days * day).toISOString()
    const staff = catalog.staff.map(person => createAccount(db, { ...person, password: logins()[person.email] }, true).id)
    db.run("UPDATE account SET created_at=? WHERE role<>'customer'", ago(210))
    for (const c of catalog.categories) {
      db.run('INSERT INTO category(slug,name,blurb,sort) VALUES(?,?,?,?)',
        c.slug, c.name, c.blurb ?? '', c.sort ?? 0)
    }
    addProducts(db, ago, config.orderPrefix)
    addOffers(db, ago, staff[0] ?? null)
    writeHistory(db, config, now, staff)
    return true
  })
}
