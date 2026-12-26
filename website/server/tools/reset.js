import { createInterface } from 'node:readline/promises'
import { rmSync } from 'node:fs'
import config from '../../shop.config.js'
import { openDatabase } from '../db/index.js'
import { databaseFile } from '../lib/paths.js'
import { seed } from '../seed/seed.js'

async function confirm(file) {
  if (process.argv.includes('--yes')) return true
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    const answer = await rl.question('Delete everything in ' + file + '\nand fill it with fresh sample data? Type y and press Enter. Just Enter stops: ')
    return /^y(es)?$/i.test(answer.trim())
  } catch (error) {
    if (error.code !== 'ABORT_ERR') throw error
    console.log()     // Ctrl+C means no
    return false
  } finally {
    rl.close()
    process.stdin.unref?.()     // nothing more to type, so the tool may end
  }
}

const file = databaseFile()
if (await confirm(file)) {
  try {
    for (const suffix of ['', '-journal', '-wal', '-shm']) rmSync(file + suffix, { force: true })
  } catch (error) {
    if (!['EBUSY', 'EPERM'].includes(error.code)) throw error
    console.error('The shop is still open. Close its window first, then try again.')
    process.exit(1)
  }
  const db = openDatabase(file)
  try {
    seed(db, config)
    console.log('Done. The shop has fresh sample data.')
  } finally {
    db.close()
  }
} else {
  console.log('Nothing was changed.')
}
