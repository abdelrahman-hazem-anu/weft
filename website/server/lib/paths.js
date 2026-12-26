import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const dist = fileURLToPath(new URL('../../dist/', import.meta.url))
export const dataDir = () => resolve(process.env.DATA_DIR || fileURLToPath(new URL('../../data/', import.meta.url)))
export const databaseFile = () => join(dataDir(), 'store.db')
