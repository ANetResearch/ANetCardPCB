// Pages of the ANet Card firmware 0.6.2, redrawn on a canvas for films and pictures.
// Positions, sizes, colours and wording follow firmware/main (look.h, social.cc, card.cc) of the ANetCard repository:
// 320 x 172 px, Inter for Latin, Noto Sans CJK SC for Chinese, Lucide icons. Only the content of the messages is ours.
// Every page is a pure function of its options, so that a film can ask for any moment.
export const W = 320, H = 172;
export const C = { bg: '#000', card: '#101216', secondary: '#1A1D23', border: '#23262D', fg: '#F7F8FB', muted: '#9AA0A8', faint: '#5F646B', primary: '#E60000', logo: '#E93024' };

// name: [latin px, weight, italic, cjk px, tracking em]
const F = {
  title: [17, 600, 0, 15, 0], ui: [14, 500, 0, 12, 0], small: [11, 500, 0, 10, 0], big: [24, 700, 0, 20, 0], clock: [54, 600, 0, 48, 0],
  hero: [26, 900, 1, 24, 0.04], caps: [10, 900, 1, 10, 0.09], read: [18, 500, 0, 20, 0], pager: [25, 560, 0, 28, 0],
};
const ASC = 0.96875, DESC = 0.2412;
const isCJK = c => /[\u2E80-\u9FFF\u3000-\u303F\uFF00-\uFFEF\u2018-\u201D\u2026\u00B7]/.test(c);
const line = f => { const [l, , , c] = F[f]; return f === 'read' ? 26 : f === 'pager' ? 34 : Math.max(Math.ceil(l * (ASC + DESC)), c + 4); };
const cssFont = (f, cjk) => { const [l, w, i, c] = F[f]; return cjk ? `${w >= 600 ? 700 : 400} ${c}px "Noto Sans CJK SC"` : `${i ? 'italic ' : ''}${w} ${l}px Inter`; };

function runs(s, zh) {
  const out = [];
  for (const ch of s) {
    // the quotation marks, dots and middle dots belong to the script around them
    const k = isCJK(ch) && !(/[\u2018-\u201D\u2026\u00B7]/.test(ch) && !zh);
    if (out.length && out[out.length - 1][0] === k) out[out.length - 1][1] += ch; else out.push([k, ch]);
  }
  return out;
}
const hasZh = s => /[\u4E00-\u9FFF]/.test(s);

export class Screen {
  constructor(ctx) { this.g = ctx; this.icons = {}; }
  clear() { const g = this.g; g.fillStyle = C.bg; g.fillRect(0, 0, W, H); }
  width(f, s) {
    const g = this.g; let w = 0; const zh = hasZh(s);
    for (const [k, t] of runs(s, zh)) { g.font = cssFont(f, k); g.letterSpacing = (F[f][4] * F[f][0]) + 'px'; w += g.measureText(t).width; }
    return w;
  }
  text(f, x, y, s, col = C.fg, a = 1) {      // y is the top of the line box, as in gfx::Text
    const g = this.g, zh = hasZh(s); g.save(); g.globalAlpha *= a; g.fillStyle = col; g.textBaseline = 'alphabetic';
    const base = y + (line(f) - F[f][0] * (ASC + DESC)) / 2 + F[f][0] * ASC;
    for (const [k, t] of runs(s, zh)) {
      g.font = cssFont(f, k); g.letterSpacing = (F[f][4] * F[f][0]) + 'px'; g.fontVariantNumeric = 'tabular-nums';
      g.fillText(t, x, base + (k ? 0.4 : 0)); x += g.measureText(t).width;
    }
    g.restore(); return x;
  }
  right(f, x, y, s, col, a) { this.text(f, x - this.width(f, s), y, s, col, a); }
  center(f, x, y, s, col, a) { this.text(f, x - this.width(f, s) / 2, y, s, col, a); }
  wrap(f, w, s) {
    const out = []; let cur = '';
    const parts = hasZh(s) ? [...s] : s.split(/(?<= )/);
    for (const p of parts) {
      if (p === '\n') { out.push(cur); cur = ''; continue; }
      if (cur && this.width(f, (cur + p).trimEnd()) > w && !/^[，。、；：？！”）]/.test(p)) { out.push(cur.trimEnd()); cur = p.trimStart(); } else cur += p;
    }
    if (cur) out.push(cur); return out;
  }
  round(x, y, w, h, r, fill, stroke) {
    const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.beginPath(); g.roundRect(x + .5, y + .5, w - 1, h - 1, r - .5); g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); }
  }
  disc(x, y, r, col) { const g = this.g; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); }
  ring(x, y, r, col, a = 1, lw = 1.2) { const g = this.g; g.save(); g.globalAlpha *= a; g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = col; g.lineWidth = lw; g.stroke(); g.restore(); }
  icon(name, x, y, s, col = C.fg, a = 1) {
    const im = this.icons[name]; if (!im) return; const g = this.g, k = 8;
    const c = new OffscreenCanvas(s * k, s * k), q = c.getContext('2d'); q.drawImage(im, 0, 0, s * k, s * k); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, s * k, s * k);
    g.save(); g.globalAlpha *= a; g.drawImage(c, x, y, s, s); g.restore();
  }
  picture(name, x, y, w, h, a = 1) { const im = this.icons[name]; if (!im) return; const g = this.g; g.save(); g.globalAlpha *= a; g.drawImage(im, x, y, w, h); g.restore(); }
  pill(x, y, s, kind = 'secondary') {
    const w = this.width('small', s) + 14;
    this.round(x, y, w, 20, 10, kind === 'outline' ? C.bg : kind === 'primary' ? C.primary : C.secondary, kind === 'outline' ? C.border : null);
    this.text('small', x + 7, y + (20 - line('small')) / 2, s, kind === 'primary' ? '#fff' : C.fg); return w;
  }
  agentMark(x, y, s) { this.disc(x + s / 2, y + s / 2, s / 2, C.secondary); const i = s * 2 / 3; this.icon('bot', x + (s - i) / 2, y + (s - i) / 2, i); }
  avatar(x, y, s, key = 'smiley') { this.picture(key, x, y, s, s * 1210 / 1194); }

  // ---- pages -------------------------------------------------------------------------------------------------
  // Boot picture: the lockup of the firmware.
  boot(o = {}) { this.clear(); this.picture('boot', 0, 0, W, H, o.alpha ?? 1); }

  lock({ time = '21:47', date = '', icons = [], face = 'smiley', drift = 0 }) {
    this.clear();
    this.picture(face, 22 + 5 * Math.sin(drift * .7), 48 + 4 * Math.sin(drift * 1.05 + 1), 76, 77);
    let h = 46 + (date ? 32 : 0) + (icons.length ? 38 : 0), y = (H - h) / 2;
    this.text('clock', 129, y - 12, time); y += 46;
    if (date) { this.text('ui', 132, y + 6 + (26 - line('ui')) / 2, date, C.muted); y += 32; }
    icons.forEach(([n, c], i) => { this.icon(n, 134 + i * 34, y + 16, 22); if (c) { const s = String(c), w = Math.max(14, this.width('caps', s) + 7); this.round(134 + i * 34 + 13, y + 11, w, 14, 7, C.primary); this.text('small', 134 + i * 34 + 13 + (w - this.width('small', s)) / 2, y + 11.2, s, '#fff'); } });
  }

  // A request for a decision (social.cc, ApprovalPage). The option that denies has the focus first.
  approval({ lang = 'zh', agent = '构建助手', left = '4:52', risk = 1, summary = '', options = [], focus = 0, alpha = 1 }) {
    this.clear(); const g = this.g; g.save(); g.globalAlpha = alpha;
    const T = (e, z) => lang === 'zh' ? z : e;
    this.agentMark(12, 4, 22);
    this.text('ui', 42, 6, agent); this.right('ui', W - 12, 6, left, C.muted);
    const lab = T('Approval request', '待确认请求'); this.text('small', 12, 36, lab, C.muted);
    this.pill(12 + this.width('small', lab) + 8, 33, [T('Low risk', '低风险'), T('Medium risk', '中风险'), T('High risk', '高风险')][risk], 'outline');
    const ls = this.wrap('read', W - 24, summary); const f = ls.length <= 2 ? 'read' : 'ui';
    (f === 'read' ? ls : this.wrap('ui', W - 24, summary)).slice(0, 3).forEach((l, i) => this.text(f, 12, 58 + i * (f === 'read' ? 23 : 17), l));
    const n = options.length, w = Math.floor((W - 24 - (n - 1) * 8) / n);
    options.forEach((t, i) => {
      const x = 12 + i * (w + 8), on = i === focus;
      this.round(x, 118, w, 28, 8, on ? C.fg : C.bg, on ? null : C.border);
      this.center('read', x + w / 2, 119.5, t, on ? C.bg : C.fg);
    });
    this.center('small', W / 2, 153, T('A Confirm · B Later', 'A 确认 · B 稍后'), C.faint);
    g.restore();
  }

  // The notice of ui.cc (DrawToast): it rises from the lower edge; t = 0..1.
  toast(s, t = 1) {
    const w = Math.min(W - 24, this.width('ui', s) + 28), y = H + 2 - 34 * t;
    this.round((W - w) / 2, y, w, 26, 8, C.card, C.border); this.center('ui', W / 2, y + (26 - line('ui')) / 2, s);
  }

  // Conversation with a contact (ConversationPage). rows: {out, voice, played, text, state}
  chat({ lang = 'zh', name = '', face = 'smiley', rows = [], select = -1, hint = '', fresh = -1, e = 1, scroll = null }) {
    this.clear(); const g = this.g;
    let y = 0; const boxes = rows.map(r => {
      const tw = 206, ls = r.text ? this.wrap('read', tw, r.text) : [], vw = r.voice ? 24 + 14 * 5 + 8 + 30 : 0;
      const w = Math.max(vw, ...ls.map(l => this.width('read', l)), 20) + 20, h = 12 + (r.voice ? 24 : 0) + (r.voice && ls.length ? 4 : 0) + ls.length * 23;
      const b = { ...r, ls, w, h, y, x: r.out ? W - 12 - w : 12 }; y += h + (r.state ? 14 : 0) + 8; return b;
    });
    const view = 118, full = y - 8, off = 30 + (full > view ? view - full : 0) + (scroll ?? 0); boxes.forEach(b => { b.y += off; });
    g.save(); g.beginPath(); g.rect(0, 30, W, 120); g.clip();
    boxes.forEach((b, i) => {
      const a = i === fresh ? e : 1, yy = b.y + (i === fresh ? (1 - e) * 8 : 0); g.save(); g.globalAlpha = a;
      if (i === select) this.round(b.x - 3, yy - 3, b.w + 6, b.h + 6, 13, null, C.muted);
      this.round(b.x, yy, b.w, b.h, 10, b.out ? C.secondary : C.card, b.out ? null : C.border);
      let ty = yy + 6;
      if (b.voice) { this.voiceRow(b, b.x + 10, ty); ty += 28; }
      b.ls.forEach((l, k) => this.text('read', b.x + 10, ty - 1 + k * 23, l, b.voice ? C.muted : C.fg));
      if (b.state) this.right('small', b.x + b.w - 2, yy + b.h + 1, b.state, C.faint);
      g.restore();
    });
    g.restore();
    g.fillStyle = C.bg; g.fillRect(0, 0, W, 30);
    this.avatar(12, 4, 22, face); this.text('ui', 42, 6, name);
    if (hint) this.center('small', W / 2, 153, hint, C.faint);
  }
  voiceRow(b, x, y) {
    const cy = y + 12, live = b.played != null; this.icon('play', x, cy - 8, 16, live ? C.fg : C.muted);
    let h = 2166136261; for (const c of (b.id || 'anet')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    for (let k = 0; k < 14; k++) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const bh = 4 + ((h >>> 16) % 13); this.round(x + 24 + k * 5, cy - bh / 2, 3, bh, 1, live ? ((k + .5) / 14 <= b.played ? C.fg : C.faint) : C.muted); }
    this.text('small', x + 24 + 70 + 8, cy - line('small') / 2, b.voice, C.muted);
  }

  // Holding A in a conversation: the voice moves the rings.
  talk({ lang = 'zh', clock = 0, level = .5, time = '0:03' }) {
    this.clear(); const cx = W / 2, cy = 80;
    for (let k = 0; k < 3; k++) { const f = (clock * .9 + k / 3) % 1; this.ring(cx, cy, 24 + f * (30 + 18 * level), C.fg, (1 - f) * (.25 + .6 * level)); }
    this.disc(cx, cy, 21, C.fg); this.icon('mic', cx - 11, cy - 11, 22, '#000');
    this.center('ui', cx, 120, time); this.center('small', cx, 150, lang === 'zh' ? '松开发送 · B 取消' : 'Release to send · B Cancel', C.faint);
  }

  // Record page (CapturePage)
  capture({ lang = 'zh', time = '00:42', on = true, level = .6, parts = 1, marks = 0, speech = 38, focus = 1 }) {
    this.clear(); const zh = lang === 'zh';
    this.text('title', 12, 7, zh ? '记录' : 'Record'); this.right('small', W - 14, 11, zh ? '保存到 TF 卡' : 'Saved to the TF card', C.muted);
    const w = this.width('clock', time); this.text('clock', (W - w) / 2 + 10, 34 - 8, time, on ? '#fff' : '#6F747A');
    if (on) this.disc((W - w) / 2 - 8, 60, 6, '#E93024');
    this.center('small', W / 2, 92, zh ? `片段 ${parts} · 标记 ${marks} · 说话 ${speech} 秒` : `Parts ${parts} · Marks ${marks} · Speech ${speech} s`, C.muted);
    this.round(80, 112, 160, 4, 2, '#2A2D33'); this.round(80, 112, Math.max(4, 160 * level), 4, 2, '#fff');
    [zh ? '标记' : 'Mark', zh ? '结束' : 'Stop'].forEach((t, i) => { const x = i ? 166 : 40; this.round(x, 126, 114, 36, 12, i === focus ? C.fg : C.card, i === focus ? null : C.border); this.center('ui', x + 57, 126 + (36 - line('ui')) / 2, t, i === focus ? C.bg : C.fg); });
  }

  // Adding a contact in person: the same four digits on both cards (AddContactPage, kFound).
  contact({ lang = 'zh', name = '', card = '8FB4', code = '7316', sound = true }) {
    this.clear(); const zh = lang === 'zh', cx = W / 2;
    this.text('title', 12, 7, zh ? '碰一碰添加' : 'Tap to add');
    this.center('ui', cx, 50, zh ? '添加为好友？' : 'Add as friend?', '#fff'); this.center('ui', cx, 74, zh ? `${name} · 卡片 ${card}` : `${name} · Card ${card}`, '#fff');
    this.center('big', cx, 98, code);
    this.center('small', cx, 132, sound ? (zh ? '已以声波确认两张卡片在一起' : 'Confirmed by sound: the cards are together') : (zh ? '请核对两张卡片显示相同的号码' : 'Check that both cards show this code'), '#6F747A');
    this.text('small', 12, 153, zh ? 'A 添加' : 'A Add', C.faint); this.right('small', W - 12, 153, zh ? 'B 取消' : 'B Cancel', C.faint);
  }

  // Header of the large-type pages (pager.cc): dot, title, note at the right, hairline.
  head(title, meta = '', dot = C.fg, live = false, clock = 0) {
    const p = live ? .5 + .5 * Math.sin(clock * 2 * Math.PI / 1.2) : 1; const g = this.g; g.save(); g.globalAlpha *= live ? .6 + .4 * p : 1; this.disc(15, 15, live ? 4 + p * 2 : 5, dot); g.restore();
    this.text('title', 28, 5, title, '#fff'); if (meta) this.right('small', W - 10, 10, meta, '#A1A5AA');
    this.g.fillStyle = C.border; this.g.fillRect(0, 31, W, 1);
  }
  body(text, first = 0, lines = 4) {
    const g = this.g, ls = this.wrap('pager', W - 24, text); g.save(); g.beginPath(); g.rect(10, 36, W - 20, lines * 33 + 2); g.clip();
    ls.forEach((l, i) => this.text('pager', 12, 38 + (i - first) * 33 - 1, l, '#fff')); g.restore(); return ls.length;
  }

  // A finished recording: title, date and length, summary with to-dos (rec_page.cc, DetailPage)
  record({ lang = 'zh', title = '', meta = '', summary = '', first = 0 }) {
    this.clear(); this.head(title, meta); this.body(summary, first, 3); const zh = lang === 'zh';
    this.text('small', 12, 150, zh ? '已整理' : 'Summarized', '#6F747A'); this.right('small', W - 12, 150, zh ? 'A 传到手机' : 'A Send to phone', '#C9CCD1');
  }

  // The card answers a spoken question (card.cc, VoicePage)
  answer({ lang = 'zh', text = '', first = 0, live = true, clock = 0, played = 0 }) {
    this.clear(); const zh = lang === 'zh'; this.head(live ? (zh ? '正在回答' : 'Answering') : (zh ? '回答' : 'Answer'), '', C.fg, live, clock);
    if (played) { this.g.fillStyle = C.muted; this.g.fillRect(0, 31, W * played, 2); }
    const n = this.body(text, first); if (n > 4) { this.g.fillStyle = '#1A1C1F'; this.g.fillRect(W - 4, 38, 2, 132); this.g.fillStyle = '#A1A5AA'; this.g.fillRect(W - 4, 38 + (132 - 528 / n) * first / (n - 4), 2, 528 / n); }
  }

  // Listening and thinking: face, word in display type, guidance, voice line (VoicePage)
  listen({ word = '', hint = '', heard = '', clock = 0, levels = [], thinking = false, face = 'smiley' }) {
    this.clear(); this.picture(face, 22, 48, 76, 77); this.text(this.width('hero', word) <= 184 ? 'hero' : 'big', 124, 30, word);
    if (heard) this.wrap('read', 184, heard).slice(-2).forEach((l, i) => this.text('read', 124, 64 + i * 28, l, C.muted)); else this.text('ui', 124, 68, hint, C.muted);
    for (let i = 0; i < 26; i++) {
      const x = 124 + i * 7; if (x + 3 > W - 12) break; let half = 1, col = C.faint, a = 1;
      if (thinking) { const head = (clock / 1.2 % 1) * 34 - 4, k = Math.max(0, 1 - Math.abs(i - head) / 4); half = 1 + k * 3; if (k > .05) { col = C.fg; a = .35 + .65 * k; } }
      else { const l = levels[i] ?? 0; half = 1 + l * 12; col = l > .12 ? C.fg : C.faint; }
      this.g.save(); this.g.globalAlpha *= a; this.round(x, 136 - half, 3, half * 2 + 1, 1, col); this.g.restore();
    }
  }
}

export async function load(screen, base = './') {
  const im = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('missing ' + u)); i.src = u; });
  const names = ['bot', 'mic', 'play', 'bell', 'message-square', 'list-checks', 'battery-medium', 'wifi', 'alarm-clock', 'users', 'audio-lines'];
  for (const n of names) {
    const s = (await (await fetch(base + 'lucide/' + n + '.svg')).text()).replaceAll('currentColor', '#fff').replace(/width="24"/, 'width="192"').replace(/height="24"/, 'height="192"');
    screen.icons[n] = await im('data:image/svg+xml;utf8,' + encodeURIComponent(s));
  }
  screen.icons.smiley = await im(base + 'smiley.svg'); screen.icons.boot = await im(base + 'boot.png');
  await Promise.all(['500 14px Inter', '600 17px Inter', '700 24px Inter', 'italic 900 26px Inter'].map(f => document.fonts.load(f, 'ANet 0123')));
}
