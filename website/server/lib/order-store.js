import { fail, now } from './http.js'
import { localTime } from './time.js'

export const steps = {
  new: ['packed', 'cancelled'], packed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'], delivered: ['returned'], cancelled: [], returned: []
}

export function insertOrder(db, config, { accountId, contact, payment, quote, at = now() }) {
  const { email, first_name, last_name, phone, street, city, note } = contact
  const { local_day, local_hour } = localTime(at, config.timeZone)
  const { subtotal, discount, delivery, total, promo } = quote
  const number = config.orderPrefix + '-' + db.get('SELECT coalesce(max(id),0)+10001 AS n FROM orders').n
  const id = db.run(`INSERT INTO orders(number,account_id,email,first_name,last_name,phone,street,city,note,status,
    pay_method,pay_status,card_brand,card_last4,subtotal,discount,delivery,total,promo_id,promo_code,
    placed_at,local_day,local_hour,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,'new',?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    number, accountId ?? null, email, first_name, last_name, phone, street, city, note ?? '',
    payment.method, payment.method === 'cash' ? 'due' : 'paid', payment.brand ?? null, payment.last4 ?? null,
    subtotal, discount, delivery, total, promo?.id ?? null, promo?.code ?? null, at, local_day, local_hour, at).lastInsertRowid

  for (const item of quote.lines) {
    db.run(`INSERT INTO order_item(order_id,product_id,variant_id,name,sku,colour_name,colour_hex,size,
      image,qty,unit_price,extras,extras_price,line_total) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, item.productId, item.variantId, item.name, item.sku, item.colour, item.hex, String(item.size),
      item.image, item.qty, item.unitPrice, JSON.stringify(item.extras), item.extrasPrice, item.lineTotal)
  }
  db.run("INSERT INTO order_event(order_id,status,note,by_account_id,at) VALUES(?,'new','',?,?)",
    id, accountId ?? null, at)
  return id
}

export function transition(db, order, status, note, actor, at = now()) {
  if (!steps[order.status].includes(status)) fail(409, 'This status change is not available.')
  let pay = order.pay_status
  if (status === 'delivered') pay = 'paid'
  if (['cancelled', 'returned'].includes(status) && pay === 'paid') pay = 'refunded'
  db.run('INSERT INTO order_event(order_id,status,note,by_account_id,at) VALUES(?,?,?,?,?)',
    order.id, status, note, actor, at)
  db.run('UPDATE orders SET status=?,pay_status=?,updated_at=? WHERE id=?', status, pay, at, order.id)
}

export function readOrder(db, row, admin = false) {
  const { id, number, status, subtotal, discount, delivery, total, email, first_name, last_name, phone, street, city, note } = row
  const items = db.all(`SELECT i.product_id productId,p.slug,i.name,i.image,i.colour_name colour,i.colour_hex hex,
    i.size,i.sku,i.qty,i.unit_price unitPrice,i.extras,i.extras_price extrasPrice,i.line_total lineTotal
    FROM order_item i JOIN product p ON p.id=i.product_id WHERE i.order_id=? ORDER BY i.id`, id)
  const events = db.all(`SELECT e.status,e.note,e.at,a.first_name||' '||a.last_name AS "by"
    FROM order_event e LEFT JOIN account a ON a.id=e.by_account_id WHERE e.order_id=? ORDER BY e.id`, id)
  return {
    id, number, status, payMethod: row.pay_method, payStatus: row.pay_status,
    cardBrand: row.card_brand, cardLast4: row.card_last4, subtotal, discount, delivery, total,
    promoCode: row.promo_code, placedAt: row.placed_at, contact: { email, first_name, last_name, phone, street, city, note },
    items: items.map(item => ({ ...item, extras: JSON.parse(item.extras) })),
    events: admin ? events : events.map(({ status, note, at }) => ({ status, note, at })),
    ...(admin && { account_id: row.account_id })
  }
}
