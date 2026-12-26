import { randomUUID } from 'node:crypto'
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import express from 'express'
import { allow } from './permissions.js'
import { fail, log } from './http.js'

function type(bytes) {
  if (!Buffer.isBuffer(bytes)) return
  if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpg'
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'png'
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return 'webp'
}

export function uploads(app, directory, session) {
  const check = [session, allow('products')]
  const read = express.raw({ type: () => true, limit: '6mb' })
  app.post('/api/admin/uploads', ...check, read, ...check, (req, res) => {
    const extension = type(req.body)
    if (!extension) fail(415, 'Upload a JPEG, PNG or WebP image.')
    const name = randomUUID() + '.' + extension
    const path = join(directory, name)
    mkdirSync(directory, { recursive: true })
    writeFileSync(path, req.body, { flag: 'wx' })
    try {
      log(req, 'upload', 'image', null, 'Uploaded photo ' + name)
    } catch (error) {
      unlinkSync(path)
      throw error
    }
    res.status(201).json({ file: '/uploads/' + name })
  })

  app.use('/uploads', (req, res, next) => {
    if (!/^\/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)$/.test(req.path)) fail(404, 'Photo not found.')
    next()
  }, express.static(directory, { maxAge: '1y', immutable: true, redirect: false }),
  () => fail(404, 'Photo not found.'))
}
