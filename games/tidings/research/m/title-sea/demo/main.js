// Four title seas in one page. Each folder holds the page as it was built (its own engine, its own data); this file only opens one of them at a time, passes on hour, steering and touch, and closes it again.
const $ = (i) => document.getElementById(i), zh = document.documentElement.lang.startsWith('zh'), Q = new URLSearchParams(location.search), bare = Q.has('bare')
const T = zh ? {
  title: '片头的海：四个版本', hours: ['清晨', '正午', '黄昏', '夜晚', '风暴'], detl: '细节', det: ['高', '低'], logo: '片名', run: ['继续', '暂停'], hint: ['点一下起水花，按住拖动转向，也可用左右方向键', '点一下起水花，左右拖动转向'], load: '载入', of: '/', made: '正在预算海面', gpu: '显卡', fps: '每秒', got: '已载入', none: '浏览器不提供', fr: ' 帧',
  start: '选一片海，只载入选中的那一片。第一片是被否决的旧版；第四种新做法是路径追踪影片，还没有放进来。<b>匿名评审的结果另行公布，这里的排列不分先后。</b>', no: '这台设备打不开这片海：需要 WebGL2 和浮点画布。', dec: '这个浏览器解不了 AV1，录下的泡沫不显示。',
  seas: [
    ['推动的画', '一张画由流场推着走，光也画在里面。画面宽 27 米，另外三片约 60 米。<a href="painting/">逐层拆开看</a>', '已否决 · '],
    ['实时频谱', '浪、泡沫、光每帧当场算。<b>仍然假：</b>碎浪是平的白块，没有翻卷，也没有飞沫；旧泡沫像一张匀称的网；云的倒影有时成了灰褐色的斑。'],
    ['先模拟后回放', '浪和泡沫事先模拟，三十秒一循环；光、桨板、尾流当场算。<b>仍然假：</b>旧泡沫碎成粗短的蠕虫；碎浪没有高度；风暴用的还是正午的浪。'],
    ['光照查表', '浪和泡沫当场算，水的颜色从追踪好的表里查。<b>仍然假：</b>碎浪像剪下来、打了孔的纸；泡沫下的青绿像喷上去的；反光会穿过片名。'],
  ] } : {
  title: 'The title sea, four pages in one', hours: ['Dawn', 'Noon', 'Dusk', 'Night', 'Storm'], detl: 'Detail', det: ['High', 'Low'], logo: 'Title', run: ['Run', 'Pause'], hint: ['Click for a splash. Hold and drag to steer, or use the arrow keys.', 'Tap for a splash, drag to steer.'], load: 'Loading', of: 'of', made: 'Computing the first seconds', gpu: 'GPU', fps: 'Rate', got: 'Loaded', none: 'not reported', fr: ' fps',
  start: 'Choose a sea; only that one is loaded. The first is the old, rejected version. The fourth new approach, a path traced film, is not here yet. <b>The blind comparison is reported separately; the order here means nothing.</b>', no: 'This sea cannot run here: it needs WebGL2 with float targets.', dec: 'This browser cannot decode AV1, so the recorded foam is missing.',
  seas: [
    ['Moved painting', 'One painting, pushed about by a flow field, with its light painted in. It shows 27 m of sea, the others about 60 m. <a href="painting/">Take it apart</a>', 'rejected · '],
    ['Live spectrum', 'Waves, foam and light are computed in every frame. <b>Still false:</b> breakers are flat white patches without a lip or spray; old foam can look like an even net; mirrored clouds turn into grey-brown stains.'],
    ['Simulated, played back', 'Waves and foam were simulated once and repeat every 30 s; light, board and wake are live. <b>Still false:</b> old foam breaks into short thick worms; breakers have no height; the storm has the waves of noon.'],
    ['Traced light tables', 'Waves and foam are live; the colour of the water is read from traced tables. <b>Still false:</b> breakers look like cut sheets with holes; the turquoise under them looks airbrushed; the glint runs behind the title.'],
  ] }
const HOURS = ['dawn', 'noon', 'dusk', 'night', 'storm'], IDS = ['painting', 'spectrum', 'playback', 'tables'], MB = [[.28, .28], [.44, .44], [10.5, 4.1], [2.0, .65]] // fine, light
const gpu = (() => { const g = document.createElement('canvas').getContext('webgl2'), e = g?.getExtension('WEBGL_debug_renderer_info'), n = e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; g?.getExtension('WEBGL_lose_context')?.loseContext(); return n })()
let at = -1, hour = Q.get('mood') ?? 'noon', low = Q.has('light') || (!Q.has('fine') && (matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, screen.width) < 500 || /Adreno|Mali|PowerVR|SwiftShader|Intel|Apple GPU/i.test(gpu))), run = true, S = null, cv = null, stop = null, turn = 0, got = 0, seen = true, k = 1, t0 = 0
const size = (i) => MB[i][+low].toFixed(1) + ' MB'

// The recorded foam is AV1. Many browsers have WebCodecs but no AV1, so ask before 10 MB are fetched for nothing.
let av1 = true
const asked = (async () => { await null; try { av1 = !!(await VideoDecoder.isConfigSupported({ codec: 'av01.0.12M.08', codedWidth: 2048, codedHeight: 2048 })).supported } catch { av1 = false } if (!av1) { MB[2] = [.34, .34]; marks() } })()

// Counts what is loaded, and lets a download end when another sea is chosen.
const net = window.fetch.bind(window)
window.fetch = async (u, o) => { if (!av1 && /foam(_lo)?\.bin$/.test(u)) return new Response(null, { status: 404 }); const mine = stop, r = await net(u, { ...o, signal: mine?.signal }); if (!r.ok || !r.body) return r; const rd = r.body.getReader(); return new Response(new ReadableStream({ async pull(c) { try { const { done, value } = await rd.read(); if (done) return c.close(); if (mine === stop) got += value.length; c.enqueue(value) } catch { c.close() } }, cancel: () => rd.cancel() }), { status: r.status, headers: r.headers }) }

const make = [
  async (c, q) => { const { titleSea } = await import('./painting/sea.js'), s = await titleSea(c, { mood: q.mood, quality: q.low ? 'low' : 'high' }); if (s.flat) throw Error('no float targets'); s.measure = true; return { ...wrap(s), ms: () => s.ms || null } },
  async (c, q) => { const { sea } = await import('./spectrum/sea.js'); return wrap(await sea(c, { mood: q.mood, quality: q.low ? 'low' : 'high', base: q.base })) },
  async (c, q) => { await asked; const { sea } = await import('./playback/sea.js'); return wrap(await sea(c, { mood: q.mood, quality: q.low ? 'low' : 'high', base: q.base })) },
  async (c, q) => { const { sea } = await import('./tables/sea.js'); k = 1; fit(c, q.low); const s = await sea(c, { mood: q.mood, quality: q.low ? 'low' : 'high', base: q.base }); return { ...wrap(s), before: () => fit(c, q.low), slow: () => { k = Math.max(.45, k * .82) } } },
]
const wrap = (s) => ({ frame: (t) => s.frame(t), mood: (n, x) => s.mood(n, x), touch: (x, y) => s.touch(x, y, 1), steer: (x) => s.steer(x), ms: () => s.gpuMs?.() ?? null, close: () => s.dispose(), raw: s })
const fit = (c, low) => { const d = Math.min(devicePixelRatio || 1, low ? 1.5 : 2) * k, w = Math.max(2, Math.round(c.clientWidth * d)), h = Math.max(2, Math.round(c.clientHeight * d)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h } }

const shut = () => { stop?.abort(); stop = null; if (S) { try { S.close() } catch (e) { console.warn(e) } } if (cv) { cv.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); cv.remove() } S = cv = window.SEA = null }
async function open(i) {
  shut(); at = i; got = 0; marks(); $('pick').hidden = true; $('pick').style.display = 'none'; $('hint').textContent = ''; $('cover').src = `stills/${IDS[i]}.webp`; $('cover').hidden = false; $('read').textContent = ''
  const mine = (stop = new AbortController()), c = (cv = document.createElement('canvas')), full = size(i); c.style.visibility = 'hidden'; $('stage').prepend(c); $('wait').textContent = `${T.load} …`; const tell = setInterval(() => { if (stop !== mine) return clearInterval(tell); const m = got / 1e6; $('wait').textContent = S ? '' : m < MB[i][+low] * .93 ? `${T.load} ${m.toFixed(1)} ${T.of} ${full}` : `${T.made} …` }, 150); hand(c); t0 = performance.now()
  try { const s = await make[i](c, { mood: hour, low, base: new URL(IDS[i] + '/', location.href).href }); if (stop !== mine) return s.close(); S = s; window.SEA = s; s.first = Math.round(performance.now() - t0); let n = 0; const wait = () => { if (stop !== mine) return; if (++n < (i === 2 ? 12 : 3)) return requestAnimationFrame(wait); c.style.visibility = ''; $('cover').hidden = true; $('wait').textContent = i === 2 && !av1 ? T.dec : ''; if (!$('wait').textContent) $('hint').textContent = T.hint[+(matchMedia('(pointer:coarse)').matches || innerWidth < 500)]; window.READY = true }; requestAnimationFrame(wait) } catch (e) { if (stop === mine) { console.error(e); clearInterval(tell); $('wait').textContent = T.no } } finally { clearInterval(tell) }
}
/** One finger or the mouse: down is a splash, dragging to the side turns the board. */
function hand(c) { let x0 = null; const p = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] }; c.onpointerdown = (e) => { const q = p(e); x0 = q[0]; S?.touch(...q); $('hint').textContent = '' }; c.onpointermove = (e) => { if (x0 !== null) S?.steer(Math.max(-1, Math.min(1, (p(e)[0] - x0) * 5))) }; c.onpointerup = c.onpointercancel = c.onpointerleave = () => { x0 = null; S?.steer(turn) } }
const side = { ArrowLeft: -1, ArrowRight: 1 }; addEventListener('keydown', (e) => { if (side[e.key]) { turn = side[e.key]; S?.steer(turn) } }); addEventListener('keyup', (e) => { if (side[e.key]) { turn = 0; S?.steer(0) } })

// controls
const btn = (box, text, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = f; box.append(b); return b }, two = (b, a, c) => { b.textContent = a; const i = document.createElement('i'); i.textContent = c; b.append(i) }
document.title = T.title; $('stage').ariaLabel = T.title
const tabs = T.seas.map((s, i) => btn($('tabs'), '', () => open(i))), pick = T.seas.map((s, i) => { const b = btn($('pick'), '', () => open(i)), im = new Image(), t = document.createElement('span'); im.src = `stills/${IDS[i]}.webp`; im.alt = ''; b.append(im, t); return [b, t] })
const hours = HOURS.map((h, i) => btn($('hour'), T.hours[i], () => { hour = h; S?.mood(h, 4); marks() })), dl = $('det').appendChild(document.createElement('span')), dets = T.det.map((d, i) => btn($('det'), d, () => { if (low === !!i) return; low = !!i; marks(); if (at >= 0) open(at) }))
dl.textContent = T.detl; $('logo').textContent = T.logo; $('logo').onclick = () => { $('name').hidden = !$('name').hidden; $('logo').ariaPressed = String(!$('name').hidden) }; $('run').onclick = () => { run = !run; marks() }
function marks() { tabs.forEach((b, i) => { two(b, T.seas[i][0], (T.seas[i][2] ?? '') + size(i)); two(pick[i][1], T.seas[i][0], (T.seas[i][2] ?? '') + size(i)); b.ariaPressed = String(i === at) }); hours.forEach((b, i) => (b.ariaPressed = String(HOURS[i] === hour))); dets.forEach((b, i) => (b.ariaPressed = String(low === !!i))); $('tabs').hidden = $('logo').hidden = $('run').hidden = at < 0; $('run').textContent = T.run[+run]; $('say').innerHTML = at < 0 ? T.start : T.seas[at][1] }
new IntersectionObserver(([e]) => (seen = e.isIntersecting)).observe($('stage'))
if (matchMedia('(prefers-reduced-motion:reduce)').matches) run = false
let was = 0, own = 0, cur = null, n = 0, late = 0, told = 0, count = 0
const code = () => performance.getEntriesByType('resource').reduce((a, e) => a + (e.name.includes('/' + IDS[at] + '/') && e.name.endsWith('.js') ? e.encodedBodySize : 0), 0)
const loop = (t) => {
  requestAnimationFrame(loop); const dt = t - was; was = t; if (!S || !seen) return; if (S !== cur) { cur = S; n = late = count = 0; told = t }
  if (!run && n > 60) return // paused: the first frames are drawn all the same
  own += Math.min(66, dt); S.before?.(); S.frame(own); n++; count++; late = Math.max(0, late + (dt > 21 && dt < 200 ? 1 : -1.5)); if (late > 90) { late = 0; S.slow?.() }
  if (t - told > 1000) { const m = S.ms(); $('read').innerHTML = [[T.gpu, m == null ? T.none : m.toFixed(2) + ' ms'], [T.fps, Math.round(count * 1000 / (t - told)) + T.fr], [T.got, ((got + code()) / 1e6).toFixed(1) + ' MB']].map(([a, b]) => `<span>${a} <b>${b}</b></span>`).join(''); told = t; count = 0 }
}
requestAnimationFrame(loop); marks(); window.gpuMs = () => S?.ms(); window.LAB = { open, get got() { return got }, get low() { return low }, gpu }
if (Q.has('title')) $('logo').click(); if (Q.has('sea')) open(IDS.indexOf(Q.get('sea')))
