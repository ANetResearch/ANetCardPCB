// A thin layer over WebGL2: programs, textures, targets, timers. No dependencies.
export function make(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null
  gl.getExtension('OES_texture_float_linear'); const T = gl.getExtension('EXT_disjoint_timer_query_webgl2'), HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;\n'
  const FULL = 'out vec2 vUv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; vUv=p*.5+.5; gl_Position=vec4(p,0.,1.); }', G = { gl, T }
  G.program = (vs, fs, name) => {
    const p = gl.createProgram(); let u = null; for (const [t, s] of [[gl.VERTEX_SHADER, vs ?? FULL], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, HEAD + s); gl.compileShader(h); gl.attachShader(p, h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(name, gl.getShaderInfoLog(h)) } gl.linkProgram(p)
    return { use(U) {
      if (!u) { u = []; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const x = gl.getActiveUniform(p, i); u.push([x.name.replace(/\[0\]$/, ''), gl.getUniformLocation(p, x.name), x.type]) } } gl.useProgram(p); let k = 0
      for (const [n, at, t] of u) { const v = U[n]; if (v === undefined) throw Error(name + ': ' + n); if (t === gl.FLOAT) v.length ? gl.uniform1fv(at, v) : gl.uniform1f(at, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(at, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(at, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(at, v); else if (t === gl.INT || t === gl.BOOL) gl.uniform1i(at, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(at, false, v); else { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(v.target, v.tex); gl.uniform1i(at, k++) } } } }
  }
  const F = { r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT], rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT], rg32f: [gl.RG32F, gl.RG, gl.FLOAT], rg8: [gl.RG8, gl.RG, gl.UNSIGNED_BYTE] }
  G.texture = (w, h, { format = 'rgba16f', layers = 0, wrap = 'clamp', linear = true, mips = false, data = null } = {}) => {
    const t = gl.createTexture(), target = layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, [I, A, Y] = F[format], W = wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.bindTexture(target, t); const n = mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1; layers ? gl.texStorage3D(target, n, I, w, h, layers) : gl.texStorage2D(target, n, I, w, h)
    const put = (d) => { gl.bindTexture(target, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(target, 0, 0, 0, w, h, A, Y, d) }; if (data) put(data); gl.texParameteri(target, gl.TEXTURE_WRAP_S, W); gl.texParameteri(target, gl.TEXTURE_WRAP_T, W); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST); gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : linear ? gl.LINEAR : gl.NEAREST)
    return { tex: t, target, w, h, put, mip: () => { gl.bindTexture(target, t); gl.generateMipmap(target) } }
  }
  G.target = (w, h, texs, layer = -1) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); texs.forEach((t, i) => (layer >= 0 ? gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, t.tex, 0, layer) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.tex, 0))); gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { fbo: f, w, h, texs, tex: texs[0] } }
  G.rt = (w, h, o = {}) => G.target(w, h, Array.from({ length: o.count ?? 1 }, () => G.texture(w, h, o)))
  const empty = gl.createVertexArray()
  G.pass = (P, U, t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(empty); P.use(U); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  G.draw = (P, U, mode, n) => { gl.bindVertexArray(empty); P.use(U); gl.drawArrays(mode, 0, n) }
  // milliseconds on the graphics card, one section measured per frame
  G.times = {}; const wait = [], names = []; let busy = false, turn = 0
  G.time = (n, f) => { if (!names.includes(n)) names.push(n); if (!T || busy || names[turn % names.length] !== n) return f(); const q = gl.createQuery(); busy = true; gl.beginQuery(T.TIME_ELAPSED_EXT, q); f(); gl.endQuery(T.TIME_ELAPSED_EXT); busy = false; wait.push([n, q]) }
  G.tick = () => { turn++; if (!T) return; if (gl.getParameter(T.GPU_DISJOINT_EXT)) { wait.splice(0).forEach((w) => gl.deleteQuery(w[1])); return } while (wait.length && gl.getQueryParameter(wait[0][1], gl.QUERY_RESULT_AVAILABLE)) { const [n, q] = wait.shift(), a = (G.times[n] ??= []); a.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); a.length > 30 && a.shift() } }
  G.ms = () => Object.fromEntries(Object.entries(G.times).map(([k, a]) => [k, [...a].sort((x, y) => x - y)[a.length >> 1]]))
  return G
}
