import { fail } from './http.js'

const staff = ['orders', 'stock']
const manager = [...staff, 'products', 'promos', 'customers', 'log', 'export']
const permissions = { customer: [], staff, manager, owner: [...manager, 'team', 'settings'] }

export function me(user) {
  if (!user) return null
  const { id, email, role, first_name, last_name, phone, street, city, created_at } = user
  return { id, email, role, first_name, last_name, phone, street, city, created_at, can: permissions[role] }
}

export const allow = permission => (req, res, next) => {
  if (!req.user) fail(401, 'Please sign in first.')
  if (permission && !permissions[req.user.role].includes(permission)) fail(403, 'You do not have permission.')
  next()
}
