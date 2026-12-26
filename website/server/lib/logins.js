// Everyone can read the code, so no password stands in it. The logins of the sample team, and one password for all
// made-up customers, are in website/logins.json, a file that git leaves out. Is it missing? Then the first start makes one.
import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { staff } from '../seed/catalog.js'

const file = new URL('../../logins.json', import.meta.url)
const read = () => JSON.parse(readFileSync(file, 'utf8'))
const invent = () => 'try-' + randomBytes(5).toString('hex') + '-7'
let known

/** { 'owner@…': password, 'manager@…': password, 'staff@…': password, customers: password } */
export function logins() {
  if (known) return known
  try { known = read() } catch (error) {
    if (error.code !== 'ENOENT') throw error
    known = Object.fromEntries([...staff.map(person => person.email), 'customers'].map(who => [who, invent()]))
    // Two programs may start at the same moment: the first one writes, the other one reads.
    try { writeFileSync(file, JSON.stringify(known, null, 2) + '\n', { flag: 'wx' }) } catch (error) {
      if (error.code !== 'EEXIST') throw error
      known = read()
    }
  }
  return known
}
