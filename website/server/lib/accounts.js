import * as rules from '../../shared/rules.js'
import { checkFields, choice, now, string } from './http.js'
import { hashPassword } from './passwords.js'

export function contact(input, customer = true) {
  const email = rules.cleanEmail(string(input.email))
  const first_name = rules.cleanName(string(input.first_name))
  const last_name = rules.cleanName(string(input.last_name))
  const phone = string(input.phone)
  const street = rules.cleanName(string(input.street))
  const city = rules.cleanName(string(input.city))
  checkFields({
    email: rules.emailError(email, { customer }),
    first_name: rules.nameError(first_name, 'First name'),
    last_name: rules.nameError(last_name, 'Last name'),
    phone: (customer || phone) && rules.phoneError(phone),
    street: (customer || street) && rules.streetError(street),
    city: (customer || city) && rules.cityError(city)
  })
  return { email, first_name, last_name, phone: rules.cleanPhone(phone), street: street || null, city: city || null }
}

export const adminRoles = ['staff', 'manager', 'owner']

export function createAccount(db, input, admin = false) {
  const role = admin ? choice(input.role, adminRoles) : 'customer'
  const person = contact(input, !admin)
  checkFields({ password: rules.passwordError(input.password, person.email) })
  const id = db.run(`INSERT INTO account(email,first_name,last_name,phone,street,city,role,password_hash,status,created_at)
    VALUES(?,?,?,?,?,?,?,?,'active',?)`, ...Object.values(person), role, hashPassword(input.password), now()).lastInsertRowid
  return db.get('SELECT * FROM account WHERE id=?', id)
}
