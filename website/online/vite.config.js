// The free copy: the same pages, built for a folder of a bigger site, with a few files swapped for the ones in this folder.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '../vite.config.js';
import shop from '../shop.config.js';

const here = dirname(fileURLToPath(import.meta.url)), web = dirname(here), slashes = path => path.replaceAll('\\', '/');
const instead = new Map([['client/src/core/send.js', 'page.js'], ['server/lib/logins.js', 'logins.js']].map(([a, b]) => [slashes(join(web, a)), slashes(join(here, b))]));
const swap = () => ({
  name: 'free-copy', enforce: 'pre',
  resolveId(name, from) {
    if (name === 'node:crypto') return slashes(join(here, 'crypto.js'));
    if (from && name[0] === '.') return instead.get(slashes(resolve(dirname(from), name)));
  },
});

export default {
  ...config, base: new URL(shop.online).pathname, plugins: [swap(), ...config.plugins],
  worker: { format: 'es', plugins: () => [swap()] },
  build: { ...config.build, outDir: '../dist-online' },
};
