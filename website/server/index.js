import config from '../shop.config.js'
import { createApp } from './app.js'
import { openDatabase } from './db/index.js'
import { databaseFile } from './lib/paths.js'
import { seed } from './seed/seed.js'

const db = openDatabase(databaseFile())
const created = seed(db, config)
const app = createApp({ db, config })
// A host sets PORT for the finished site. During `npm run dev` the pages have their own port, so ignore it there.
const port = process.env.npm_lifecycle_event === 'dev' ? config.apiPort : process.env.PORT || config.apiPort
const server = app.listen(Number(port), () => {
  console.log('Store listening on port ' + server.address().port + (created ? ': created and seeded store.db.' : ': opened store.db.'))
  if (created) console.log('The logins of the sample team are in website/logins.json.')
})

// One double click too many: say it in words, not in code.
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use. ${config.name} is probably open in another window.` : error)
  db.close()
  process.exit(1)
})

function stop() {
  server.close(() => db.close())
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
