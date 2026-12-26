// A sheet of cloth: a grid of points joined by threads that want their own length back (Verlet integration).
// Everything is in CSS pixels. x goes right, y goes down, z comes towards you.
const STEP = 1 / 60;

export class Cloth {
  constructor({ cols, rows, loops = 6, gravity = 1500, drag = .985 }) {
    Object.assign(this, { cols, rows, loops, gravity, drag, clips: [], grab: null, spare: 0, gone: false, gust: 0 });
    const n = this.n = cols * rows, at = (r, c) => r * cols + c;
    this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3);          // where each point is, and where it was
    this.normal = new Float32Array(n * 3); this.uv = new Float32Array(n * 2);
    this.phase = new Float32Array(n);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { this.uv[at(r, c) * 2] = c / (cols - 1); this.uv[at(r, c) * 2 + 1] = r / (rows - 1); }
    const tri = []; for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = at(r, c), b = a + 1, d = a + cols, e = d + 1; tri.push(a, d, b, b, d, e); }
    this.index = new Uint16Array(tri);
    // Threads: [from, to, columns apart, rows apart, stiffness]. Straight ones hold the length, slanted ones the shape, long ones the folds.
    const t = [], link = (r, c, dr, dc, k) => { if (r + dr < rows && c + dc >= 0 && c + dc < cols) t.push([at(r, c), at(r + dr, c + dc), dc, dr, k]); };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { link(r, c, 1, 0, 1); link(r, c, 0, 1, 1); link(r, c, 1, 1, .3); link(r, c, 1, -1, .3); link(r, c, 0, 2, .16); link(r, c, 2, 0, .2); }
    this.shape = t; const m = this.m = t.length;
    this.a = new Uint16Array(m); this.b = new Uint16Array(m); this.len = new Float32Array(m); this.k = new Float32Array(m);
    t.forEach(([a, b, , , k], i) => { this.a[i] = a * 3; this.b[i] = b * 3; this.k[i] = k * .5; });
  }

  /** Hangs the cloth on a straight rail from (x, y), w wide. `gather` above 1 makes it wider than the rail, so it falls in folds.
   *  `drawn` starts it pushed together at the right, like a curtain, and the clips then slide to their places. */
  hang({ x, y, w, h, gather = 1.18, clips = 7, drawn = false }) {
    const { cols, rows, p, o } = this, folds = clips - 1, wave = Math.PI * 2 * folds / w, deep = Math.sqrt(Math.max(0, gather - 1)) * 2 / wave;
    Object.assign(this, { x, y, w, h, tall: h / (rows - 1), wide: w * gather / (cols - 1), gone: false, grab: null });
    this.shape.forEach(([, , dc, dr], i) => { this.len[i] = Math.hypot(dc * this.wide, dr * this.tall); });
    const pleat = w * gather / folds / 4.4, start = u => drawn ? x + w * (.8 + u * .2) : x + u * w;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3, u = c / (cols - 1), wavy = Math.cos(u * Math.PI * 2 * folds);
      // Between two clips the edge hangs a little lower.
      p[i] = start(u); p[i + 1] = y + (1 - wavy) * deep * .3 + r * this.tall; p[i + 2] = -(drawn ? pleat : deep) * wavy;
      this.phase[i / 3] = p[i] * .0061 + r * this.tall * .0043;
    }
    o.set(p);
    this.clips = Array.from({ length: clips }, (_, k) => {
      const c = Math.round(k / (clips - 1) * (cols - 1)), near = c === cols - 1 ? c - 1 : c;
      return { points: [near * 3, (near + 1) * 3], x: x + (c / (cols - 1)) * w, y, z: -deep, now: start(c / (cols - 1)), on: true, back: 0, from: drawn ? [start(c / (cols - 1)), y, -deep] : null };
    });
    this.normals(); return this;
  }

  /** Lets one clip go, or hangs it up again. */
  clip(k, on) {
    const c = this.clips[k]; if (!c || c.on === on) return; c.on = on;
    if (on) {
      if (this.gone) this.lift();
      const { p } = this, i = c.points[0]; c.from = [p[i], p[i + 1], p[i + 2]]; c.back = 0;
    }
  }
  /** A fallen cloth starts again just below the edge, so it does not have to travel far. */
  lift() {
    const { p, o, cols, rows } = this; this.gone = false;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = (r * cols + c) * 3; p[i] = this.x + c / (cols - 1) * this.w; p[i + 1] = this.floor + 20 + r * this.tall * .3; }
    o.set(p);
  }

  /** Something passes by: `dx, dy` is how far it moved since the last call. */
  push(x, y, dx, dy, reach = 90) {
    const { p, n } = this, r2 = reach * reach, speed = Math.min(40, Math.hypot(dx, dy)); if (!speed) return;
    for (let i = 0; i < n * 3; i += 3) { const ax = p[i] - x, ay = p[i + 1] - y, d = ax * ax + ay * ay; if (d < r2) { const f = (1 - d / r2) ** 2; p[i] += dx * f * .32; p[i + 1] += dy * f * .2; p[i + 2] -= speed * f * .5; } }
  }
  /** Takes hold of the cloth near a point. Returns false when there is no cloth there. */
  take(x, y, reach = 46) {
    const { p, n } = this; let best = -1, near = reach * reach;
    for (let i = 0; i < n * 3; i += 3) { const d = (p[i] - x) ** 2 + (p[i + 1] - y) ** 2; if (d < near) { near = d; best = i; } }
    if (best < 0) return false;
    const held = []; for (let i = 0; i < n * 3; i += 3) { const d = Math.hypot(p[i] - p[best], p[i + 1] - p[best + 1]); if (d < 30) held.push([i, p[i] - x, p[i + 1] - y, 1 - d / 34]); }
    this.grab = { x, y, held }; return true;
  }
  move(x, y) { if (this.grab) { this.grab.x = x; this.grab.y = y; } }
  drop() { this.grab = null; }

  /** Moves time on. Always in equal steps, so it behaves the same on every screen. */
  run(dt, t, wind = 1) {
    if (this.gone) return false;
    this.spare = Math.min(this.spare + dt, STEP * 3); let moved = false;
    while (this.spare >= STEP) { this.spare -= STEP; this.step(t, wind); moved = true; }
    if (moved) this.normals(); return moved;
  }
  settle(steps, wind = .4) { for (let i = 0; i < steps; i++) this.step(i * STEP, wind); this.normals(); return this; }

  step(t, wind) {
    const { p, o, n, m, a, b, len, k, phase, drag, clips } = this, fall = this.gravity * STEP * STEP, w = wind * .055, limit = 60;
    this.gust *= .965; const g = this.gust;
    for (let i = 0, j = 0; i < n * 3; i += 3, j++) {
      const f = phase[j], blow = (Math.sin(t * .9 + f) + .55 * Math.sin(t * 1.9 + f * 2.3 + 1.2)) * w;
      const vx = (p[i] - o[i]) * drag + blow * .5 + g, vy = (p[i + 1] - o[i + 1]) * drag + fall, vz = (p[i + 2] - o[i + 2]) * drag + blow + Math.abs(g) * .6;
      o[i] = p[i]; o[i + 1] = p[i + 1]; o[i + 2] = p[i + 2];
      p[i] += vx > limit ? limit : vx < -limit ? -limit : vx; p[i + 1] += vy > limit ? limit : vy; p[i + 2] += vz > limit ? limit : vz < -limit ? -limit : vz;
    }
    for (const c of clips) if (c.on && c.from) { c.back += STEP / 1.15; if (c.back >= 1) c.from = null; }
    for (let turn = 0; turn < this.loops; turn++) {
      for (let j = 0; j < m; j++) {
        const x = a[j], y = b[j], dx = p[y] - p[x], dy = p[y + 1] - p[x + 1], dz = p[y + 2] - p[x + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, s = (d - len[j]) / d * k[j];
        p[x] += dx * s; p[x + 1] += dy * s; p[x + 2] += dz * s; p[y] -= dx * s; p[y + 1] -= dy * s; p[y + 2] -= dz * s;
      }
      this.hold();
    }
    this.firm();
    // Out of sight for good: stop working until somebody hangs it up again.
    if (this.floor && !clips.some(c => c.on)) { let top = Infinity; for (let i = 1; i < n * 3; i += 3) if (p[i] < top) top = p[i]; if (top > this.floor + 40) this.gone = true; }
  }
  hold() {
    const { p, clips, grab, wide } = this;
    for (const c of clips) {
      if (!c.on) continue;
      let { x, y, z } = c; if (c.from) { const e = 1 - (1 - c.back) ** 3; x = c.from[0] + (x - c.from[0]) * e; y = c.from[1] + (y - c.from[1]) * e; z = c.from[2] + (z - c.from[2]) * e; }
      c.now = x; const half = Math.min(wide, 14) / 2, [i, j] = c.points; p[i] = x - half; p[j] = x + half; p[i + 1] = p[j + 1] = y; p[i + 2] = p[j + 2] = z;
    }
    // The cloth hangs under its rail, it does not climb over it.
    if (clips.every(c => c.on && !c.from)) for (let i = 1; i < this.cols * 3; i += 3) if (p[i] < this.y) p[i] = this.y;
    if (grab) for (const [i, dx, dy, f] of grab.held) { const s = f * .55; p[i] += (grab.x + dx - p[i]) * s; p[i + 1] += (grab.y + dy - p[i + 1]) * s; p[i + 2] += (34 - p[i + 2]) * s * .4; }
  }
  /** Real cloth does not stretch: no point may be further from the top edge than the cloth between them is long. */
  firm() {
    const { p, cols, rows, tall } = this;
    for (let c = 0; c < cols; c++) { const t = c * 3; for (let r = 1; r < rows; r++) { const i = (r * cols + c) * 3, dx = p[i] - p[t], dy = p[i + 1] - p[t + 1], dz = p[i + 2] - p[t + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), max = r * tall * 1.03; if (d > max) { const s = max / d; p[i] = p[t] + dx * s; p[i + 1] = p[t + 1] + dy * s; p[i + 2] = p[t + 2] + dz * s; } } }
  }
  /** Which way every point faces. The light needs it. */
  normals() {
    const { p, normal, cols, rows } = this;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3, l = c ? i - 3 : i, q = c < cols - 1 ? i + 3 : i, u = r ? i - cols * 3 : i, d = r < rows - 1 ? i + cols * 3 : i;
      const ax = p[q] - p[l], ay = p[q + 1] - p[l + 1], az = p[q + 2] - p[l + 2], bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
      normal[i] = x * s; normal[i + 1] = y * s; normal[i + 2] = z * s;
    }
  }
}
