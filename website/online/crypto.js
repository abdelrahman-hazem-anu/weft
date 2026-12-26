// What the server takes from node:crypto, written out for the browser: the browser's own version cannot answer at once,
// and the server's code expects that. online/test/crypto.test.js compares every answer with the real node:crypto.
const primes = []; for (let n = 2; primes.length < 64; n++) if (primes.every(p => n % p)) primes.push(n);
const part = x => (x % 1) * 2 ** 32 >>> 0;     // the first 32 bits behind the point
const START = Uint32Array.from(primes.slice(0, 8), p => part(Math.sqrt(p))), K = Uint32Array.from(primes, p => part(Math.cbrt(p)));
const words = new Uint32Array(64), text = new TextEncoder();
const bytesOf = data => typeof data === 'string' ? text.encode(data) : data;

function sha256(...parts) {
  const all = parts.map(bytesOf), size = all.reduce((n, p) => n + p.length, 0), data = new Uint8Array(((size + 8 >> 6) + 1) * 64), view = new DataView(data.buffer);
  let at = 0; for (const p of all) { data.set(p, at); at += p.length; }
  data[size] = 128; view.setUint32(data.length - 8, size / 2 ** 29); view.setUint32(data.length - 4, size << 3);
  const h = Uint32Array.from(START), turn = (x, n) => x >>> n | x << 32 - n;
  for (let block = 0; block < data.length; block += 64) {
    for (let i = 0; i < 64; i++) {
      if (i < 16) { words[i] = view.getUint32(block + i * 4); continue; }
      const a = words[i - 15], b = words[i - 2];
      words[i] = words[i - 16] + words[i - 7] + (turn(a, 7) ^ turn(a, 18) ^ a >>> 3) + (turn(b, 17) ^ turn(b, 19) ^ b >>> 10);
    }
    let [a, b, c, d, e, f, g, j] = h;
    for (let i = 0; i < 64; i++) {
      const one = j + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + (e & f ^ ~e & g) + K[i] + words[i] | 0, two = (turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + (a & b ^ a & c ^ b & c) | 0;
      j = g; g = f; f = e; e = d + one | 0; d = c; c = b; b = a; a = one + two | 0;
    }
    [a, b, c, d, e, f, g, j].forEach((x, i) => { h[i] += x; });
  }
  const out = new Bytes(32), result = new DataView(out.buffer); h.forEach((x, i) => result.setUint32(i * 4, x)); return out;
}
function hmac(key, ...parts) {
  key = bytesOf(key); if (key.length > 64) key = sha256(key);
  const inner = new Uint8Array(64).fill(54), outer = new Uint8Array(64).fill(92); key.forEach((x, i) => { inner[i] ^= x; outer[i] ^= x; });
  return sha256(outer, sha256(inner, ...parts));
}
/** PBKDF2 with one round, the only kind scrypt uses. */
function stretch(password, salt, size) {
  const out = new Bytes(size);
  for (let i = 0; i * 32 < size; i++) out.set(hmac(password, salt, Uint8Array.of(0, 0, i + 1 >> 8, i + 1)).subarray(0, size - i * 32), i * 32);
  return out;
}

/** Salsa20/8 of `a` mixed with 16 words of `b`, written to `out`. */
function salsa(a, b, bi, out, oi) {
  const s = salsa.start; for (let i = 0; i < 16; i++) s[i] = a[i] ^ b[bi + i];
  let [x0, x1, x2, x3, x4, x5, x6, x7, x8, x9, x10, x11, x12, x13, x14, x15] = s, t;
  for (let i = 0; i < 4; i++) {
    t = x0 + x12; x4 ^= t << 7 | t >>> 25; t = x4 + x0; x8 ^= t << 9 | t >>> 23; t = x8 + x4; x12 ^= t << 13 | t >>> 19; t = x12 + x8; x0 ^= t << 18 | t >>> 14;
    t = x5 + x1; x9 ^= t << 7 | t >>> 25; t = x9 + x5; x13 ^= t << 9 | t >>> 23; t = x13 + x9; x1 ^= t << 13 | t >>> 19; t = x1 + x13; x5 ^= t << 18 | t >>> 14;
    t = x10 + x6; x14 ^= t << 7 | t >>> 25; t = x14 + x10; x2 ^= t << 9 | t >>> 23; t = x2 + x14; x6 ^= t << 13 | t >>> 19; t = x6 + x2; x10 ^= t << 18 | t >>> 14;
    t = x15 + x11; x3 ^= t << 7 | t >>> 25; t = x3 + x15; x7 ^= t << 9 | t >>> 23; t = x7 + x3; x11 ^= t << 13 | t >>> 19; t = x11 + x7; x15 ^= t << 18 | t >>> 14;
    t = x0 + x3; x1 ^= t << 7 | t >>> 25; t = x1 + x0; x2 ^= t << 9 | t >>> 23; t = x2 + x1; x3 ^= t << 13 | t >>> 19; t = x3 + x2; x0 ^= t << 18 | t >>> 14;
    t = x5 + x4; x6 ^= t << 7 | t >>> 25; t = x6 + x5; x7 ^= t << 9 | t >>> 23; t = x7 + x6; x4 ^= t << 13 | t >>> 19; t = x4 + x7; x5 ^= t << 18 | t >>> 14;
    t = x10 + x9; x11 ^= t << 7 | t >>> 25; t = x11 + x10; x8 ^= t << 9 | t >>> 23; t = x8 + x11; x9 ^= t << 13 | t >>> 19; t = x9 + x8; x10 ^= t << 18 | t >>> 14;
    t = x15 + x14; x12 ^= t << 7 | t >>> 25; t = x12 + x15; x13 ^= t << 9 | t >>> 23; t = x13 + x12; x14 ^= t << 13 | t >>> 19; t = x14 + x13; x15 ^= t << 18 | t >>> 14;
  }
  out[oi] = s[0] + x0; out[oi + 1] = s[1] + x1; out[oi + 2] = s[2] + x2; out[oi + 3] = s[3] + x3; out[oi + 4] = s[4] + x4; out[oi + 5] = s[5] + x5; out[oi + 6] = s[6] + x6; out[oi + 7] = s[7] + x7;
  out[oi + 8] = s[8] + x8; out[oi + 9] = s[9] + x9; out[oi + 10] = s[10] + x10; out[oi + 11] = s[11] + x11; out[oi + 12] = s[12] + x12; out[oi + 13] = s[13] + x13; out[oi + 14] = s[14] + x14; out[oi + 15] = s[15] + x15;
}
salsa.start = new Int32Array(16);

export function scryptSync(password, salt, size, { N, r, p }) {
  if (!(N > 1 && (N & N - 1) === 0 && r > 0 && p > 0)) return new Bytes(size);     // no password at all opens such an account
  const block = 32 * r, first = stretch(password, salt, p * block * 4), all = new Uint32Array(first.buffer), big = new Uint32Array(N * block), last = new Uint32Array(16);
  let x = new Uint32Array(block), y = new Uint32Array(block);
  const mix = () => {
    last.set(x.subarray(block - 16));
    for (let i = 0; i < 2 * r; i++) { const to = (i >> 1) * 16 + (i & 1 ? 16 * r : 0); salsa(last, x, i * 16, y, to); last.set(y.subarray(to, to + 16)); }
    [x, y] = [y, x];
  };
  for (let lane = 0; lane < p; lane++) {
    x.set(all.subarray(lane * block, (lane + 1) * block));
    for (let i = 0; i < N; i++) { big.set(x, i * block); mix(); }
    for (let i = 0; i < N; i++) { const at = (x[block - 16] & N - 1) * block; for (let k = 0; k < block; k++) x[k] ^= big[at + k]; mix(); }
    all.set(x, lane * block);
  }
  return stretch(password, first, size);
}

/** As much of Node's Buffer as the server uses. */
class Bytes extends Uint8Array {
  toString(as) {
    if (as === 'hex') return Array.from(this, x => x.toString(16).padStart(2, '0')).join('');
    return btoa(String.fromCharCode(...this)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');     // base64url
  }
}
globalThis.Buffer ??= { alloc: size => new Bytes(size), from: word => Bytes.from(atob(word.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0)) };

export const randomBytes = size => crypto.getRandomValues(new Bytes(size));
export const randomUUID = () => crypto.randomUUID();
export const createHash = () => { const parts = []; return { update(data) { parts.push(data); return this; }, digest: as => sha256(...parts).toString(as) }; };
export const timingSafeEqual = (a, b) => { let off = a.length ^ b.length; for (let i = 0; i < a.length; i++) off |= a[i] ^ b[i]; return off === 0; };
