// Draws the red cloth of the front page with WebGL.
const VERTEX = `#version 300 es
in vec3 place; in vec3 facing; in vec2 thread;
uniform vec2 room, shift; uniform float far;
out vec3 n; out vec2 uv; out float z;
void main() {
  float near = 1. / (1. - place.z / far); vec2 mid = room * .5, at = (place.xy - mid) * near + mid + shift;
  n = facing; uv = thread; z = place.z;
  gl_Position = vec4(at.x / room.x * 2. - 1., 1. - at.y / room.y * 2., -place.z / far * .5, 1.);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec3 n; in vec2 uv; in float z; out vec4 ink;
uniform vec4 shadow; uniform vec2 cloth, count;
const vec3 hue = vec3(.996, .196, .259), deep = vec3(.50, .02, .09);
void main() {
  if (shadow.a > 0.) { ink = vec4(shadow.rgb * shadow.a, shadow.a); return; }
  vec2 edge = min(uv, 1. - uv) * cloth;                                   // distance to the edge in pixels
  vec3 f = normalize(n); if (f.z < 0.) f = -f;
  vec3 lamp = normalize(vec3(-.5, -.62, .62)); float d = dot(f, lamp), lit = smoothstep(-.5, .9, d), rim = pow(1. - f.z, 2.2);
  float shine = pow(max(dot(f, normalize(lamp + vec3(0, 0, 1))), 0.), 22.);
  // The weave itself: over, under, over. It fades out where the threads get finer than the screen.
  vec2 at = uv * count, w = fwidth(at); float fine = 1. - smoothstep(.25, .5, max(w.x, w.y)), weave = sin(at.x * 6.2832) * sin(at.y * 6.2832) * fine;
  vec3 c = mix(deep, hue, lit); c += (hue * .55 + .16) * rim * smoothstep(-.1, .9, d) * .55; c += vec3(1., .52, .5) * shine * .20;
  c *= 1. - .22 * smoothstep(0., -26., z); c *= 1. + weave * .07;
  // A folded hem, held by one row of stitches.
  float hem = min(edge.x, (1. - uv.y) * cloth.y), along = edge.x < (1. - uv.y) * cloth.y ? uv.y * cloth.y : uv.x * cloth.x;
  c *= 1. - .16 * (1. - smoothstep(0., 2., abs(hem - 13.))); float stitch = (1. - smoothstep(.4, 1.3, abs(hem - 9.5))) * step(.38, fract(along / 9.)); c = mix(c, c * 1.35 + .05, stitch * .8);
  ink = vec4(c, 1.);
}`;

/** Prepares a canvas for one cloth. Returns null when this device cannot draw it, and the page then shows a picture instead. */
export function loom(canvas, cloth, far = 1500) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, stencil: true, premultipliedAlpha: true, powerPreference: 'low-power' }); if (!gl) return null;
  const make = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAGMENT));
  ['place', 'facing', 'thread'].forEach((name, i) => gl.bindAttribLocation(prog, i, name)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('The cloth could not be drawn:', gl.getProgramInfoLog(prog)); return null; }
  const u = Object.fromEntries(['room', 'shift', 'far', 'shadow', 'cloth', 'count'].map(k => [k, gl.getUniformLocation(prog, k)]));
  gl.useProgram(prog); gl.clearColor(0, 0, 0, 0); gl.uniform1f(u.far, far);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);

  gl.bindVertexArray(gl.createVertexArray());
  const put = (slot, width, data, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, width, gl.FLOAT, false, 0, 0); return b; };
  const place = put(0, 3, cloth.p, gl.DYNAMIC_DRAW), facing = put(1, 3, cloth.normal, gl.DYNAMIC_DRAW); put(2, 2, cloth.uv, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cloth.index, gl.STATIC_DRAW);
  let room = [1, 1], live = true;

  function size(w, h, sharp = 1.5) {
    let k = Math.min(devicePixelRatio || 1, sharp); k = Math.min(k, Math.sqrt(2.2e6 / (w * h)));       // never more than 2.2 million pixels
    const a = Math.round(w * k), b = Math.round(h * k); room = [w, h]; if (canvas.width !== a || canvas.height !== b) { canvas.width = a; canvas.height = b; }
  }

  function draw() {
    if (!live || gl.isContextLost()) return;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); if (cloth.gone) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, place); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloth.p); gl.bindBuffer(gl.ARRAY_BUFFER, facing); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloth.normal);
    const w = cloth.wide * (cloth.cols - 1), h = cloth.h, sheet = () => gl.drawElements(gl.TRIANGLES, cloth.index.length, gl.UNSIGNED_SHORT, 0);
    gl.uniform2f(u.room, ...room); gl.uniform2f(u.cloth, w, h); gl.uniform2f(u.count, w / 3.2, h / 3.2);
    // The shadow is the same cloth drawn a few times, each a little further away. The stencil keeps folds from counting twice.
    gl.enable(gl.BLEND); gl.enable(gl.STENCIL_TEST); gl.disable(gl.DEPTH_TEST); gl.uniform4f(u.shadow, .09, .05, .06, .05);
    for (let i = 1; i <= 5; i++) { gl.stencilFunc(gl.NOTEQUAL, i, 255); gl.uniform2f(u.shift, 4 + i * 4, 5 + i * 5); sheet(); }
    gl.disable(gl.BLEND); gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST); gl.uniform4f(u.shadow, 0, 0, 0, 0); gl.uniform2f(u.shift, 0, 0); sheet();
  }
  const stop = () => { live = false; gl.getExtension('WEBGL_lose_context')?.loseContext(); };
  return { size, draw, stop };
}
