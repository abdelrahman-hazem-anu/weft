import { cleanEmail } from '../../shared/rules.js'
import { fail, string } from './http.js'

export function rateLimit(enabled, maximum, minutes, byEmail = false) {
  const buckets = new Map()
  let cleanup = 0
  return (req, res, next) => {
    if (!enabled) return next()
    const now = Date.now()
    const window = minutes * 60000
    if (now >= cleanup) {
      for (const [key, times] of buckets) if (times.at(-1) <= now - window) buckets.delete(key)
      cleanup = now + window
    }
    const key = byEmail ? req.ip + '|' + cleanEmail(string(req.body.email)) : req.ip
    const times = (buckets.get(key) || []).filter(t => t > now - window)
    if (times.length >= maximum) {
      res.set('Retry-After', String(Math.ceil((times[0] + window - now) / 1000)))
      fail(429, 'Too many requests. Please try again later.')
    }
    times.push(now)
    buckets.set(key, times)
    next()
  }
}
