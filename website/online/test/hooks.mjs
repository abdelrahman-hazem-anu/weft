// Runs the tests of the real server against the copy for the browser:  npm run test:online
import { registerHooks } from 'node:module';
const here = new URL('.', import.meta.url).href, web = new URL('../../', here).href;
const instead = { [web + 'server/app.js']: here + 'server.js', [web + 'server/db/index.js']: here + 'store.js' };
registerHooks({
  resolve(name, context, next) {
    if (name === 'node:crypto' && context.parentURL?.startsWith(web + 'server/lib/')) return next(web + 'online/crypto.js', context);
    const found = next(name, context);
    return context.parentURL?.startsWith(web + 'server/test/') && instead[found.url] ? next(instead[found.url], context) : found;
  },
});
