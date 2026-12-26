export const now = () => new Date().toISOString()
export const day = 86400000

export function fail(status, error, details) {
  throw Object.assign(new Error(error), { status, body: { error, ...details } })
}

export function checkFields(errors) {
  const fields = Object.fromEntries(Object.entries(errors).filter(([, value]) => value))
  if (Object.keys(fields).length) fail(400, 'Check the highlighted fields.', { fields })
}

export function string(value, required = false) {
  if (value == null && !required) return ''
  if (typeof value !== 'string' || (required && !value.trim()) || value.includes('\0'))
    fail(400, 'Enter valid text.')
  return value.trim()
}

export function integer(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    fail(400, 'Enter a whole number in the allowed range.')
  return value
}

export function flag(value) {
  if (![true, false, 1, 0].includes(value)) fail(400, 'Choose yes or no.')
  return Number(value)
}

export function choice(value, options) {
  if (!options.includes(value)) fail(400, 'Choose a valid option.')
  return value
}

export function found(row) {
  if (!row) fail(404, 'That record was not found.')
  return row
}

export function list(value) {
  if (!Array.isArray(value) || value.some(x => !x || typeof x !== 'object' || Array.isArray(x)))
    fail(400, 'Send a list of records.')
  return value
}

export function paginate(rows, query) {
  const page = integer(Number(query.page ?? 1), 1)
  return { total: rows.length, page, pages: Math.ceil(rows.length / 20), items: rows.slice((page-1)*20, page*20) }
}

export function log(req, action, entity, id, summary) {
  req.app.locals.db.run(`INSERT INTO admin_log(account_id,action,entity,entity_id,summary,at)
    VALUES(?,?,?,?,?,?)`, req.user.id, action, entity, id, summary, now())
}

export function handleError(err, req, res, next) {
  if (res.headersSent) return next(err)
  if (err.body?.error && err.status) return res.status(err.status).json(err.body)
  const status = err.status
  if (status === 413) return res.status(413).json({ error: 'The request is too large.' })
  if (status === 415) return res.status(415).json({ error: 'That file type or encoding is unsupported.' })
  if (status === 404) return res.status(404).json({ error: 'File not found.' })
  if (status === 400 || err instanceof URIError)
    return res.status(400).json({ error: 'The request is invalid.' })
  if ((err.errcode & 255) === 19) {
    if (err.message.includes('account.email')) return res.status(409).json({ error: 'This email is already registered.' })
    if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'This record already exists.' })
    if (err.message.includes('stock >= 0')) return res.status(409).json({ error: 'There is not enough stock.' })
    return res.status(400).json({ error: 'Check the values you entered.' })
  }
  console.error(err)
  res.status(500).json({ error: 'The server could not complete this request.' })
}
