import { BASE } from './base.js';

// Browsers keep our pictures for a day. The mark behind a picture's name changes as soon as any picture in client/public changes (see vite.config.js), so a new picture is seen at once.
const OURS = /^\/(?!uploads\/|api\/)[\w/.-]+\.(webp|jpg|png|glb)$/, MARK = '?v=' + __PICTURES__;
export const srcOf = file => typeof file === 'string' && OURS.test(file) ? BASE + file + MARK : file;
/** The name under which the server knows a picture. */
export const plain = file => typeof file === 'string' ? (BASE && file.startsWith(BASE + '/') ? file.slice(BASE.length) : file).replace(/\?v=\w+$/, '') : file;

// The same for everything the server sends and gets: these are the names under which it speaks of pictures.
const KEYS = new Set(['image', 'imageHover', 'file']);
export const incoming = (key, value) => KEYS.has(key) ? srcOf(value) : value;
export const outgoing = (key, value) => KEYS.has(key) ? plain(value) : value;
