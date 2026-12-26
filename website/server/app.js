import express from 'express'
import { join } from 'node:path'
import { fail, handleError } from './lib/http.js'
import { pages } from './lib/pages.js'
import { dataDir, dist } from './lib/paths.js'
import { sessions } from './lib/sessions.js'
import { uploads } from './lib/uploads.js'
import { auth } from './routes/auth.js'
import { shop } from './routes/shop.js'
import { orders } from './routes/orders.js'
import { adminOrders } from './routes/admin-orders.js'
import { adminProducts } from './routes/admin-products.js'
import { adminStock } from './routes/admin-stock.js'
import { adminPeople } from './routes/admin-people.js'
import { adminStore } from './routes/admin-store.js'

function sameHost(origin, host) {
  try {
    const url = new URL(origin)
    return ['http:', 'https:'].includes(url.protocol) && url.origin === origin && url.host === host?.toLowerCase()
  } catch {
    return false
  }
}

export function createApp({ db, config, limits = true }) {
  const app = express()
  const production = process.env.NODE_ENV === 'production'
  app.locals.db = db
  app.disable('x-powered-by')
  if (production) app.set('trust proxy', 1)
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'SAMEORIGIN',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; connect-src 'self' data: blob:; worker-src 'self' blob:; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'"
    })
    const origin = req.get('origin')
    if (!['GET', 'HEAD'].includes(req.method) && origin !== undefined && !sameHost(origin, req.get('host')) &&
        (production || origin !== 'http://localhost:' + config.webPort)) fail(403, 'This origin is not allowed.')
    next()
  })

  // Check sessions after receiving the body in case access changed during the transfer.
  const session = sessions(db, config)
  uploads(app, join(dataDir(), 'uploads'), session)
  app.use('/api', express.json({ limit: '100kb' }), session, (req, res, next) => {
    if (Array.isArray(req.body)) fail(400, 'Send a JSON object.')
    next()
  })
  for (const routes of [auth, shop, orders, adminOrders, adminProducts, adminStock, adminPeople, adminStore])
    routes(app, { db, config, limits })
  app.use('/api', () => fail(404, 'API route not found.'))

  pages(app, dist)
  app.use(handleError)
  return app
}
