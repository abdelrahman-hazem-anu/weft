import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'
import express from 'express'
import { fail } from './http.js'

const types = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' }

// Scripts and styles shrink to a quarter of their size. Each file is squeezed once and remembered.
function squeeze(root) {
  const kept = new Map()
  return (req, res, next) => {
    const type = types[extname(req.path)]
    if (!type || !['GET', 'HEAD'].includes(req.method) || !/\bbr\b/.test(req.get('accept-encoding') || '')) return next()
    const file = normalize(join(root, decodeURIComponent(req.path)))
    if (!file.startsWith(normalize(root)) || !existsSync(file)) return next()
    const changed = statSync(file).mtimeMs
    if (kept.get(file)?.changed !== changed) {
      kept.set(file, { changed, body: brotliCompressSync(readFileSync(file), { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } }) })
    }
    res.set({ 'Content-Encoding': 'br', Vary: 'Accept-Encoding', 'Content-Type': type + (type.startsWith('text') ? '; charset=utf-8' : '') })
    res.send(kept.get(file).body)
  }
}

// The built website: hashed files are kept for a year, pictures for a day, the page itself is always fresh.
export function pages(app, dist) {
  const page = join(dist, 'index.html')
  app.use((req, res, next) => {
    if (req.path.startsWith('/assets/')) res.set('Cache-Control', 'public, max-age=31536000, immutable')
    next()
  }, squeeze(dist), express.static(dist, {
    index: false, redirect: false,
    setHeaders: (res, file) => {
      if (file.endsWith('.html')) res.set('Cache-Control', 'no-cache')
      else if (!res.get('Cache-Control')?.includes('immutable')) res.set('Cache-Control', 'public, max-age=86400')
    }
  }))
  app.get('*', (req, res, next) => {
    // A missing picture must be a real 404, not the home page wearing a .webp name.
    if (extname(req.path) || !existsSync(page)) { res.removeHeader('Cache-Control'); return next() }
    res.set('Cache-Control', 'no-cache').sendFile(page)
  })
  app.use(() => fail(404, 'Page not found.'))
}
