// Takes the place of client/src/core/send.js in the free copy: the questions of the pages go to a worker in this browser instead of to a server.
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
const waiting = new Map(), photos = new Map(); let last = 0;     // photos: '/uploads/x.webp' -> an address this tab can show
worker.onmessage = ({ data: { id, answer, failed } }) => { const { done, stop } = waiting.get(id); waiting.delete(id); failed ? stop(new TypeError('The shop did not start.')) : done(answer); };
worker.onerror = () => { for (const { stop } of waiting.values()) stop(new TypeError('The shop did not start.')); waiting.clear(); };
const ask = (question, more) => new Promise((done, stop) => { waiting.set(++last, { done, stop }); worker.postMessage({ id: last, ...question }, more); });

// Photos that were uploaded here have no address on the internet, so they get one that works in this tab.
const UPLOAD = /"(\/uploads\/[\w.-]+)"/g;
async function show(text = '') {
  for (const [, name] of text.matchAll(UPLOAD)) if (!photos.has(name)) { const { blob } = await ask({ photo: name }); photos.set(name, blob ? URL.createObjectURL(blob) : name); }
  return text.replace(UPLOAD, (_, name) => JSON.stringify(photos.get(name)));
}
const name = body => { for (const [file, url] of photos) body = body.replaceAll(url, file); return body; };

/** Answers like fetch does, as far as core/api.js looks. */
export async function send(path, { method = 'GET', body, signal } = {}) {
  const file = body instanceof Blob ? await body.arrayBuffer() : undefined;
  const out = await ask({ method, path: '/api' + path, body: file || !body ? undefined : name(body), file }, file ? [file] : []), text = await show(out.text);
  if (signal?.aborted) throw new DOMException('The page has moved on.', 'AbortError');
  return { ok: out.status < 400, status: out.status, text: async () => text };
}
/** Forgets everything this visitor has done, in every tab. */
export const startAgain = () => ask({ again: true });

// "Download" links point to the server too.
addEventListener('click', async event => {
  const link = event.target.closest?.('a[download]'), url = link && new URL(link.href); if (!url?.pathname.startsWith('/api/')) return;
  event.preventDefault();
  const out = await ask({ method: 'GET', path: url.pathname + url.search }), a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([out.text], { type: out.type })); a.download = out.name || 'file'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}, true);
