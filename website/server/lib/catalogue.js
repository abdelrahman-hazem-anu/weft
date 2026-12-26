import * as catalogue from '../seed/catalog.js'
import { day, string } from './http.js'

const order = new Map((catalogue.sizeOrder || []).map((size, i) => [String(size), i]))
export const bySize = (a, b) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity)

export function extras(db) {
  return db.all(`SELECT id,slug,group_name "group",name,detail,price,needs,category_slug category
    FROM extra WHERE active ORDER BY sort,id`)
}

export function images(db, id) {
  return db.all(`SELECT file,alt,role,colour_name colour FROM product_image
    WHERE product_id=? ORDER BY sort,id`, id)
}

export function variants(db, id) {
  return db.all(`SELECT id,sku,colour_name colour,colour_hex hex,size,stock FROM variant
    WHERE product_id=? AND active ORDER BY sort,id`, id)
}

export function photo(images, colour, fallback) {
  const matches = images.filter(i => i.colour === colour)
  return (matches.find(i => i.role === 'main') || matches[0])?.file || fallback
}

export function card(db, p, options = variants(db, p.id), photos = images(db, p.id)) {
  const { id, slug, name, maker, category, audience, short, price, was, stock, image } = p
  const colours = new Map(), sizes = new Map()
  for (const { colour, hex, size, stock } of options) {
    if (!colours.has(colour)) colours.set(colour, { name: colour, hex, stock: 0, image: photo(photos, colour, image) })
    colours.get(colour).stock += stock
    sizes.set(size, stock + (sizes.get(size) || 0))
  }
  return {
    id, slug, name, maker, category, categoryName: p.category_name, audience, short, price, was, stock,
    isNew: Date.parse(p.created_at) >= Date.now() - 30 * day, featured: Boolean(p.featured),
    colours: [...colours.values()],
    sizes: [...sizes.keys()].sort(bySize).map(size => ({ size, stock: sizes.get(size) })),
    image, imageAlt: p.image_alt, imageHover: p.image_hover, model: JSON.parse(p.model)
  }
}

// Literal substring searches keep %, _ and backslashes ordinary characters.
export function search(query, ...values) {
  const text = values.join(' ').toLowerCase()
  return string(query).toLowerCase().split(/\s+/).every(word => text.includes(word))
}
