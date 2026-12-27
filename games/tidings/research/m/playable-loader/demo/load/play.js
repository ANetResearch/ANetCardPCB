// 载入时能玩的一小段：船在这头，鱼在线的那头，载入到哪儿，线就剩多长。
// 像素都是小钓鱼游戏里的。整个跑在另一条线程里（OffscreenCanvas），主程序编着色器时它也不顿；老浏览器就在本页里画。
// 玩得好，线会先短一截；后面真的进度赶上来以前，它会慢下来——多出来的都是借的，要还。
// 用法：Play.start()，Play.progress(0..1)，Play.finish(fn)：鱼上了船才叫 fn。
;(function () {
  'use strict'
  function core(post) {
    var cv, g, W = 320, H = 180, S = 78, bg, art = {}, base = './', t = 0, last = 0, on = false, calm = false, raf = 0
    var real = 0, want = 0, extra = 0, shown = 0, T = 0.2, mood = 'calm', left = 3, held = 0, cut = 0, land = -1, slack = 0, cam = 0, beat = 0, bits = [], fish = { x: 0, y: 0, dx: 0, dy: 0, face: 1 }, kind = 'spotted-sea-bass', winding = 0, seed = 7, told = '', shake = 0, taps = []
    var KINDS = ['atlantic-mackerel', 'black-seabream', 'garfish', 'red-gurnard', 'spotted-sea-bass', 'starry-puffer', 'whitespotted-conger', 'european-flounder']
    var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }, lerp = function (a, b, k) { return a + (b - a) * k }, clamp = function (v, a, b) { return v < a ? a : v > b ? b : v }, ease = function (k) { return k * k * (3 - 2 * k) }
    // 天色跟着玩家那边的钟走：清晨、白天、黄昏、夜里
    var HOUR = {
      dawn: { sky: [0x4c5f80, 0x6c7a99, 0x9a93a8, 0xc9a7a6, 0xe8c0a4, 0xf5d8b0, 0xfbe8c4], sea: [0x5e8791, 0x47727f, 0x335a6b, 0x244557, 0x183142], sun: 0xfff2cf, rim: 0xf8d9a4, x: 0.24, cloud: [0xfdf0d6, 0xd9b3ab, 0xa892a6], hill: [0x8c8ea3, 0x737a94], raft: 0x59607c, lit: 0.25, star: 4, far: [[0x7c93a4, 0xc7bcb4], [0x5b8290, 0xa9b9b8]], top: [0x47727f, 0x7fa5a8, 0xc4d6cd, 0xf6f8f0], glit: 0xfff2cf, ray: 0x5f8f98, boat: 1 },
      day: { sky: [0x6fa3c0, 0x86b5cb, 0x9fc6d4, 0xb8d5da, 0xcfe2df, 0xe3ecdf, 0xf0f0de], sea: [0x5fa3a0, 0x3f8389, 0x2c6672, 0x1f4c5b, 0x143643], sun: 0xfffbe6, rim: 0xf6efc8, x: 0.13, high: 1, cloud: [0xffffff, 0xe2ecea, 0xc4d6dc], hill: [0x7fa29d, 0x628a86], raft: 0x4f6b73, lit: 0, star: 0, far: [[0x7fb3b3, 0xd9e8df], [0x5a9c9d, 0xb7d8d0]], top: [0x3f8389, 0x79b8b1, 0xc9e4da, 0xffffff], glit: 0xffffff, ray: 0x5a9fa0, boat: 1 },
      dusk: { sky: [0x33293f, 0x42334d, 0x6a3f58, 0x934c64, 0xb46c71, 0xd58c7e, 0xe6a583], sea: [0x34456b, 0x28375b, 0x222f4e, 0x1b253f, 0x131a2e], sun: 0xffd9a0, rim: 0xf0b58a, x: 0.3, cloud: [0xf3b691, 0xb76f78, 0x8d566e], hill: [0x6d4a63, 0x57405b], raft: 0x3a2c44, lit: 0.55, star: 26, far: [[0x5a4a6d, 0x8a6379], [0x434a70, 0x7a6a8c]], top: [0x28375b, 0x5d6488, 0xa4969f, 0xe8ecee], glit: 0xffd9a0, ray: 0x3d5580 },
      night: { sky: [0x0d0f1c, 0x12152a, 0x191d38, 0x222747, 0x2c3355, 0x384063, 0x465072], sea: [0x24365a, 0x1a2947, 0x131f38, 0x0d1629, 0x080e1b], sun: 0xf4eed8, rim: 0xd8d3c6, x: 0.13, high: 1, cloud: [0x5b668a, 0x3f4870, 0x2f365c], hill: [0x222845, 0x191e37], raft: 0x0e1226, lit: 0.8, star: 90, far: [[0x2b3558, 0x55648c], [0x213052, 0x4a5b86]], top: [0x1a2947, 0x4a608c, 0x8fa3c4, 0xdfe8f2], glit: 0xf4eed8, ray: 0x24395f },
    }, O = HOUR.dusk
    var B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], hex = function (n) { return '#' + ('000000' + n.toString(16)).slice(-6) }, mix = function (a, b, k) { var r = 0; for (var i = 16; i >= 0; i -= 8) r |= Math.round(lerp((a >> i) & 255, (b >> i) & 255, k)) << i; return r }
    var px = function (x, y, c, w, h) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w || 1, h || 1) }
    function load(n, f) { return fetch(base + 'load/' + f).then(function (r) { return r.ok ? r.blob() : Promise.reject(Error(f + ' ' + r.status)) }).then(function (b) { return createImageBitmap(b) }).then(function (i) { art[n] = i }, function (e) { console.warn('[载入画面]', e) }) }
    function sheet(w, h) { return typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }) }

    // 天、远处的渔排、海的底色：只画一次
    function paint() {
      bg = sheet(W, H); var q = bg.getContext('2d'), sky = O.sky, sea = O.sea, x, y, k, i, n
      var dot = function (x, y, c) { q.fillStyle = hex(c); q.fillRect(x, y, 1, 1) }
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        var L = y < S ? sky : sea, v = y < S ? Math.pow(y / S, 1.25) * (L.length - 1) : Math.pow((y - S) / (H - S), 0.7) * (L.length - 1), a = Math.min(L.length - 2, v | 0), f = v - a
        // 天上一道一道分明，海里慢慢沉下去
        k = y < S ? clamp((f - 0.62) / 0.38, 0, 1) : f; dot(x, y, L[k * 16 > B4[(y & 3) * 4 + (x & 3)] + 0.5 ? a + 1 : a])
      }
      var sx = Math.round(W * O.x), sy = O.high ? Math.round(S * 0.34) : S - 9, R = O.high ? 8 : 11
      for (y = -R; y <= R; y++) for (x = -R; x <= R; x++) if (x * x + y * y <= R * R + 4 && sy + y < S) dot(sx + x, sy + y, (O.high ? x - y > R * 0.9 && ((x + y) & 1) : y > 2 && (y & 1) && Math.abs(x) > 3) ? O.rim : O.sun)
      seed = 31
      for (i = 0; i < O.star; i++) dot((rnd() * W) | 0, (rnd() * S * (O.star > 50 ? 0.8 : 0.42)) | 0, rnd() < 0.3 ? 0xd9c3b8 : 0x8b6b80)
      for (i = 0; i < 7; i++) { var cx = rnd() * W, cy = S * (0.3 + rnd() * 0.42), cw = 16 + rnd() * 46; for (n = 0; n < 3; n++) { q.fillStyle = hex(O.cloud[n]); var w = cw * (1 - n * 0.16); q.fillRect(Math.round(cx - w / 2 + n * 5), Math.round(cy + n), Math.round(w), 1) } }
      // 对岸的山，和一线渔排
      for (x = 0; x < W; x++) { var m = Math.max(0, Math.sin((x - W * 0.58) / W * 4.1)) * 17 + Math.sin(x * 0.11) * 1.6 + Math.sin(x * 0.047) * 2.4; if (x > W * 0.52) for (y = S - Math.max(1, m | 0); y < S; y++) dot(x, y, y < S - m * 0.55 && (x + y) & 1 ? O.hill[0] : O.hill[1]) }
      for (x = 3; x < W; x += 5 + rnd() * 13) { if (!O.high && Math.abs(x - sx) < 17) continue; w = 3 + rnd() * 6; var h = 2 + rnd() * 3; q.fillStyle = hex(O.raft); q.fillRect(x | 0, (S - h) | 0, w | 0, h + 1); if (rnd() < O.lit) dot((x + 1 + rnd() * (w - 2)) | 0, (S - h + 1) | 0, 0xffe2a0); if (rnd() < 0.3) { q.fillStyle = hex(O.raft); q.fillRect(x | 0, (S - h - 4) | 0, 1, 4) } }
    }
    // 几层浪，后面的淡、慢，前面的深、快；三个互不成倍的频率，看多久都不重样
    function wave(x, k) { var c = x + cam * k; return Math.sin(c * 0.051 + 0.7 * t) * 1.5 + Math.sin(c * 0.13 + 1.7 * t) + 0.6 * Math.sin(c * 0.29 - 1.1 * t) + 0.9 * Math.sin(c * 0.017 - 0.31 * t) }
    function top(x) { return S - Math.round(wave(x, 1) * (1.15 + shake * 0.5)) }
    function water() {
      var x, y, c, n, L = [[0.35, -6].concat(O.far[0]), [0.6, -3].concat(O.far[1])], P = O.top.map(hex), glit = hex(O.glit), ray = hex(O.ray)
      for (n = 0; n < 2; n++) for (x = 0; x < W; x++) { y = S + L[n][1] + 5 - Math.round(wave(x * 1.3 + n * 90, L[n][0]) * 1.1); if (y < S + 4) { px(x, y, hex(L[n][2]), 1, S + 5 - y); if (wave(x * 1.3 + n * 90, L[n][0]) > 1.5) px(x, y, hex(L[n][3])) } }
      for (x = 0; x < W; x++) {
        y = top(x); c = wave(x, 1); px(x, y, P[0], 1, S + 5 - y > 0 ? S + 5 - y : 1); px(x, y, P[c > 1.7 ? 3 : c > 0.8 ? 2 : 1]); if (c > 2.5) px(x, y - 1, P[3])
        // 落日在水上碎开
        var d = Math.abs(x - W * O.x); if (d < 26 && Math.sin(x * 1.9 + t * 3.1) + Math.sin(x * 0.7 - t * 2.3) > 0.5 + d * 0.05) px(x, y, glit)
      }
      // 斜进水里的光
      for (n = 0; n < 6; n++) { var x0 = ((n * 61 + 20 - cam * 0.5) % (W + 60) + W + 60) % (W + 60) - 20, a = 0.5 + 0.5 * Math.sin(t * 0.5 + n * 1.9), len = (H - S) * (0.35 + 0.3 * a); for (y = 4; y < len; y++) for (x = 0; x < 5 + (n % 3) * 3; x++) if (a * (1 - y / len) * 12 > B4[(y & 3) * 4 + (x & 3)] + 4) px(x0 + x + y * 0.55, S + y, ray) }
    }
    function dots(x0, y0, x1, y1, c) { var n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); g.fillStyle = c; for (var i = 0; i <= n; i++) g.fillRect(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), 1, 1) }
    function splash(x, y, n, v) { for (var i = 0; i < n; i++) bits.push({ x: x + (rnd() - 0.5) * 8, y: y, u: (rnd() - 0.5) * v, v: -rnd() * v - 12, c: rnd() < 0.5 ? '#e8ecee' : '#a9bcd2', l: 1.4 }) }
    // Cole：小钓鱼游戏那边画的，56×40 一格，脚在第 37 行；竿头在哪儿也是那边量好的
    var TIP = {"sit":[[10,22],[10,24],[10,23],[10,21]],"stand":[[10,19],[10,21],[10,20],[10,18]],"wind":[[13,21],[14,22],[13,21],[14,22]],"lean":[[18,29],[20,29],[19,30],[19,29]],"gone":[[30,11],[22,12],[16,14],[16,14]],"fish":null}, POSE = Object.keys(TIP), pose = 'stand', since = 0
    function stand() { var p = land >= 0.75 ? 'fish' : cut > 0 ? 'gone' : land >= 0 || T > 0.5 ? 'lean' : winding > 0 ? 'wind' : 'stand'; if (p !== pose) { pose = p; since = t } var n = Math.floor((t - since) * (p === 'wind' || p === 'lean' || p === 'gone' ? 8 : 4)); return p === 'gone' ? Math.min(3, n) : n & 3 }

    function say(k) { if (k !== told) { told = k; post({ say: k }) } }
    function tap() {
      if (land >= 0 || cut > 0) return
      winding = 0.22; taps.push(t); while (taps.length && t - taps[0] > 1) taps.shift()
      var near = Math.abs(((beat + 0.5) % 1) - 0.5) < 0.2, room = Math.max(0, 0.95 - shown), gain = mood === 'turn' ? 0.034 : mood === 'run' ? 0.006 : near ? 0.03 : 0.015
      extra += gain * room; T += mood === 'run' ? 0.3 : mood === 'turn' ? 0.045 : near ? 0.07 : 0.15; if (mood === 'turn') slack = 0
      if (taps.length > 9) T += 0.12
      if (near && mood === 'calm') for (var i = 0; i < 3; i++) bits.push({ x: fish.x, y: fish.y - 4, u: (rnd() - 0.5) * 14, v: -14 - rnd() * 10, c: '#8fb0d0', l: 0.7, up: 1 })
      if (T > 1.02) { cut = 1.9; T = 0; extra = 0; splash(fish.x, top(fish.x), 6, 30); say('cut'); post({ buzz: 40 }) } else post({ buzz: near ? 12 : 6 })
    }
    function step(d) {
      t += d; real += (want - real) * (1 - Math.exp(-3 * d)); beat += d * (0.95 + 0.15 * Math.sin(t * 0.37)); winding = Math.max(0, winding - d); shake = Math.max(0, shake - d * 0.8)
      if (cut > 0) { cut -= d; fish.dx -= 90 * d; fish.dy += 20 * d; if (cut <= 0) { kind = KINDS[(rnd() * KINDS.length) | 0]; need(); fish.dx = -40; fish.dy = 14; mood = 'calm'; left = 2; say(''); splash(fish.x, top(fish.x), 5, 26) } }
      else if (land < 0) {
        left -= d
        if (left <= 0) { var r = rnd(); if (mood !== 'calm') { mood = 'calm'; left = 1.6 + rnd() * 2.4 } else if (r < 0.6) { mood = 'run'; left = 1 + rnd() * 1.3; shake = 1; splash(fish.x, top(fish.x), 5, 30) } else { mood = 'turn'; left = 1.5 + rnd() * 1.1; slack = 0 } }
        T += ((mood === 'run' ? 0.52 : mood === 'turn' ? 0.02 : 0.24) - T) * (1 - Math.exp(-1.7 * d))
        if (mood === 'turn' && (slack += d) > 1.3) { extra *= 1 - 0.5 * d }
        fish.dx += ((mood === 'run' ? -34 : mood === 'turn' ? 16 : Math.sin(t * 0.9) * 7) - fish.dx) * (1 - Math.exp(-(mood === 'run' ? 2.6 : 1.5) * d)); fish.dy += ((mood === 'run' ? 13 : Math.sin(t * 1.3) * 4) - fish.dy) * (1 - Math.exp(-1.6 * d)); fish.face = mood === 'run' ? -1 : 1
        if (played) say(mood === 'run' ? 'run' : mood === 'turn' ? 'turn' : 'calm'); else if (t > 2.2) say('how')
      }
      // 借来的那一截：真的进度越近，借的越少；线从不倒着变长，除非断了
      extra *= 1 - 0.012 * d; var goal = land >= 0 ? 1 : Math.max(real * 0.97, Math.min(0.95, real + extra)); shown += (goal - shown) * (1 - Math.exp(-(goal < shown ? 1.2 : 2.6) * d))
      cam -= d * (4 + 26 * T + (mood === 'run' ? 16 : 0))
      var bx = W * 0.75, k = ease(clamp(shown, 0, 1)), wantX = lerp(W * 0.07, bx - 40, k) + fish.dx, wantY = lerp(H * 0.9, S + 26, k) + fish.dy
      if (land < 0) { fish.x = cut > 0 ? fish.x - 70 * d : lerp(fish.x || wantX, wantX, 1 - Math.exp(-5 * d)); fish.y = clamp(cut > 0 ? fish.y + 12 * d : lerp(fish.y || wantY, wantY, 1 - Math.exp(-5 * d)), S + 14, H - 10); if (done && cut <= 0 && shown > 0.9) { land = 0; fish.lx = fish.x; fish.ly = fish.y; T = 0.8; say(''); }
        if (done && cut <= 0) { real = 1; want = 1 } }
      else {
        var was = land; land += d / 1.05
        if (was < 0.18 && land >= 0.18) { splash(lerp(fish.lx, bx, 0.18), S, 16, 62); shake = 1.6; post({ buzz: 25 }) }
        var q = Math.min(1, land / 0.75); fish.x = lerp(fish.lx, bx - 3, q); fish.y = lerp(fish.ly, S - 9, q) - Math.sin(q * Math.PI) * 58; if (was < 0.75 && land >= 0.75) { shake = 2.2; splash(bx - 24, S, 7, 26); post({ buzz: 60 }); post({ landed: kind }) }
        T = Math.max(0, T - d)
      }
      for (var i = bits.length - 1; i >= 0; i--) { var b = bits[i]; b.l -= d; b.x += b.u * d; b.y += b.v * d; if (!b.up) b.v += 95 * d; if (b.l <= 0 || (!b.up && b.v > 0 && b.y > top(clamp(b.x, 0, W - 1)))) bits.splice(i, 1) }
    }
    function draw() {
      g.drawImage(bg, 0, 0); water()
      var bx = Math.round(W * 0.75), by = Math.round((top(bx - 18) + top(bx) * 2 + top(bx + 18)) / 4) + (land > 0.75 && land < 0.95 ? 2 : 0), nod = cut > 0 ? 0 : Math.max(0, 1 - Math.abs(((beat + 0.5) % 1) - 0.5) * 6)
      // 船头朝左：船跟着鱼走
      var pn = stand(), dx = bx - 56 + 23, dy = by - 58 + 14, man = art[pose]
      if (man) g.drawImage(man, pn * 56, 0, 56, 40, dx, dy, 56, 40)
      if (art.boat) { g.save(); g.translate(bx + 56, by - 58); g.scale(-1, 1); g.drawImage(art.boat, ((t * 4) & 7) * 112, 0, 112, 72, 0, 0, 112, 72); g.restore() }
      for (var i = bx - 26; i < bx + 27; i++) { var y = top(i); if (y > by - 3) px(i, Math.max(y, by + 1), hex(O.top[0]), 1, 4) }
      if (mood === 'run' && land < 0 && cut <= 0) for (i = 0; i < 7; i++) px(bx - 25 - i - ((t * 20 + i * 3) % 5), by - ((i * 7 + (t * 12 | 0)) % 3), '#e8ecee')
      var tip = TIP[pose] && TIP[pose][pn] || [10, 12], tx = dx + tip[0], ty = dy + tip[1] + Math.round(nod * 1.4), i, p
      var small = shown < 0.52, F = art[small ? 'f32' : 'f64'], fw = small ? 48 : 80, fh = small ? 32 : 56, mouth = small ? 15 : 31
      if (cut <= 0 && land < 0.7) {
        var ex = fish.x + fish.face * mouth * (land >= 0 ? 0.4 : 1), ey = fish.y, sag = land >= 0 ? 0 : (1 - clamp(T * 1.5, 0, 1)) * 20 + (mood === 'turn' ? 14 : 0), hot = clamp((T - 0.5) / 0.45, 0, 1), c = hex(mix(0xe8e5e2, 0xe93024, hot)), ax = tx, ay = ty, N = 14
        for (i = 1; i <= N; i++) { p = i / N; var nx = lerp(tx, ex, p), ny = lerp(ty, ey, p) + Math.sin(p * Math.PI) * sag + (hot > 0.4 ? Math.sin(p * 40 + t * 60) * hot * 0.9 : 0); if (ey > ty) ny = Math.min(ny, ey); dots(ax, ay, nx, ny, (ay + ny) / 2 > S + 2 ? hex(mix(mix(0xe8e5e2, 0xe93024, hot), O.sea[1], 0.42 - hot * 0.3)) : c); ax = nx; ay = ny }
      } else if (cut > 1.3 && land < 0) for (i = 0; i < 9; i++) px(tx - i * 2, ty + Math.sin(i * 1.3 + t * 20) * 3 + i, '#e8e5e2')
      // 上了船：抱在怀里的就是刚才那条
      if (land >= 0.8 && art.f32) g.drawImage(art.f32, ((t * 14) & 7) * 48, 0, 48, 32, dx + 28 - 24, dy + 28 - 16 + Math.round(Math.abs(Math.sin(t * 17)) * -2), 48, 32)
      if (F && land < 0.8) { g.save(); g.translate(Math.round(fish.x), Math.round(fish.y)); if (fish.face < 0) g.scale(-1, 1); if (land >= 0) g.rotate(land < 0.75 ? lerp(-0.9, 0.5, land / 0.75) : 0.12 * Math.sin(t * 34) * Math.max(0, 1.6 - land)); g.drawImage(F, ((t * (mood === 'run' ? 16 : 8)) & 7) * fw, 0, fw, fh, -fw / 2, -fh / 2, fw, fh); g.restore() }
      for (i = 0; i < bits.length; i++) px(bits[i].x, bits[i].y, bits[i].c)
    }
    var done = false, played = false
    function need() { load('f32', 'f-' + kind + '-32.png'); load('f64', 'f-' + kind + '-64.png') }
    var next = typeof requestAnimationFrame === 'function' ? function (f) { return requestAnimationFrame(f) } : function (f) { return setTimeout(function () { f(performance.now()) }, 33) }
    function loop(now) { if (!on) return; next(loop); if (now - last < 30) return; var d = Math.min(0.1, (now - last) / 1000 || 0.03); last = now; step(calm ? d * 0.7 : d); draw(); post({ st: [performance.timeOrigin + performance.now(), real, shown, T, cut, land] }) }
    function size(w, h) { W = w; H = h; S = Math.round(H * 0.44); cv.width = W; cv.height = H; g.imageSmoothingEnabled = false; var keep = seed; paint(); seed = keep }
    return function (m) {
      if (m.canvas) { cv = m.canvas; g = cv.getContext('2d'); base = m.base; calm = m.calm; seed = m.seed; for (var i = 0; i < 5; i++) rnd(); load('boat', (O = HOUR[m.hour] || O).boat ? 'boat-day.png' : 'boat.png'); POSE.forEach(function (p) { load(p, 'c-' + p + '.png') }) }
      if (m.w) size(m.w, m.h)
      if (m.start) { kind = KINDS[(rnd() * KINDS.length) | 0]; need(); real = want = extra = shown = 0; T = 0.2; mood = 'calm'; left = 2.4; cut = 0; land = -1; done = false; fish.x = 0; fish.dx = -30; told = ''; bits = []; played = false; t = rnd() * 40; if (!on) { on = true; last = 0; next(loop) } }
      if (m.p !== undefined) want = Math.max(want, m.p)
      if (m.tap && on) { played = true; tap() }
      if (m.done) { done = true; want = 1; extra = Math.max(extra, 1) ; left = Math.max(left, 9); mood = 'calm' }
      if (m.stop) on = false
    }
  }
  if (typeof document === 'undefined') { var run = core(function (m) { postMessage(m) }); onmessage = function (e) { run(e.data) }; return }

  // ———— 页面这头：画布、按键、几个字 ————
  var me = document.currentScript, src = me ? me.src : './load/play.js', en = window.tidingsLang === 'en', box, canvas, line, hint, send, playing = false, since = 0, after = null, S0 = 2
  var SAY = en
    ? { how: 'Tap or press Space to reel', calm: 'Reel as the rod nods', run: 'It runs. Let go', turn: 'It turns. Reel fast', cut: 'The line parted' }
    : { how: '点一下，或按空格，收线', calm: '竿头一点，收一把', run: '它跑了，松手', turn: '它回头了，快收', cut: '线断了' }
  function h0() { return Math.min(innerHeight, innerWidth) }
  function px() { var w = innerWidth, h = innerHeight, s = Math.max(2, Math.round(Math.min(h / 176, w / 230))); S0 = s; return { w: Math.ceil(w / s), h: Math.ceil(h / s) } }
  function fit() { var q = px(); canvas.style.width = q.w * S0 + 'px'; canvas.style.height = q.h * S0 + 'px'; box.style.setProperty('--tx', Math.max(h0() < 500 ? 1.5 : 1, Math.round(S0 * 0.55))); return q }
  function hear(m) {
    if (m.st) return window.onState && window.onState(m.st)
    if ('say' in m) { hint.textContent = SAY[m.say] || ''; hint.className = m.say }
    if (m.buzz && playing && navigator.vibrate) try { navigator.vibrate(m.buzz) } catch (e) {}
    if (m.landed) setTimeout(function () { after && leave() }, 420)
  }
  function leave() { var f = after; after = null; playing = false; box.classList.add('gone'); f && f(); setTimeout(function () { if (!playing) { box.style.display = 'none'; send({ stop: 1 }) } }, 900) }
  function press(e) {
    if (!playing) return
    if (e.type === 'keydown' && !/^(Space|Enter|KeyE)$/.test(e.code)) return
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) send({ tap: 1 })
  }
  function hour() { var q = /[?&]sky=(\w+)/.exec(location.search), h = new Date().getHours(); return q ? q[1] : h < 5 ? 'night' : h < 8 ? 'dawn' : h < 16 ? 'day' : h < 20 ? 'dusk' : 'night' }
  function make() {
    box = document.createElement('div'); box.id = 'play'; canvas = document.createElement('canvas'); line = document.createElement('p'); hint = document.createElement('p'); line.id = 'play-line'; hint.setAttribute('aria-hidden', 'true')
    line.textContent = en ? 'The sea never returns mail. It only takes longer.' : '大海从不退信，只是送得慢。'
    box.className = hour(); box.append(canvas, line, hint); document.body.appendChild(box)
    var q = fit(), first = { base: new URL('../', src).href, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, seed: 1 + Math.floor(Math.random() * 2e9), w: q.w, h: q.h, hour: hour() }
    try { var w = new Worker(src), c = canvas.transferControlToOffscreen(); w.onmessage = function (e) { hear(e.data) }; send = function (m, t) { w.postMessage(m, t || []) }; first.canvas = c; send(first, [c]) } catch (e) { var r = core(hear); send = function (m) { r(m) }; first.canvas = canvas; send(first) }
    addEventListener('resize', function () { var q = fit(); send(q) })
    ;['pointerdown', 'keydown'].forEach(function (k) { addEventListener(k, press, { capture: true, passive: false }) })
  }
  window.Play = {
    start: function () { if (playing && !after) return; if (!box) make(); else if (box.style.display) { box.style.display = ''; box.classList.add('gone'); box.offsetWidth } box.classList.remove('gone'); hint.textContent = ''; hint.className = ''; playing = true; since = performance.now(); after = null; send({ start: 1 }) },
    progress: function (p) { playing && send({ p: p }) },
    // 很短的一次载入不值得等鱼跳上来
    finish: function (f) { if (!playing) return f && f(); after = f || function () {}; var mine = after; if (performance.now() - since < 2500) return leave(); send({ done: 1 }); setTimeout(function () { after === mine && leave() }, 6000) },
  }
  window.Play.start()
})()
