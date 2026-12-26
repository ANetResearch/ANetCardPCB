#!/usr/bin/env node
// Build of the ANet Card landing page (Node 22, no framework).
//   node build.mjs                 all languages of config.json, for the host of its own (site.origin, base path "/") -> dist/
//   node build.mjs --lang=en       one language (development)
//   node build.mjs --fast          fewer image widths, quicker encoders (development)
//   node build.mjs --draft         without the checks of a release (tests); its pages ask search engines to leave them out
//   node build.mjs --serve[=8080]  build, then serve dist/ under BASE on 127.0.0.1
//   node build.mjs --redirect      the pages for the former address (they lead to the new one) and the copy of the speech files -> dist-redirect/
//   BASE=/some/path/ node build.mjs   another base path (default "/")
//   COPY_DIR=<dir>                 read <lang>.json from another folder (development)
//   POSTER_DIR=<dir>               read poster-*.png and their sidecars from another folder first (development)
//   OUT_DIR=<dir>                  write the page there instead of dist/ (tests)
//   FORM_ENDPOINT=<address>        build with this list service instead of the one in config.json
//   SITE_ORIGIN=<https://name>     build for this host instead of site.origin (server/deploy/publish.sh)
//   FILM_DIR=<dir>                 the web files of the film (default src/assets/film); without them the page has no player
//   MAPS=1                         source maps beside the scripts (smooth.mjs why)
//   SPEECH=off                     release and redirect builds without the speech files (tools/fetch-speech.mjs), which they need otherwise
// The build fails on a missing text key, an unknown (unused) key, a text that is too long for its place, too many visible words,
// or a budget overrun. See README.md.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const { LANGUAGES, ORDER } = await import('./src/languages.mjs');
const REDIRECT = process.argv.includes('--redirect');
const OUT = process.env.OUT_DIR ? path.resolve(process.env.OUT_DIR) : path.join(ROOT, REDIRECT ? 'dist-redirect' : 'dist');
const CACHE = path.join(ROOT, '.cache');
const STUDIO_UI = path.resolve(ROOT, '../studio/ui');
const FONTS = path.join(SRC, 'assets/fonts');

// sharp renders the text of the Open Graph picture with fontconfig: point it at our fonts before it loads.
// Only the static instances (*-og*.ttf) are offered, so that librsvg cannot pick the variable WOFF2.
const ogFonts = path.join(CACHE, 'ogfonts');
fs.rmSync(ogFonts, { recursive: true, force: true });
fs.mkdirSync(ogFonts, { recursive: true });
for (const f of fs.readdirSync(FONTS).filter((f) => /-og(-\w+)?\.ttf$/.test(f))) fs.copyFileSync(path.join(FONTS, f), path.join(ogFonts, f));
const fcFile = path.join(CACHE, 'fonts.conf');
fs.writeFileSync(fcFile, `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><dir>${ogFonts}</dir><cachedir>${path.join(CACHE, 'fc')}</cachedir><include ignore_missing="yes">/etc/fonts/fonts.conf</include></fontconfig>`);
process.env.FONTCONFIG_FILE = fcFile;

const esbuild = await import('esbuild');
const sharp = (await import('sharp')).default;
sharp.concurrency(4);

// ---- arguments -------------------------------------------------------------------------------------
const argv = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true];
}));
// the former address (config.json -> site.former) is the base of its own pages
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
let BASE = process.env.BASE || (REDIRECT ? new URL(cfg.site.former).pathname : '/');
if (!BASE.startsWith('/')) BASE = '/' + BASE;
if (!BASE.endsWith('/')) BASE += '/';
const FAST = !!argv.fast;
if (process.env.FORM_ENDPOINT) cfg.form.endpoint = process.env.FORM_ENDPOINT;
if (process.env.SITE_ORIGIN) cfg.site.origin = process.env.SITE_ORIGIN;
// Every full build is a release build: it refuses the placeholders of config.json and an empty form endpoint, and it keeps the
// record of the consent texts. --draft, --fast and --lang make a build for the workbench.
const RELEASE = !REDIRECT && (!!argv.release || !(argv.draft || FAST || argv.lang));
const COPY_DIR = process.env.COPY_DIR ? path.resolve(process.env.COPY_DIR) : path.join(SRC, 'copy');
// the languages in the order of src/languages.mjs, as far as their texts are there
const ALL = ORDER.filter((l) => fs.existsSync(path.join(COPY_DIR, `${l}.json`)));
const LANGS = argv.lang ? String(argv.lang).split(',') : ALL;
const POSTER_DIR = process.env.POSTER_DIR ? path.resolve(process.env.POSTER_DIR) : null;
const FILM_DIR = path.resolve(process.env.FILM_DIR || path.join(SRC, 'assets/film'));

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);
const t0 = Date.now();

// ---- helpers ---------------------------------------------------------------------------------------
const hash = (buf, n = 10) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, n);
const br = (buf) => zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
const gz = (buf) => zlib.gzipSync(buf, { level: 9 }).length;
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const write = (rel, data) => {
  const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); return f;
};
const exists = (f) => { try { fs.accessSync(f); return true; } catch { return false; } };
const files = new Map(); // dist-relative path -> { bytes, kind }
// Budgets count what travels: gzip for text and models, as the web server sends them (server/deploy/nginx-page.conf), raw for the rest
const note = (rel, buf, kind) => files.set(rel, { size: buf.length, br: /\.(html|css|js|svg|json|xml|txt|mjs|glb)$/.test(rel) ? gz(buf) : buf.length, kind });

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// ---- copy (texts) -----------------------------------------------------------------------------------
function flatten(obj, pre = '', out = {}) {
  if (Array.isArray(obj)) obj.forEach((v, i) => flatten(v, `${pre}${i}.`, out));
  else if (obj && typeof obj === 'object') for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith('_')) continue; // "_note" and the like are comments for the writers
    flatten(v, `${pre}${k}.`, out);
  } else out[pre.slice(0, -1)] = obj;
  return out;
}
// Copy of one language: <lang>.json (main page), meta-<lang>.json (titles, descriptions, 404),
// privacy-<lang>.json (privacy page) and the "pages" of mail-<lang>.json (answers of the list service for plain forms).
// The rest of the mail file belongs to server/ and is not checked here.
const copies = {};
const readJson = (f, label) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { err(`copy: ${label} does not parse: ${e.message}`); return null; } };
for (const lang of LANGS) {
  const f = path.join(COPY_DIR, `${lang}.json`);
  if (!exists(f)) { err(`copy: ${path.relative(ROOT, f)} is missing`); continue; }
  const main = readJson(f, `${lang}.json`);
  if (!main) continue;
  const extra = (name) => { const g = path.join(COPY_DIR, `${name}-${lang}.json`); if (!exists(g)) { err(`copy: ${path.relative(ROOT, g)} is missing`); return null; } return readJson(g, `${name}-${lang}.json`); };
  const meta = extra('meta'), privacy = extra('privacy'), mail = extra('mail');
  copies[lang] = { ...main, meta: meta || {}, privacyPage: privacy || {}, mailPages: mail?.pages || {} };
  // the product is in production: the words of an earlier stage must not come back, in no text of the page, the notices or the mails
  for (const [name, set] of Object.entries({ '': main, 'meta-': meta, 'privacy-': privacy, 'mail-': mail })) for (const [k, s] of Object.entries(flatten(set || {}))) {
    const m = LANGUAGES[lang]?.stale?.exec(String(s));
    if (m) err(`copy ${name}${lang}.json: ${k} speaks of an earlier stage of the product ("${m[0]}")`);
  }
}

// The display of the card speaks the language that src/languages.mjs names for the page (English on the English, French and Spanish ones):
// its texts are read from the copy of that language.
const displays = {};
const displayLeaves = (lang) => (displays[lang] ??= (() => {
  if (copies[lang]) return flatten(copies[lang]);
  const f = path.join(COPY_DIR, `${lang}.json`);
  return exists(f) ? flatten(readJson(f, `${lang}.json`) || {}) : {};
})());

// Placeholders of config.json (company name, address, email) are written "[...]". A preview build shows a neutral
// stand-in in the page's language for the name and the email, and leaves an address that is not filled in out, with the comma
// or the point before it (fill() in makeCtx); a release build fails on them. The address is the same string in every language;
// a line may end after one of its commas and nowhere else (the spaces inside its parts are no-break spaces, "7/F" is .nb).
const isPlaceholder = (v) => typeof v !== 'string' || !v.trim() || /^\[.*\]$/.test(v.trim());
const place = (s) => (!s || isPlaceholder(s) ? '' : s.trim().replace(/(?<!,) /g, '\u00A0')), ADDRESS = place(cfg.company.address), STREET = place(cfg.company.street) || ADDRESS;      // in full in the privacy notice and the mails; the foot names the street
const company = (field, lang) => (isPlaceholder(cfg.company[field]) ? LANGUAGES[lang].standin[field] : cfg.company[field]);
if (RELEASE) {
  for (const f of ['name', 'address', 'email']) if (isPlaceholder(cfg.company[f])) err(`config: company.${f} is a placeholder ("${cfg.company[f]}"); a release build needs the real value`);
  if (!cfg.company.email || !String(cfg.company.email).includes('@')) err('config: company.email must be an address for a release build');
  if (!cfg.form.endpoint) err('config: a release build needs the list service (form.endpoint)');
}

// ---- styles, scripts, fonts (esbuild) ---------------------------------------------------------------
const ASSET_LOADERS = { '.woff2': 'file', '.svg': 'file', '.png': 'file', '.jpg': 'file', '.webp': 'file', '.avif': 'file', '.glb': 'file', '.bin': 'file', '.ktx2': 'file', '.wasm': 'file', '.onnx': 'file', '.data': 'file', '.mp3': 'file' };
const fontFiles = [];
const cssOf = async (entry) => {
  const r = await esbuild.build({
    entryPoints: [path.join(SRC, entry)], bundle: true, minify: true, write: false, metafile: true,
    outdir: OUT, loader: ASSET_LOADERS, assetNames: 'assets/[name]-[hash]', publicPath: BASE, target: ['chrome111', 'safari16.4', 'firefox121'], logLevel: 'silent',
  }).catch((e) => { err(`css: ${entry}: ${e.message}`); return null; });
  let css = '';
  const fonts = [];
  for (const o of r?.outputFiles || []) {
    const rel = path.relative(OUT, o.path).split(path.sep).join('/');
    if (rel.endsWith('.css')) { css = o.text.trim(); continue; }
    write(rel, o.contents); note(rel, Buffer.from(o.contents), 'font');
    if (rel.endsWith('.woff2')) fonts.push(rel);
  }
  return { css, fonts };
};
const { css: CSS, fonts: mainFonts } = await cssOf(REDIRECT ? 'styles/moved.css' : 'styles/index.css');
fontFiles.push(...mainFonts);
// a language may bring a style sheet of its own (languages.mjs, css), with its own fonts
const ownCss = {};
for (const l of REDIRECT ? [] : LANGS) if (LANGUAGES[l].css) ownCss[l] = await cssOf(LANGUAGES[l].css);
const cssFor = (l) => CSS + (ownCss[l]?.css || '');
const fontsFor = (l) => [...fontFiles, ...(ownCss[l]?.fonts || [])];

// ---- the speech files ---------------------------------------------------------------------------------------------
// src/assets/speech/ (fetched by tools/fetch-speech.mjs, not in git) is what the voice function of the first screen loads after the first
// press on A. Every file goes out in pieces of 1 MiB with hashed names, so that a browser can take them from this host and from the
// copies (config.json -> speech.mirrors) at the same time, and as ranges from public hosts of the undivided files (speech.wholes). The page gets
// the list: name -> { size, sha256, pieces }, paths from the base.
const PIECE = 1 << 20;
const speech = { assets: {}, mirrors: cfg.speech?.mirrors || [], wholes: (cfg.speech?.wholes || []).map(({ url, files }) => ({ url, files })) };
const speechHosts = [...speech.mirrors, ...(cfg.speech?.wholes || []).flatMap((w) => w.hosts)];
{
  const dir = path.join(SRC, 'assets/speech');
  const names = exists(dir) ? fs.readdirSync(dir).filter((n) => !/^\.|\.(md|txt)$|^LICEN[CS]E/i.test(n) && fs.statSync(path.join(dir, n)).isFile()).sort() : [];
  for (const n of names) {
    const buf = fs.readFileSync(path.join(dir, n)), ext = path.extname(n), stem = `${path.basename(n, ext)}-${hash(buf, 8)}`;
    const many = buf.length > PIECE;
    const pieces = [];
    for (let i = 0; i * PIECE < buf.length; i++) {
      const rel = `assets/speech/${stem}${many ? `.${String(i).padStart(3, '0')}.bin` : ext}`;
      const part = buf.subarray(i * PIECE, (i + 1) * PIECE);
      write(rel, part); note(rel, part, 'speech'); pieces.push(rel);
    }
    speech.assets[n] = { size: buf.length, sha256: hash(buf, 64), pieces };
  }
  // Without all of them the card would write its examples and nobody would notice: a release and the copy at the former address need every
  // file that tools/fetch-speech.mjs names. SPEECH=off says that this is meant.
  const fetcher = path.join(ROOT, 'tools/fetch-speech.mjs');
  const missing = exists(fetcher) ? [...fs.readFileSync(fetcher, 'utf8').matchAll(/^\s+'([\w-]+\.bin)': \{/gm)].map((m) => m[1]).filter((n) => !speech.assets[n]) : names.length ? [] : ['all files'];
  if (missing.length) {
    speech.assets = {};
    const what = `speech: ${missing.join(', ')} not in src/assets/speech (node tools/fetch-speech.mjs fetches them); the page writes its examples instead of the visitor's words`;
    if ((RELEASE || REDIRECT) && process.env.SPEECH !== 'off') err(`${what}. SPEECH=off builds without them`); else warn(what);
  }
}

// ---- the film files -------------------------------------------------------------------------------------------------
// src/assets/film/ or FILM_DIR (README, "The film"): <name>-<lang>-<16x9|9x16>.mp4 (H.264, plays everywhere) and the same name with .av1.mp4
// (half as large, offered first when it is there). The name is small-things, or what config.json -> film.names says for a language. They go out under hashed names from our own host and, in the same places, from
// the mirrors (config.json -> film.mirrors), which the copy for the former address fills.
const filmFile = (n) => path.join(FILM_DIR, n);
const filmPath = (n, b) => `assets/film/${n.replace(/((?:\.av1)?\.\w+)$/, `-${hash(b, 8)}$1`)}`;
const filmName = (lang) => `${cfg.film?.names?.[lang] ?? 'small-things'}-${lang}`;
const buttonName = (lang) => `real-button-${lang}`;                       // "A real button", the same film in every language
const filmForms = (name, ratio) => [`${name}-${ratio}.av1.mp4`, `${name}-${ratio}.mp4`].filter((n) => exists(filmFile(n)));
const filmMirrors = RELEASE ? cfg.film?.mirrors || [] : [];

// ---- the former address (--redirect) --------------------------------------------------------------------------------
// The page has moved from config.json -> site.former to site.origin. The old address keeps small pages without scripts: the canonical link and
// the refresh name the new one, a key leads there. The speech files and the films go with them: that host is a mirror (speech.mirrors, film.mirrors).
if (REDIRECT) {
  const { moved } = await import(pathToFileURL(path.join(SRC, 'template/small.mjs')).href);
  const home = cfg.site.origin.replace(/\/$/, '') + '/';
  const def = cfg.site.defaultLanguage;
  const plain = (lang) => {
    const leaves = flatten(copies[lang] || {});
    const raw = (k) => { if (!(k in leaves)) err(`copy ${lang}: missing key ${k}`); return String(leaves[k] ?? ''); };
    return { t: (k) => esc(raw(k)), ta: (k) => esc(raw(k)), raw, css: CSS, htmlLang: lang };
  };
  const out = [['index.html', def, home, `${home}${def}/`], ...LANGS.flatMap((l) => [[`${l}/index.html`, l, `${home}${l}/`], [`${l}/privacy/index.html`, l, `${home}${l}/privacy/`]])];
  for (const [rel, lang, target, canonical = target] of out) { const b = Buffer.from(moved(plain(lang), target).replace(`<link rel="canonical" href="${target}">`, `<link rel="canonical" href="${canonical}">`)); write(rel, b); note(rel, b, 'html'); }
  write('assets/fonts/OFL-Inter.txt', fs.readFileSync(path.join(FONTS, 'OFL-Inter.txt')));
  for (const n of LANGS.flatMap((l) => [filmName(l), buttonName(l)]).flatMap((x) => [...filmForms(x, '16x9'), ...filmForms(x, '9x16')])) { const b = fs.readFileSync(filmFile(n)), rel = filmPath(n, b); write(rel, b); note(rel, b, 'video'); }
  for (const w of warnings) console.log(`  warning: ${w}`);
  if (errors.length) { for (const e of errors) console.error(`  error: ${e}`); process.exit(1); }
  const heavy = [...files.values()].filter((f) => f.kind === 'speech').reduce((a, f) => a + f.size, 0), reel = [...files.values()].filter((f) => f.kind === 'video');
  console.log(`pages for ${cfg.site.former}: ${out.length}, each about ${kb(gz(fs.readFileSync(path.join(OUT, 'index.html'))))} gzip, leading to ${home}; speech files ${kb(heavy)}, ${reel.length} film files ${kb(reel.reduce((a, f) => a + f.size, 0))} -> ${path.relative(ROOT, OUT) || OUT}`);
  process.exit(0);
}

// screens.js and its pictures are copied from launch/studio/ui at build time, so the display follows the studio.
const uiCache = path.join(CACHE, 'ui');
fs.rmSync(uiCache, { recursive: true, force: true });
fs.mkdirSync(path.join(uiCache, 'lucide'), { recursive: true });
const ICONS = ['bot', 'mic', 'play', 'bell', 'message-square', 'list-checks', 'battery-medium', 'wifi', 'alarm-clock', 'users', 'audio-lines'];
if (!exists(path.join(STUDIO_UI, 'screens.js'))) err('screens: launch/studio/ui/screens.js is missing');
else {
  fs.copyFileSync(path.join(STUDIO_UI, 'screens.js'), path.join(uiCache, 'screens.js'));
  for (const n of ICONS) fs.copyFileSync(path.join(STUDIO_UI, 'lucide', `${n}.svg`), path.join(uiCache, 'lucide', `${n}.svg`));
  fs.copyFileSync(path.join(STUDIO_UI, 'smiley.svg'), path.join(uiCache, 'smiley.svg'));
  // the same pixels as WebP without loss: half the size of the PNG, and part of the first view
  await sharp(path.join(STUDIO_UI, 'boot.png')).webp({ lossless: true, effort: 6 }).toFile(path.join(uiCache, 'boot.webp'));
  // the signs travel inside the script, not as thirteen files, white and at eight times their size, as the display draws them: all the lucide signs
  // have the same beginning, so only what differs is written down
  const lines = (f) => fs.readFileSync(path.join(uiCache, f), 'utf8').trim().replace(/<!--.*?-->/gs, '').replace(/\s+/g, ' ').replace(/> </g, '><');
  const parts = ICONS.map((n) => [n, ...lines(`lucide/${n}.svg`).match(/^(<svg[^>]*>)(.*)<\/svg>$/s).slice(1)]), heads = parts.map(([, h]) => h.replace(/ class="[^"]*"/, '').replace('currentColor', '#fff').replace(/(width|height)="24"/g, '$1="192"').trim());
  if (new Set(heads).size !== 1) err('signs of the display: the lucide files do not begin alike');
  fs.writeFileSync(path.join(uiCache, 'assets.js'), `import boot from './boot.webp';\nconst url = (svg) => 'data:image/svg+xml,' + encodeURIComponent(svg), sign = (inner) => url(${JSON.stringify(heads[0])} + inner + '</svg>');\n`
    + `export const icons = {\n${parts.map(([n, , inner]) => `  '${n}': sign(${JSON.stringify(inner)}),`).join('\n')}\n};\nexport const smiley = url(${JSON.stringify(lines('smiley.svg'))});\nexport { boot };\n`);
}
const sceneEntry = ['index.js', 'index.mjs', 'main.js'].map((f) => path.join(SRC, 'js/scene', f)).find(exists);
// "./worker.js?worker" is the address of a script of its own (a worker, a worklet), bundled and with a hashed name.
const separate = {
  name: 'anet-worker',
  setup(b) {
    b.onResolve({ filter: /\?worker(-module)?$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.replace(/\?.*$/, '')), namespace: 'worker', pluginData: { module: a.path.endsWith('-module') } }));
    b.onLoad({ filter: /.*/, namespace: 'worker' }, async (a) => {
      const r = await esbuild.build({ entryPoints: [a.path], bundle: true, format: a.pluginData.module ? 'esm' : 'iife', minify: true, write: false, outdir: OUT, assetNames: 'assets/[name]-[hash]', publicPath: BASE,
        loader: ASSET_LOADERS, target: ['es2022'], logLevel: 'silent', legalComments: 'none', define: { 'process.env.NODE_ENV': '"production"' }, plugins: [separate] });
      const own = r.outputFiles.find((o) => o.path.endsWith('.js'));
      for (const o of r.outputFiles) if (o !== own) { const rel = path.relative(OUT, o.path).split(path.sep).join('/'); write(rel, o.contents); note(rel, Buffer.from(o.contents), 'later'); }
      return { contents: own.contents, loader: 'file', watchFiles: [a.path] };
    });
  },
};
const virtual = {
  name: 'anet-virtual',
  setup(b) {
    // "./deck.css?text": a style sheet that comes with its script, small, as a text
    b.onResolve({ filter: /\.css\?text$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.replace(/\?.*$/, '')), namespace: 'css-text' }));
    b.onLoad({ filter: /.*/, namespace: 'css-text' }, async (a) => ({ contents: (await esbuild.transform(fs.readFileSync(a.path, 'utf8'), { loader: 'css', minify: true, target: ['chrome111', 'safari16.4', 'firefox121'] })).code, loader: 'text', watchFiles: [a.path] }));
    b.onResolve({ filter: /^anet:/ }, (a) => {
      if (a.path === 'anet:screens') return { path: path.join(uiCache, 'screens.js') };
      if (a.path === 'anet:ui-assets') return { path: path.join(uiCache, 'assets.js') };
      if (a.path === 'anet:scene') return sceneEntry ? { path: sceneEntry } : { path: 'scene-stub', namespace: 'anet' };
      return null;
    });
    b.onLoad({ filter: /.*/, namespace: 'anet' }, () => ({ contents: 'export const start = null;', loader: 'js' }));
  },
};
const jsRes = await esbuild.build({
  entryPoints: { main: path.join(SRC, 'js/main.js'), form: path.join(SRC, 'js/form.js') }, bundle: true, format: 'esm', splitting: true, minify: true, write: false, metafile: true,
  outdir: OUT, entryNames: 'assets/[name]-[hash]', chunkNames: 'assets/[name]-[hash]', assetNames: 'assets/[name]-[hash]', publicPath: BASE,
  loader: ASSET_LOADERS, target: ['es2022'], plugins: [virtual, separate], logLevel: 'silent', legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' }, sourcemap: process.env.MAPS === '1',
}).catch((e) => { err(`js: ${e.message}`); return null; });
let MAIN = '', FORM = '';
const jsFiles = [];
if (jsRes) for (const o of jsRes.outputFiles) {
  const rel = path.relative(OUT, o.path).split(path.sep).join('/');
  write(rel, o.contents);
  if (rel.endsWith('.map')) continue;
  note(rel, Buffer.from(o.contents), rel.endsWith('.js') ? 'js' : 'asset');
  if (rel.endsWith('.js')) jsFiles.push(rel);
  if (/^assets\/main-[^/]+\.js$/.test(rel)) MAIN = rel;
  if (/^assets\/form-[^/]+\.js$/.test(rel)) FORM = rel;
}
// What comes until the card lives: main.js and the scene, each with what it imports by a statement and the files it names (case, print, the start
// picture of the display). What is fetched on demand (ears, games, shelf, board, change of signs) comes later and is not counted.
const jsMeta = jsRes?.metafile?.outputs || {};
const firstViewJs = new Set();
const walk = (key) => {
  const r = path.relative(OUT, path.resolve(key)).split(path.sep).join('/');
  if (!jsMeta[key] || firstViewJs.has(r)) return;
  if (r.endsWith('.mp3')) return;                      // the sounds come when nothing else is to be done, or with the first press: a budget of their own
  firstViewJs.add(r);
  for (const i of jsMeta[key].imports || []) if (['import-statement', 'file-loader', 'url-token'].includes(i.kind) && !i.external) walk(i.path);
};
const entries = (re) => Object.entries(jsMeta).filter(([, o]) => re.test(o.entryPoint || '')).forEach(([key]) => walk(key));
entries(/js\/main\.js$/);
// What the live card needs beside main.js: named on its <script>, so that all of it can be asked for at once, before the engine has been read (main.js)
const beforeEngine = new Set(firstViewJs);
// chunks that a script imports by a statement are named in the page, or the browser would hear of them only when it has read the script; and the
// words of a display that does not speak English
const alongside = (rel) => { const [key] = Object.keys(jsMeta).filter((k) => path.relative(OUT, path.resolve(k)).split(path.sep).join('/') === rel); return (jsMeta[key]?.imports || []).filter((i) => i.kind === 'import-statement' && !i.external).map((i) => path.relative(OUT, path.resolve(i.path)).split(path.sep).join('/')); };
const tongue = (l) => jsFiles.filter((f) => f.startsWith(`assets/strings-${LANGUAGES[l].display}-`));
if (sceneEntry) entries(/js\/scene\/(index|main)\.m?js$/);
const ENGINE = [...firstViewJs].filter((f) => !beforeEngine.has(f));
const bootRes = await esbuild.build({
  entryPoints: [path.join(SRC, 'js/boot.js')], bundle: true, format: 'iife', minify: true, write: false, target: ['es2017'], logLevel: 'silent',
}).catch((e) => { err(`boot: ${e.message}`); return null; });
const BOOT = bootRes ? bootRes.outputFiles[0].text.trim() : '';

// favicon: the mark, as a small SVG
const { mark, bind } = await import(pathToFileURL(path.join(SRC, 'template/parts.mjs')).href + `?v=${Date.now()}`);
const iconSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg"${mark('').slice(4).replace(' aria-hidden="true" focusable="false"', '')}`);
const iconRel = `assets/icon-${hash(iconSvg)}.svg`;
write(iconRel, iconSvg); note(iconRel, iconSvg, 'asset');
// The icons with a fixed address in the root, for programs that do not read the SVG (tools/icons.mjs makes them)
for (const n of ['favicon.ico', 'apple-touch-icon.png']) { const f = path.join(SRC, 'assets/icons', n); if (exists(f)) { const b = fs.readFileSync(f); write(n, b); note(n, b, 'later'); } else err(`icons: src/assets/icons/${n} is missing (node tools/icons.mjs)`); }

// ---- pictures -------------------------------------------------------------------------------------------
const BODY = {
  cream: { front: '#e6ddcc', rear: '#e6ddcc' }, 'two-tone': { front: '#e6ddcc', rear: '#6c6b72' },
  'lilac-grey': { front: '#b7b0b5', rear: '#b7b0b5' }, smoke: { front: '#8a8785', rear: '#8a8785', clear: true },
};
// The posters: transparent pictures of the card with its shadow, made by tools/posters.mjs. Some come apart: LAYERS names the pictures that lie
// over each other in the frame of the pose (from below); as long as they are not all there, the whole poster stands
const POSES = ['hero', 'gesture', 'asks', 'kindred', 'privacy', 'inside'];
const LAYERS = { inside: ['back', 'board', 'front'], privacy: ['sd'] };
// The photographs that the page shows are named by the copy (life.scenes[].pic), the pages of the booklet by their number (BOOK in the template); other
// files in src/assets/img stay there as alternates
const tplUrl = (f) => pathToFileURL(path.join(SRC, 'template', f)).href + `?v=${Date.now()}`;
const page = await import(tplUrl('page.mjs')).catch((e) => { err(`template page.mjs: ${e.stack}`); return null; });
const PICTURES = [...new Set(Object.values(copies).flatMap((c) => (Array.isArray(c.life?.scenes) ? c.life.scenes : []).map((x) => x.pic)).filter(Boolean))];
const PRINTED = LANGS.flatMap((l) => Array.from({ length: page?.BOOK ?? 0 }, (_, i) => `booklet-${l}-${i + 1}`));
const IMG_DIR = path.join(SRC, 'assets/img');
const imgCache = path.join(CACHE, 'img');
fs.mkdirSync(imgCache, { recursive: true });

function findSource(name) {
  for (const dir of [...(POSTER_DIR && name.startsWith('poster-') ? [POSTER_DIR] : []), IMG_DIR, path.join(IMG_DIR, 'life'), path.join(IMG_DIR, 'booklet')]) for (const ext of ['png', 'jpg', 'jpeg', 'webp']) { const f = path.join(dir, `${name}.${ext}`); if (exists(f)) return f; }
  return null;
}
// The record of generated content. The page says it in words in its foot; the file of every picture with generated people or rooms
// carries it as well: GB 45438-2025 (key AIGC) and the IPTC term for composites with generated parts, the same text as in
// launch/media/index.py. Renderings of the product carry none; the cover of a film keeps the record that its file has.
const generated = (name) => name.startsWith('life-');
const record = (name) => `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" `
  + `xmlns:TC260="http://www.tc260.org.cn/ns/AIGC/1.0/" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" TC260:AIGC='${JSON.stringify({ Label: '1', ContentProducer: 'ANetResearch', ProduceID: name, ReservedCode1: '', ContentPropagator: '', PropagateID: '', ReservedCode2: '' })}' `
  + `Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia"/></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
// exact: the pages of the booklet. Small red letters on cream need full chroma, and thin lines a finer step.
// photo: the photographs of life; at 50 foreheads and the grain of the film become smooth, at 58 they stay, for a third more
// fine: a poster that a live card takes the place of, in the widths of fine screens: at 66 half as many pixels differ from the card as at 52, for 10 to 13 KB more
const PHOTO_Q = 58, FINE = { q: 66, from: 1600 };
async function encode(input, fmt, w, { exact = false, photo = false, fine = false, xmp = null } = {}) {
  const s = sharp(input, { limitInputPixels: 64e6 }).rotate().resize({ width: w, withoutEnlargement: true });
  if (xmp) s.withXmp(xmp);
  if (fmt === 'avif') return s.avif({ quality: exact ? 60 : photo ? PHOTO_Q : fine ? FINE.q : 52, effort: FAST ? 2 : 5, chromaSubsampling: exact ? '4:4:4' : '4:2:0' }).toBuffer();
  return s.webp({ quality: exact ? 86 : photo ? 72 : 74, alphaQuality: 90, effort: FAST ? 2 : 5, smartSubsample: true }).toBuffer();
}
// One record per picture: { width, height, variants: [{ fmt, w, url, bytes }], tone, placeholder }. widths: those of the AVIF; the few browsers that
// do not read it get one WebP, in the last width but one. cut: [ratio, x, y], the part round a point (0..1)
async function processImage(name, input, widths, { placeholder = false, cut = null, toned = false, ...how } = {}) {
  let buf = Buffer.isBuffer(input) ? input : fs.readFileSync(input);
  if (generated(name) && !placeholder) how.xmp = record(name);
  let meta = await sharp(buf).metadata(), area = '';
  if (cut) {
    const [ratio, fx, fy] = cut, w = Math.min(meta.width, Math.round(meta.height * ratio)), h = Math.min(meta.height, Math.round(meta.width / ratio));
    const left = Math.round(Math.min(meta.width - w, Math.max(0, fx * meta.width - w / 2))), top = Math.round(Math.min(meta.height - h, Math.max(0, fy * meta.height - h / 2)));
    area = { left, top, width: w, height: h }; meta = { width: w, height: h };
  }
  const h = hash(buf, 16) + (area ? `-${area.left}x${area.top}x${area.width}x${area.height}` : '');
  const ws = [...new Set(widths.map((w) => Math.min(w, meta.width)))].sort((a, b) => a - b);
  const rec = { name, width: ws[ws.length - 1], height: Math.round(meta.height * ws[ws.length - 1] / meta.width), ar: meta.width / meta.height, variants: [], placeholder, tone: null };
  const file = `${name}${cut ? '-cut' : ''}`, how2 = `${FAST ? 'f' : 'q'}${how.exact ? 'x' : ''}${how.photo ? `p${PHOTO_Q}` : ''}${how.xmp ? 'r' : ''}`;
  const { fine = false, ...plain } = how;
  let part = null;                                          // the cut is made only when a size of it is not in the cache
  for (const [fmt, list] of [['avif', ws], ['webp', [ws.at(-2) ?? ws[0]]]]) for (const w of list) {
    const high = fine && fmt === 'avif' && w > FINE.from, cf = path.join(imgCache, `${file}-${h}-${w}-${how2}${high ? `h${FINE.q}` : ''}.${fmt}`);
    let out;
    if (exists(cf)) out = fs.readFileSync(cf); else { part ??= area ? await sharp(buf).rotate().extract(area).png({ compressionLevel: 1 }).toBuffer() : buf; out = await encode(part, fmt, w, { ...plain, fine: high }); fs.writeFileSync(cf, out); }
    const rel = `assets/img/${file}-${w}-${hash(out, 8)}.${fmt}`;
    write(rel, out); note(rel, out, 'img');
    rec.variants.push({ fmt, w, url: BASE + rel, rel, bytes: out.length });
  }
  // what stands in its place until it has come: the middle colours of its left, middle and right third
  if (toned) {
    const { data, info } = await sharp(buf).rotate().removeAlpha().toColourspace('srgb').resize(3, 1, { fit: 'fill', kernel: 'cubic' }).raw().toBuffer({ resolveWithObject: true });
    rec.tone = [0, 1, 2].map((i) => `#${[0, 1, 2].map((c) => data[i * info.channels + c].toString(16).padStart(2, '0')).join('')}`);
  }
  return rec;
}

// Neutral placeholder for a missing picture: flat greige with a soft falloff, 3:2.
function placeholderPicture() {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="1333" viewBox="0 0 2000 1333">
<defs><radialGradient id="g" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#d6cfc3"/><stop offset="1" stop-color="#bdb5a9"/></radialGradient></defs>
<rect width="2000" height="1333" fill="url(#g)"/></svg>`);
}

// Placeholder poster: a front drawing of the card (E4 outline and key positions), 1600 x 1200, on the ground of the band.
function roundPoly(pts, r) {
  let d = '';
  pts.forEach((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    const u = (q) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); return [dx / l, dy / l]; };
    const ua = u(a), ub = u(b), rr = Array.isArray(r) ? r[i] : r;
    const p1 = [p[0] + ua[0] * rr, p[1] + ua[1] * rr], p2 = [p[0] + ub[0] * rr, p[1] + ub[1] * rr];
    d += `${i ? 'L' : 'M'}${p1[0].toFixed(3)} ${p1[1].toFixed(3)}Q${p[0]} ${p[1]} ${p2[0].toFixed(3)} ${p2[1].toFixed(3)}`;
  });
  return d + 'Z';
}
const bootPng = exists(path.join(STUDIO_UI, 'boot.png')) ? fs.readFileSync(path.join(STUDIO_UI, 'boot.png')).toString('base64') : '';
function cardSvg(colour, { x = 0, y = 0, s = 1, rot = 0, display = 'boot' } = {}) {
  const c = BODY[colour] || BODY.cream;
  const W = 89.2, H = 57.575, Y = (v) => H - v;
  const outline = roundPoly([[11.09, 0], [W, 0], [W, H], [0, H], [0, Y(46.49)]], [2.4, 3.2, 3.2, 3.2, 2.4]);
  const k = { dpad: [17.175, Y(19.313)], a: [79.07, Y(18.638)], b: [67.039, Y(11.977)], sel: [45.562, Y(7.793)], st: [53.538, Y(7.793)] };
  const cross = (cx, cy) => { const h = 10.2, a = 3.7; return roundPoly([[cx - a, cy - h], [cx + a, cy - h], [cx + a, cy - a], [cx + h, cy - a], [cx + h, cy + a], [cx + a, cy + a], [cx + a, cy + h], [cx - a, cy + h], [cx - a, cy + a], [cx - h, cy + a], [cx - h, cy - a], [cx - a, cy - a]], [1.2, 1.2, 0.8, 1.2, 1.2, 0.8, 1.2, 1.2, 0.8, 1.2, 1.2, 0.8]); };
  const ang = Math.atan2(k.a[1] - k.b[1], k.a[0] - k.b[0]) * 180 / Math.PI;
  const len = Math.hypot(k.a[0] - k.b[0], k.a[1] - k.b[1]);
  const mid = [(k.a[0] + k.b[0]) / 2, (k.a[1] + k.b[1]) / 2];
  const disp = [50.175, Y(34.05)];
  const ink = colour === 'smoke' ? '#efece8' : '#67646a';
  const leds = [41.55, 45.55, 49.55, 53.55, 57.55].map((lx) => `<rect x="${lx - 0.8}" y="${Y(19.945) - 0.8}" width="1.6" height="1.6" rx="0.25" fill="#f6f4ef" stroke="#00000022" stroke-width="0.12"/>`).join('');
  const inner = c.clear ? `<g opacity="0.16" fill="#1d1c1f"><rect x="9" y="6" width="72" height="44" rx="2"/></g><g opacity="0.22" fill="#2a2824"><rect x="14" y="9" width="9" height="6"/><rect x="62" y="8" width="12" height="7"/><rect x="26" y="40" width="18" height="6"/></g>` : '';
  const displayImg = display === 'boot' && bootPng ? `<image href="data:image/png;base64,${bootPng}" x="${disp[0] - 16.2}" y="${disp[1] - 8.7}" width="32.4" height="17.4" preserveAspectRatio="xMidYMid slice"/>` : '';
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s}) translate(${-W / 2} ${-H / 2})">
  <path d="${outline}" transform="translate(0 1.1)" fill="${c.rear}"/>
  <path d="${outline}" fill="${c.front}"${c.clear ? ' fill-opacity="0.94"' : ''}/>
  ${inner}
  <path d="${outline}" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="0.25" transform="translate(0 0.12)"/>
  <rect x="${disp[0] - 17.9}" y="${disp[1] - 10.6}" width="35.8" height="21.2" rx="3.4" fill="#85838a"/>
  <rect x="${disp[0] - 16.2}" y="${disp[1] - 8.9}" width="32.4" height="17.8" rx="2" fill="#0c0c0e"/>
  ${displayImg}
  ${leds}
  <rect x="${80.3 - 0.8}" y="${Y(45.8) - 0.8}" width="1.6" height="1.6" rx="0.25" fill="#f6f4ef" stroke="#00000022" stroke-width="0.12"/>
  <circle cx="${k.dpad[0]}" cy="${k.dpad[1]}" r="12.6" fill="#000" fill-opacity="0.035" stroke="#000" stroke-opacity="0.08" stroke-width="0.2"/>
  <path d="${cross(k.dpad[0], k.dpad[1] + 0.5)}" fill="#1f1e23" opacity="0.35"/>
  <path d="${cross(k.dpad[0], k.dpad[1])}" fill="#34333b"/>
  <g transform="translate(${mid[0]} ${mid[1]}) rotate(${ang})"><rect x="${-len / 2 - 6.3}" y="-6.3" width="${len + 12.6}" height="12.6" rx="6.3" fill="#000" fill-opacity="0.04" stroke="#000" stroke-opacity="0.09" stroke-width="0.2"/></g>
  ${['a', 'b'].map((n) => `<circle cx="${k[n][0]}" cy="${k[n][1] + 0.55}" r="4" fill="#5a1630" opacity="0.5"/><circle cx="${k[n][0]}" cy="${k[n][1]}" r="4" fill="#97285a"/><circle cx="${k[n][0]}" cy="${k[n][1] - 0.6}" r="3" fill="#ffffff" fill-opacity="0.06"/>`).join('')}
  ${['sel', 'st'].map((n) => `<rect x="${k[n][0] - 2.7}" y="${k[n][1] - 1.9 + 0.35}" width="5.4" height="3.8" rx="1.9" fill="#55545a" opacity="0.45"/><rect x="${k[n][0] - 2.7}" y="${k[n][1] - 1.9}" width="5.4" height="3.8" rx="1.9" fill="#8c8b90"/>`).join('')}
  <g fill="${ink}" font-family="Inter, sans-serif" font-weight="700" font-style="italic" font-size="1.6" text-anchor="middle">
    <text x="${k.sel[0]}" y="${k.sel[1] + 4.4}">SELECT</text><text x="${k.st[0]}" y="${k.st[1] + 4.4}">START</text>
    <text x="${k.a[0] + 2.2}" y="${k.a[1] + 7.3}" font-size="2.2">A</text><text x="${k.b[0] + 1.6}" y="${k.b[1] + 7.3}" font-size="2.2">B</text></g>
</g>`;
}
// Corners of the display (the 320 x 172 picture) in a placeholder poster, normalised to 0..1, clockwise from top left.
function displayQuad({ x, y, s, rot = 0 }, W = 1600, H = 1200) {
  const cw = 89.2, ch = 57.575, dx = 50.175, dy = 57.575 - 34.05;
  const a = rot * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
  return [[dx - 16.2, dy - 8.7], [dx + 16.2, dy - 8.7], [dx + 16.2, dy + 8.7], [dx - 16.2, dy + 8.7]].flatMap(([px, py]) => {
    const u = (px - cw / 2) * s, v = (py - ch / 2) * s;
    return [(x + u * cos - v * sin) / W, (y + u * sin + v * cos) / H];
  }).map((n) => +n.toFixed(5));
}
const KINDRED_CARDS = [{ x: 500, y: 640, s: 6.6, rot: 5 }, { x: 1100, y: 640, s: 6.6, rot: -5 }];
const SINGLE_CARD = { x: 800, y: 590, s: 12 };
function placeholderPoster(pose) {
  const W = 1600, H = 1200;
  const cards = pose === 'kindred' ? cardSvg('cream', KINDRED_CARDS[0]) + cardSvg('smoke', KINDRED_CARDS[1]) : cardSvg('cream', { ...SINGLE_CARD, display: pose === 'privacy' ? 'off' : 'boot' });
  const shadow = `<ellipse cx="780" cy="${pose === 'kindred' ? 930 : 980}" rx="${pose === 'kindred' ? 640 : 500}" ry="38" fill="#000" opacity="0.16" filter="url(#b)"/>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="26"/></filter></defs>${shadow}${cards}</svg>`);
}

const posterWidths = FAST ? [800, 1600] : [640, 960, 1280, 1600];
// The photographs: the widths that the rows of the wall have on the windows most people use (1280, 1440, 1920 px), with one and two pixels to
// each of the page (template/page.mjs, rows()). On phones they are cut to CUT (width by height).
const photoWidths = FAST ? [570, 1520] : [380, 570, 760, 1140, 1520];
const cutWidths = FAST ? [660] : [420, 660, 840];
const CUT = 0.8;
const pageWidths = [560, 1080];                                           // a page of the booklet: 330 to 520 px wide, with one, two or three pixels to each of the page
const images = {};
const posters = {};
const placeholders = [];
const source = async (name) => {
  const src = findSource(name);
  if (!src) placeholders.push(name);
  return { src, input: src || await sharp(placeholderPicture()).png().toBuffer() };
};
// assets/img/life/photos.json: what the makers of the photographs say about each: { name, focus: [x, y] (0..1), … }
const photos = (() => { const f = path.join(IMG_DIR, 'life/photos.json'); return exists(f) ? Object.fromEntries((readJson(f, 'life/photos.json') || []).map((p) => [p.name, p])) : {}; })();
for (const name of PICTURES) {
  const { src, input } = await source(name), how = { placeholder: !src, photo: true, toned: true }, focus = photos[name]?.focus ?? [0.5, 0.5];
  images[name] = await processImage(name, input, photoWidths, how);
  // for the strip on phones: the upright picture that the photographers made for it (<name>-4x5.jpg); without one, what is seen there of a wider picture
  const own = findSource(`${name}-4x5`);
  if (own) images[name].narrow = await processImage(`${name}-4x5`, own, cutWidths, how);
  else if (images[name].ar > CUT * 1.02) images[name].narrow = await processImage(name, input, cutWidths, { ...how, cut: [CUT, ...focus] });
}
for (const name of PRINTED) { const { src, input } = await source(name); images[name] = await processImage(name, input, src ? pageWidths : [640], { placeholder: !src, exact: true }); }
// what stands on the pages, for the ear: written together with the pictures (launch/posters/booklet, tools/booklet.mjs)
const printed = (() => { const f = path.join(SRC, 'copy/booklet.json'); return exists(f) ? readJson(f, 'copy/booklet.json') ?? {} : {}; })();
// every pose, and what a language has of its own: poster-<pose>-<lang>.png, for displays and prints that carry words
for (const [pose, lang] of POSES.flatMap((p) => ['', ...LANGS].map((l) => [p, l]))) {
  const name = `poster-${pose}${lang ? `-${lang}` : ''}`;
  const src = findSource(name);
  if (!src && lang) continue;
  if (!src) placeholders.push(name);
  // the sidecar poster-<pose>.json: display = where the display is in the picture ([[u,v] x 4], or two such quads), window =
  // the window of the cover glass in the display picture (x0 y0 x1 y1 radius cut, one per display), frame = [x0, y0, x1, y1],
  // the 4:3 frame of the pose in a picture that shows more room around it (left out: the picture is the frame), parts = the points
  // of the six parts of the open view that the names on the page take hold of, in shares of the frame
  const side = src && src.replace(/\.[a-z]+$/, '.json');
  let j = {};
  if (side && exists(side)) try { j = JSON.parse(fs.readFileSync(side, 'utf8')); } catch (e) { err(`pictures: ${name}.json does not parse: ${e.message}`); }
  if (j.frame && j.frame.length !== 4) { err(`pictures: ${name}.json: frame needs four numbers`); delete j.frame; }
  // a picture that shows more than the frame needs as many more pixels, so that the card in it stays as sharp
  const wider = j.frame ? 1 / (j.frame[2] - j.frame[0]) : 1;
  posters[name] = await processImage(name, src || await sharp(placeholderPoster(pose)).png().toBuffer(), posterWidths.map((w) => Math.round(w * wider)), { placeholder: !src, fine: /^poster-(gesture|asks|kindred)/.test(name) });
  Object.assign(posters[name], { wider, frame: j.frame, parts: j.parts, sd: j.sd });
  const layers = src && (LAYERS[pose] || []).map((l) => [l, findSource(`${name}-${l}`)]);
  if (layers?.length && layers.every(([, f]) => f)) {
    posters[name].layers = {};
    for (const [l, f] of layers) posters[name].layers[l] = await processImage(`${name}-${l}`, f, posterWidths.map((w) => Math.round(w * wider)));
  }
  if (j.display) posters[name].display = (Array.isArray(j.display[0]?.[0]) ? j.display : [j.display]).map((q) => q.flat().join(' ')).join(';');
  if (j.window) posters[name].window = (Array.isArray(j.window[0]) ? j.window : [j.window]).map((w) => w.join(' ')).join(';');
  if (!src && pose !== 'privacy') {
    posters[name].display = pose === 'kindred' ? KINDRED_CARDS.map((k) => displayQuad(k).join(' ')).join(';') : displayQuad(SINGLE_CARD).join(' ');
  }
}
if (placeholders.length) warn(`pictures: placeholders used for ${placeholders.join(', ')}`);

// ---- the film ------------------------------------------------------------------------------------------------------
// A language with both H.264 files and its captions (<name>-<lang>.vtt; not for a film that carries its subtitles in the picture, config.json ->
// film.subtitled) gets the film and its key in the last row of "Small things"; without them the wall has pictures only and the build warns.
// The cover is <name>-<lang>-<16x9|9x16>.jpg or, for all, cover-<16x9|9x16>.jpg. Films are fetched when the reader presses the key (preload="none"), so they
// count for no budget. A release names the mirrors before our own host: a browser goes on to the next source when one does not answer.
// The type of a source names profile, level and depth exactly, as RFC 6381 wants it: a browser that cannot play the first goes to the next.
function codecs(buf) {
  const at = (name) => { const i = buf.indexOf(name, 0, 'latin1'); return i < 0 ? -1 : i + 4; };
  const two = (n) => String(n).padStart(2, '0'), hex = (n) => n.toString(16).padStart(2, '0');
  let v = '';
  const av1 = at('av1C'), avc = at('avcC');
  if (av1 > 0) { const [, b1, b2] = buf.subarray(av1, av1 + 3); v = `av01.${b1 >> 5}.${two(b1 & 31)}${b2 >> 7 ? 'H' : 'M'}.${two(b2 & 64 ? (b2 & 32 ? 12 : 10) : 8)}`; }
  else if (avc > 0) v = `avc1.${hex(buf[avc + 1])}${hex(buf[avc + 2])}${hex(buf[avc + 3])}`;
  const a = at('Opus') > 0 ? 'opus' : at('mp4a') > 0 ? 'mp4a.40.2' : '';
  return `video/mp4${v ? `; codecs="${[v, a].filter(Boolean).join(', ')}"` : ''}`;
}
const films = {}, buttons = {}, reels = {};
{
  const f = filmFile;
  const put = (n, kind) => { const b = fs.readFileSync(f(n)), rel = filmPath(n, b); write(rel, b); note(rel, b, kind); return { rel, url: BASE + rel, type: kind === 'video' || kind === 'reel' ? codecs(b) : null }; };
  const covers = new Map();                  // picture file -> its record: most languages share one
  const COVER = 0.72;                        // the cover on phones: the lower part of the upright one, width by height
  for (const lang of Object.keys(copies)) {
    const name = filmName(lang), vtt = cfg.film?.subtitled?.includes(lang) ? null : `${name}.vtt`, want = [`${name}-16x9.mp4`, `${name}-9x16.mp4`, ...(vtt ? [vtt] : [])];
    const miss = want.filter((n) => !exists(f(n)));
    if (miss.length) { warn(`film ${lang}: ${miss.length === want.length ? 'not there' : `${miss.join(', ')} missing`}; "Small things" has pictures only`); continue; }
    const first = (ratio) => [`${name}-${ratio}.jpg`, `cover-${ratio}.jpg`].map(f).find(exists) ?? null, wide = first('16x9') ?? findSource(PICTURES[0]), tall = first('9x16');
    if (!covers.has(wide)) {
      const title = covers.size ? `film-cover-${lang}` : 'film-cover', made = async (file) => (/TC260:AIGC/.test((await sharp(file).metadata()).xmp?.toString('utf8') ?? '') ? record(title) : null);
      // the cover in the wall, and the first pictures of the player itself: without scripts, and in an upright window
      const start = async (file, width, height) => {
        const s = sharp(file).resize({ width, height, fit: 'cover', position: 'top' }), xmp = await made(file);
        if (xmp) s.withXmp(xmp);
        const b = await s.webp({ quality: 72, effort: FAST ? 2 : 5 }).toBuffer(), rel = `assets/film/cover-${width}x${height}-${hash(b, 8)}.webp`;
        write(rel, b); note(rel, b, 'later'); return BASE + rel;
      };
      const rec = await processImage(title, wide, photoWidths, { photo: true, toned: true, xmp: await made(wide) });
      if (tall) rec.narrow = await processImage(`${title}-tall`, tall, cutWidths, { photo: true, xmp: await made(tall), cut: [COVER, 0.5, 1] });
      // is it light where its key stands (lower left)? then the key's word is set in ink, without a veil under it
      const { width: w, height: h } = await sharp(wide).metadata(), corner = await sharp(wide).extract({ left: 0, top: Math.round(h * 0.7), width: Math.round(w * 0.4), height: h - Math.round(h * 0.7) }).greyscale().raw().toBuffer();
      covers.set(wide, { poster: await start(wide, 640, 360), tall: tall ? await start(tall, 720, 1280) : null, wide: rec, light: corner.reduce((a, x) => a + x, 0) / corner.length > 150 });
    }
    films[lang] = { wide: forms(name, '16x9', lang), tall: forms(name, '9x16', lang), captions: vtt && put(vtt, 'meta').url, cover: covers.get(wide) };
  }
  function forms(name, ratio, lang) {
    return filmForms(name, ratio).flatMap((n) => {
      const { rel, ...ours } = put(n, 'video'), there = filmMirrors.map((host) => ({ url: host + rel, type: ours.type }));
      return cfg.film?.ownFirst?.includes(lang) ? [ours, ...there] : [...there, ours];
    });
  }
  // Films that move by themselves: silent, small, and from our own host alone (nobody has pressed a key when they come). The first picture (.jpg beside
  // them) stands there from the start, and without the film files it is all there is. nine-looks.json: when each look is there.
  const REELS = { button: 'real-button-loop', looks: 'nine-looks' };
  for (const [name, file] of Object.entries(REELS)) {
    const pic = (ratio) => (exists(f(`${file}-${ratio}.jpg`)) ? f(`${file}-${ratio}.jpg`) : null), own = (ratio) => filmForms(file, ratio).map((n) => put(n, 'reel')), [wide, tall] = ['16x9', '9x16'].map(pic);
    if (!wide) { err(`film: ${file}-16x9.jpg is missing (launch/studio/films/site/web.py writes it)`); continue; }
    const still = await processImage(`reel-${name}`, wide, FAST ? [1600] : [800, 1200, 1600], { photo: true });
    if (tall) still.narrow = await processImage(`reel-${name}-tall`, tall, FAST ? [810] : [420, 640, 810], { photo: true });
    const forms = { wide: own('16x9'), tall: own('9x16') }, whole = forms.wide.length && forms.tall.length;
    if (!whole) warn(`film: ${file}-<16x9|9x16>.mp4 not there; its place shows a picture that does not move`);
    reels[name] = { still, ...(whole ? forms : { wide: [], tall: [] }), times: exists(f(`${file}.json`)) ? readJson(f(`${file}.json`), `${file}.json`).looks : null };
  }
  // "A real button": its key stands on the moving picture; the player begins with the same picture
  const first = async (ratio, width, height) => { const b = await sharp(f(`real-button-loop-${ratio}.jpg`)).resize({ width, height, fit: 'cover' }).webp({ quality: 72, effort: FAST ? 2 : 5 }).toBuffer(), rel = `assets/film/first-${width}x${height}-${hash(b, 8)}.webp`; write(rel, b); note(rel, b, 'later'); return BASE + rel; };
  let cover = null;
  for (const lang of Object.keys(copies)) {
    const name = buttonName(lang);
    if (!filmForms(name, '16x9').length || !filmForms(name, '9x16').length) { warn(`film ${lang}: ${name} not there; the picture of the keys has no key to play it`); continue; }
    cover ??= { poster: await first('16x9', 960, 540), tall: await first('9x16', 540, 960) };
    buttons[lang] = { wide: forms(name, '16x9', lang), tall: forms(name, '9x16', lang), captions: null, cover };
  }
}

// The share picture, 1200 x 630, per language: the card and the headline, nothing else.
// The text is drawn by librsvg through fontconfig with src/assets/fonts/inter-og.ttf (a static instance of Inter).
// Lines break at plain spaces only: no-break spaces (U+00A0, U+202F) hold French punctuation and amounts together.
const wrapWords = (text, perLine) => {
  const lines = [];
  for (const w of String(text).split(/[ \n]+/).filter(Boolean)) { const last = lines[lines.length - 1]; if (last && (last + ' ' + w).length <= perLine) lines[lines.length - 1] = last + ' ' + w; else lines.push(w); }
  return lines;
};
// The headline in two balanced lines, as it stands on the page: of the breaks that fit, the one with the shortest longest
// line; a longer second line counts a letter and a half less ("A diary / you talk to.", "Un diario / en voz alta.").
const headLines = (text, perLine) => {
  if (text.includes('\u200B')) return text.split('\u200B');                    // a language without spaces says itself where its headline breaks
  const words = String(text).split(/[ \n]+/).filter(Boolean);
  if (words.length < 2 || text.length <= perLine * 0.6) return wrapWords(text, perLine);
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
    if (a.length > perLine || b.length > perLine) continue;
    const cost = Math.max(a.length, b.length) - (a.length <= b.length ? 1.5 : 0);
    if (!best || cost < best.cost) best = { cost, lines: [a, b] };
  }
  return best ? best.lines : wrapWords(text, perLine);
};
// The studio sweep of the opening (base.css, .band--sweep) for the share picture; at: the height where the card stands.
// OG: the right side of the card and its middle in the 4:3 frame of the pose "hero"
const OG = { right: 0.865, mid: 0.485 };
const sweepSvg = (w, h, at) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="${h}" gradientUnits="userSpaceOnUse">
${[[0, '#E8E5E2'], [0.3, '#DAD6D3'], [0.46, '#D2CDC9'], [0.6, '#CCC6C2'], [0.76, '#D0CAC6'], [1, '#D7D1CD']].map(([k, c]) => `<stop offset="${(k * at / h).toFixed(4)}" stop-color="${c}"/>`).join('')}<stop offset="1" stop-color="#E4E1DE"/></linearGradient>
<radialGradient id="l" cx="${0.84 * w}" cy="${0.04 * h}" r="${0.7 * w}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFFDFB" stop-opacity="0.16"/><stop offset="0.78" stop-color="#FFFDFB" stop-opacity="0"/></radialGradient></defs>
<rect width="${w}" height="${h}" fill="url(#s)"/><rect width="${w}" height="${h}" fill="url(#l)"/></svg>`;
async function ogImage(lang, headline) {
  const W = 1200, H = 630, FW = 940;                 // the picture; the width of the card's 4:3 frame in it
  const hero = posters[`poster-hero-${lang}`] || posters['poster-hero'], face = esc(LANGUAGES[lang].face);
  const track = LANGUAGES[lang].track ?? -0.04, lead = LANGUAGES[lang].lead ?? 1.03;
  const src = findSource(hero.name) || await sharp(placeholderPoster('hero')).png().toBuffer();
  const meta = await sharp(src).metadata();
  const [x0, y0, x1] = hero.frame || [0, 0, 1, 1];
  const k = FW / ((x1 - x0) * meta.width);
  // the card's right side (OG.right of the frame) stands 58 px from the right edge, its middle (OG.mid) in the middle of the height
  const left = Math.round(W - 58 - OG.right * FW - x0 * meta.width * k), top = Math.round(H / 2 - OG.mid * FW * 0.75 - y0 * meta.height * k);
  const iw = Math.round(meta.width * k), ih = Math.round(meta.height * k);
  const cx = Math.max(0, -left), cy = Math.max(0, -top);
  const card = await sharp(await sharp(src).resize({ width: iw, height: ih }).png().toBuffer())
    .extract({ left: cx, top: cy, width: Math.min(iw - cx, W - Math.max(0, left)), height: Math.min(ih - cy, H - Math.max(0, top)) }).png().toBuffer();
  const hLines = headLines(headline, 14);
  // the longest line is measured as it is drawn: 350 px, clear of the switch at the side of the card
  const drawn = async (s) => (await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="220"><text x="40" y="150" font-family="${face}" font-weight="800" font-size="100" letter-spacing="${100 * track}">${esc(s)}</text></svg>`)).trim().toBuffer({ resolveWithObject: true })).info.width;
  const size = Math.min(74, Math.floor(35000 / Math.max(...await Promise.all(hLines.map(drawn)))));
  // the block of the headline, from the top of its capitals to its last baseline, has its middle where the card has its own
  const base = Math.round(H / 2 - (hLines.length - 1) * size * lead / 2 + size * 0.364);
  const head = hLines.map((l, i) => `<tspan x="60" dy="${i ? Math.round(size * lead) : 0}">${esc(l)}</tspan>`).join('');
  // The poster is made without the clock, which the page draws over it; a share picture has no page, so the start page stands on
  // its display, as in the colour stills: laid on the display's four corners by the nearest affine map (off by under 2 px)
  let start = '';
  if (hero.display && exists(path.join(STUDIO_UI, 'boot.png'))) {
    const c = hero.display.split(' ').map((v, i) => (i % 2 ? top + v * ih : left + v * iw));
    const [ax, ay, bx, by] = [2, 3, 4, 5].map((i) => (i < 4 ? c[i] + c[i + 2] - c[i - 2] - c[i + 4] : c[i] + c[i + 2] - c[i - 4] - c[i - 2]) / 2);
    const [mx, my] = [0, 1].map((i) => (c[i] + c[i + 2] + c[i + 4] + c[i + 6]) / 4);
    const png = await sharp(path.join(STUDIO_UI, 'boot.png')).resize({ width: 480 }).png().toBuffer();
    const [r, cut] = (hero.window || '0 0 1 1 0.13 0.13').split(' ').slice(4).map((v) => v * 172);
    const edge = `M${2 + cut} 2H${318 - r}A${r} ${r} 0 0 1 318 ${2 + r}V${170 - r}A${r} ${r} 0 0 1 ${318 - r} 170H${2 + r}A${r} ${r} 0 0 1 2 ${170 - r}V${2 + cut}Z`;
    start = `<g transform="matrix(${[ax / 320, ay / 320, bx / 172, by / 172, mx - (ax + bx) / 2, my - (ay + by) / 2].map((v) => v.toFixed(5)).join(' ')})"><clipPath id="d"><path d="${edge}"/></clipPath>
<g clip-path="url(#d)"><rect width="320" height="172" fill="#000"/><image href="data:image/png;base64,${png.toString('base64')}" width="320" height="172" opacity="0.945"/></g></g>`;
  }
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${start}
<text x="60" y="${base}" font-family="${face}" font-weight="800" font-size="${size}" letter-spacing="${(size * track).toFixed(1)}" fill="#1C1B1F">${head}</text></svg>`);
  const out = await sharp(Buffer.from(sweepSvg(W, H, 540)))
    .composite([{ input: card, left: Math.max(0, left), top: Math.max(0, top) }, { input: svg, left: 0, top: 0 }]).flatten({ background: '#E8E5E2' }).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  const rel = `assets/img/og-${lang}-${hash(out, 8)}.jpg`;
  write(rel, out); note(rel, out, 'og');
  return { rel, url: BASE + rel, width: W, height: H };
}

// ---- pages -----------------------------------------------------------------------------------------------
const small = await import(tplUrl('small.mjs')).catch((e) => { err(`template small.mjs: ${e.stack}`); return null; });

// What a page may load, and from where: this host alone. The landing page also talks to the list service and takes the speech files from
// their copies (speech.mirrors, speech.wholes), the film from its mirrors; its voice function needs WebAssembly, a worker and the sounds and pictures that it makes itself.
const boots = `'sha256-${crypto.createHash('sha256').update(BOOT).digest('base64')}'`;
const service = (() => { try { return new URL(cfg.form.endpoint).origin; } catch { return ''; } })();
const own = (o) => (o && o !== cfg.site.origin.replace(/\/$/, '') ? ` ${o}` : '');
const policy = (home) => ["default-src 'none'", `script-src 'self' ${boots}${home ? " 'wasm-unsafe-eval'" : ''}`, ...(home ? ["worker-src 'self'"] : []),
  `connect-src 'self'${home ? own(service) + (speechHosts.length ? ' ' + speechHosts.join(' ') : '') + ' blob: data:' : ''}`, "img-src 'self' data: blob:", ...(home ? [`media-src 'self' blob:${[...new Set(filmMirrors.map((u) => ` ${new URL(u).origin}`))].join('')}`] : []),
  "style-src 'self' 'unsafe-inline'", "font-src 'self'", `form-action 'self'${own(service)}`, "base-uri 'none'", "manifest-src 'self'"].join('; ');

const STATES = ['check-mail', 'confirmed', 'left', 'link-expired', 'invalid', 'busy', 'error'];

function makeCtx(lang, used, { kind = 'home', state = null } = {}) {
  const tree = copies[lang];
  const leaves = flatten(tree);
  const pathFor = (l) => kind === 'privacy' ? `${l}/privacy/` : kind === 'result' ? `${l}/list/${state}/` : kind === '404' ? `${l}/` : `${l}/`;
  const homeFor = (l) => `${l}/`;
  const links = { ...cfg.links, privacy: BASE + `${lang}/privacy/`, home: BASE + `${lang}/`, form: BASE + `${lang}/#top` };
  const fill = (s) => (ADDRESS ? String(s).replace(/\{company_address\}/g, ADDRESS) : String(s).replace(/(?:(?:,| ·) )?\{company_address\},?/g, ''))
    .replace(/\{company_street\}/g, STREET).replace(/\{company_name\}/g, company('name', lang)).replace(/\{company_email\}/g, company('email', lang));
  const getTree = (k) => k.split('.').reduce((o, p) => (o == null ? undefined : o[p]), tree);
  const get = (k) => {
    if (!(k in leaves)) { err(`copy ${lang}: missing key ${k}`); return `[${k}]`; }
    used.add(k);
    return fill(leaves[k]);
  };
  const plain = (s) => s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');
  const check = (k, s, max) => {
    const len = [...plain(s)].length;
    if (max && len > max) err(`copy ${lang}: ${k} has ${len} characters; its place holds ${max}`);
    if (/\{[a-z_]+\}/.test(s) && !/^(a11y\.(live|os)|form|meta\.moved)\./.test(k)) err(`copy ${lang}: ${k} has an unknown placeholder: ${s.match(/\{[a-z_]+\}/)[0]}`);
  };
  const href = (ref) => {
    if (/^(https?:|mailto:|\/|#)/.test(ref)) return ref;
    if (ref === 'company.email') return !isPlaceholder(cfg.company.email) && cfg.company.email.includes('@') ? `mailto:${cfg.company.email}` : null;
    if (ref.startsWith('links.')) { const v = links[ref.slice(6)]; if (!v) err(`copy ${lang}: unknown link ${ref}`); return v || '#'; }
    err(`copy ${lang}: unknown link target ${ref}`); return '#';
  };
  // Links to GitHub get the hidden "(on GitHub)", unless the sentence names GitHub already (a reader would hear it twice)
  const md = (s) => esc(bind(s, lang))
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, ref) => {
      const h = href(ref);
      if (!h) return label;
      const named = /github/i.test(plain(s));
      const gh = /^https:\/\/github\.com\//.test(h) && leaves['a11y.external'] && !named ? `<span class="vh"> ${esc(fill(leaves['a11y.external']))}</span>` : '';
      if (/^https:\/\/github\.com\//.test(h) && leaves['a11y.external']) used.add('a11y.external');
      return `<a href="${esc(h)}">${label}${gh}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>')
    // the name of the licence, a floor ("7/F") and every word with a hyphen stay in one piece (.nb); what stands in a tag is passed over
    .replace(/<[^>]*>|CC[ \u00A0]BY-SA[ \u00A0]4\.0|\d+\/\p{Lu}(?!\p{L})|[\p{L}\d][\p{L}\d.,’]*(?:-[\p{L}\d’]+)+/gu, (m) => (m[0] === '<' ? m : `<span class="nb">${m}</span>`));
  const ctx = {
    lang, langs: ALL, languages: LANGUAGES, cfg, locale: LANGUAGES[lang].og, htmlLang: LANGUAGES[lang].html, base: BASE,
    isHome: kind === 'home', alternates: kind === 'home' || kind === 'privacy', path: pathFor(lang), pathFor, homeFor,
    url: (p) => BASE + p, abs: (p) => cfg.site.origin.replace(/\/$/, '') + BASE + p,
    t: (k, max) => { const s = get(k); check(k, s, max); return md(s); },
    ta: (k, max) => { const s = get(k); check(k, s, max); return esc(plain(s)); },
    raw: (k) => get(k),
    // the text of a key in the language of the display (languages.mjs), filled like the page's own
    en: (k) => { const d = LANGUAGES[lang].display, l = displayLeaves(d); if (!(k in l)) { err(`copy ${d}: missing key ${k} (needed for the display)`); return get(k); } get(k); return fill(l[k]); },
    use: (k, max) => { const s = get(k); check(k, s, max); return ''; },
    has: (k) => k in leaves || getTree(k) !== undefined,
    n: (k) => { const v = getTree(k); if (!Array.isArray(v)) { err(`copy ${lang}: ${k} should be a list`); return 0; } return v.length; },
    tree: (k) => { const v = getTree(k); if (v == null) err(`copy ${lang}: missing key ${k}`); return v || {}; },
    poster: (pose) => posters[`poster-${pose}-${lang}`] || posters[`poster-${pose}`],       // a poster whose display or print carries words may have one of its own
    film: films[lang] || null, button: buttons[lang] || null, reel: (name) => reels[name],
    booklet: (i) => { const s = printed[lang]?.[i]; if (!s) err(`copy booklet.json: ${lang} has no page ${i + 1}`); return s || ''; },
    warn: (m) => { if (!warnings.includes(m)) warn(m); },
    img: (name) => images[name] || images[PICTURES[0]],
    asset: (rel) => BASE + (rel === 'icon.svg' ? iconRel : rel),
    css: cssFor(lang), boot: BOOT, speech: { ...speech, late: (cfg.speech?.wholesFirst || []).includes(lang) ? 'mirrors' : 'wholes' }, policy: policy(kind === 'home'), robots: RELEASE || REDIRECT ? null : 'noindex',       // a draft on a public address must not stand beside the page in a search
    // form.js stands first and small: the field works before the rest has arrived
    scripts: [...new Set([FORM, MAIN].filter(Boolean).flatMap(alongside).concat(tongue(lang)))].map((f) => `<link rel="modulepreload" href="${BASE + f}">`).join('') + [FORM, MAIN].filter(Boolean).map((f) => `<script type="module" src="${BASE + f}"${f === MAIN && ENGINE.length ? ` data-engine="${ENGINE.map((e) => BASE + e).join(' ')}"` : ''}></script>`).join(''),
    preload: fontsFor(lang).filter((f) => LANGUAGES[lang].preload.some((n) => path.basename(f).startsWith(n))).map((f) => `<link rel="preload" href="${BASE + f}" as="font" type="font/woff2" crossorigin>`).join(''),
    og: null,
  };
  return ctx;
}

const pages = [];
const usedBy = {};
for (const lang of Object.keys(copies)) {
  const used = new Set();
  usedBy[lang] = used;
  const leaves = flatten(copies[lang]);
  if (!page) break;
  const ctx = makeCtx(lang, used);
  const headline = leaves['hero.headline'] || 'ANet Card';
  ctx.og = { ...(await ogImage(lang, String(headline))), alt: String(leaves['meta.ogImageAlt'] ?? 'ANet Card') };
  used.add('meta.ogImageAlt');
  let html;
  try { html = page.render(ctx); } catch (e) { err(`render ${lang}: ${e.stack}`); continue; }
  pages.push({ rel: `${lang}/index.html`, html, lang, home: true });
  if (lang === cfg.site.defaultLanguage) pages.push({ rel: 'index.html', html, lang, home: true });

  {
    const c = makeCtx(lang, used, { kind: 'privacy' }); c.og = ctx.og;
    try { pages.push({ rel: `${lang}/privacy/index.html`, html: small.privacy(c), lang }); } catch (e) { err(`render ${lang} privacy: ${e.stack}`); }
    for (const k of ['title', 'headline', 'text', 'link']) c.use(`meta.moved.${k}`, 80);        // the pages of the former address (--redirect)
  }
  for (const s of Object.keys(copies[lang].mailPages)) {
    if (!STATES.includes(s) && s !== 'closed') warn(`copy ${lang}: mail pages.${s} is not a state of the service`);
    const c = makeCtx(lang, used, { kind: 'result', state: s });
    try { pages.push({ rel: `${lang}/list/${s}/index.html`, html: small.result(c, s), lang }); } catch (e) { err(`render ${lang} result ${s}: ${e.stack}`); }
  }
  for (const s of STATES) if (!(s in copies[lang].mailPages)) err(`copy ${lang}: mail-${lang}.json has no pages.${s} (the service sends plain forms there)`);
}
// 404.html answers any path, so it says its few words in every language (default language first).
if (small && copies[cfg.site.defaultLanguage]) {
  const order = [cfg.site.defaultLanguage, ...Object.keys(copies).filter((l) => l !== cfg.site.defaultLanguage)];
  const ctxs = order.map((l) => makeCtx(l, usedBy[l], { kind: '404' }));
  try { pages.push({ rel: '404.html', html: small.notFound(ctxs[0], ctxs), lang: order[0] }); } catch (e) { err(`render 404: ${e.stack}`); }
}
// Unknown keys: every text of the copy must have a place on a page.
for (const [lang, used] of Object.entries(usedBy)) for (const k of Object.keys(flatten(copies[lang]))) if (!used.has(k)) err(`copy ${lang}: unknown key ${k} (no place on any page)`);
// Languages must have the same keys (except the translation of the FCC notice, which English does not need).
const OPTIONAL = new Set([...STATES.map((s) => `mailPages.${s}.after`)]);
const keysets = Object.fromEntries(Object.entries(copies).map(([l, c]) => [l, new Set(Object.keys(flatten(c)))]));
for (const [l, ks] of Object.entries(keysets)) for (const [m, ms] of Object.entries(keysets)) {
  if (l === m) continue;
  // a language that is a page of its own (languages.mjs, inPlace) shows its own pictures, more or fewer
  const loose = LANGUAGES[l].inPlace && LANGUAGES[m].inPlace ? null : /^life\.(scenes|rows)\./;
  for (const k of ks) if (!ms.has(k) && !OPTIONAL.has(k) && !loose?.test(k)) err(`copy ${m}: missing key ${k} (present in ${l})`);
}
for (const p of pages) { if (/[="' ,;(]undefined\b|\bNaN\b/.test(p.html)) err(`${p.rel}: "undefined" or "NaN" in the page: ${p.html.match(/.{60}(undefined|NaN).{20}/s)?.[0]}`); const b = Buffer.from(p.html); write(p.rel, b); note(p.rel, b, 'html'); }

// Visible words of the landing page. Few words are a decision of the owner's: every word that stands on the page counts, except those
// marked data-uncounted (what stands on things: the diary lines, the page, Lea's note, the names of the parts; the address and the legal
// paragraph of the foot; what only an answer brings) and those that only a screen reader reads (.vh, the skip link, hidden parts).
function visibleText(html) {
  const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;
  const body = html.slice(html.indexOf('<body'), html.indexOf('</body>'));
  const open = [];
  let out = '';
  for (const m of body.matchAll(/<!--[\s\S]*?-->|<(script|style|svg|noscript|template)\b[\s\S]*?<\/\1>|<(\/?)([a-z][\w-]*)([^>]*)>|[^<]+/gi)) {
    if (m[0][0] !== '<') { if (!open.some((o) => o.mute)) out += m[0]; continue; }
    if (!m[3]) { out += ' '; continue; }
    const tag = m[3].toLowerCase(), at = m[4];
    if (!/^(a|b|i|em|strong|span|time)$/.test(tag)) out += ' ';
    if (m[2]) { while (open.length && open.pop().tag !== tag); continue; }
    if (VOID.test(tag) || at.endsWith('/')) continue;
    open.push({ tag, mute: /\sdata-uncounted\b/.test(at) || /\shidden\b/.test(at.replace(/"[^"]*"/g, '')) || /class="(?:[^"]*\s)?(vh|skip|trap|key__timer)(?:\s[^"]*)?"/.test(at) });
  }
  return out.replace(/&(amp|lt|gt|quot|nbsp);/g, ' ').replace(/\s+/g, ' ').trim();
}
const words = {};
for (const p of pages) if (p.home && p.rel !== 'index.html') {
  const text = visibleText(p.html), n = LANGUAGES[p.lang].words(text), max = cfg.budgets.words?.[p.lang];
  words[p.lang] = n;
  if (max && n > max) err(`words: the ${p.lang} page shows ${n} words; at most ${max}`);
  if (argv.words) console.log(`  words ${p.lang}: ${text}`);
}

// The languages whose words change on the spot have to be one tree (src/words-check.mjs); the browser would follow the link instead
const { sameShape, fontSigns } = await import(pathToFileURL(path.join(SRC, 'words-check.mjs')).href + `?v=${Date.now()}`);
for (const t of sameShape(Object.fromEntries(pages.filter((p) => p.home && p.rel === `${p.lang}/index.html` && LANGUAGES[p.lang].inPlace).map((p) => [p.lang, p.html])))) err(`words: ${t}`);
// Signs are drawn (js/ui/signs-data.js), never characters of a font, and there is no emoji: in pages with their styles, in scripts (the worker of the
// voice function names two of them only to throw them away), in the texts and the frame of the mails.
{
  const read = (f) => [path.relative(ROOT, f), fs.readFileSync(f, 'utf8')], within = (d, re) => (exists(d) ? fs.readdirSync(d).filter((f) => re.test(f)).map((f) => read(path.join(d, f))) : []);
  const texts = [...pages.map((p) => [p.rel, p.html]), ...[...files.keys()].filter((r) => r.endsWith('.js') && !/\/worker-/.test(r)).map((r) => [r, fs.readFileSync(path.join(OUT, r), 'utf8')]),
    ...within(path.join(SRC, 'copy'), /\.json$/), ...within(path.join(ROOT, 'server/mail'), /\.mjs$/), ...within(path.join(ROOT, 'server'), /\.mjs$/)];
  for (const [rel, text] of texts) for (const c of fontSigns(text)) err(`signs: ${rel} has ${c}: draw it (js/ui/signs-data.js)`);
}

// Consent: the text the reader agrees to by pressing the key, per language, with its SHA-256, under the version the form sends
// (config.json -> form.consentVersion): the words on the key and the line under it, as they stand there. dist/consent/<version>.json lets the service store the text with the address.
// consent-lock.json remembers every released version's hashes: in a release build, a text that changes while the version
// stays the same fails the build (preview builds only warn, and record nothing: texts may change before the first release).
const consentLock = path.join(ROOT, 'consent-lock.json');
let consentNew = null;
{
  const v = String(cfg.form.consentVersion || '');
  if (!/^[\w.-]+$/.test(v)) err(`config: form.consentVersion "${v}" must be letters, figures, dots or dashes`);
  const strip = (t) => String(t).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');
  const texts = {}, sums = {};
  for (const [lang, tree] of Object.entries(copies)) {
    const l = flatten(tree), at = ['label', 'submit', 'first', 'promise', 'privacy'].map((k) => l[`form.${k}`]);
    if (at.some((t) => t == null)) continue;
    texts[lang] = strip(`${at[0]} [ ] [${at[1]}] ${at.slice(2).join(' ')}`);
    sums[lang] = crypto.createHash('sha256').update(texts[lang], 'utf8').digest('hex');
  }
  const lock = exists(consentLock) ? JSON.parse(fs.readFileSync(consentLock, 'utf8')) : {};
  const known = lock[v] || {};
  for (const [lang, h] of Object.entries(sums)) {
    if (known[lang] && known[lang] !== h) (RELEASE ? err : warn)(`consent: the words at the form (${lang}) changed while form.consentVersion stayed ${v}; raise the version in config.json`);
  }
  if (RELEASE && Object.entries(sums).some(([l, h]) => known[l] !== h)) consentNew = { ...lock, [v]: { ...known, ...sums } };
  const rec = Buffer.from(JSON.stringify({ version: v, texts, sha256: sums }, null, 1) + '\n');
  write(`consent/${v}.json`, rec); note(`consent/${v}.json`, rec, 'meta');
}

// Every character of the copy must be in the subset of Inter (src/assets/fonts/subset.py, TEXT).
{
  const py = fs.readFileSync(path.join(FONTS, 'subset.py'), 'utf8');
  const m = py.match(/TEXT = \(([\s\S]*?)\)/);
  const ranges = m ? m[1].replace(/["\s]/g, '').split(',').filter(Boolean).map((r) => { const [a, b] = r.replace(/U\+/g, '').split('-'); return [parseInt(a, 16), parseInt(b || a, 16)]; }) : [];
  const inFont = (c) => c < 32 || ranges.some(([a, b]) => c >= a && c <= b);
  for (const [lang, tree] of Object.entries(copies)) {
    const missing = new Set();
    for (const [k, v] of Object.entries(flatten(tree))) for (const ch of String(v)) if (!inFont(ch.codePointAt(0)) && !LANGUAGES[lang].covers?.(ch.codePointAt(0), k)) missing.add(ch);
    if (missing.size) err(`copy ${lang}: characters outside the font subset: ${[...missing].map((c) => `${c} U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`).join(', ')} (add them to subset.py and run it)`);
  }
}

// French typography: narrow no-break space before ; ? ! and no-break space before : and inside guillemets.
if (copies.fr) for (const [k, v] of Object.entries(flatten(copies.fr))) {
  const s = String(v).replace(/\]\([^)]*\)/g, ']').replace(/https?:\/\/\S+/g, '');
  if (/ [;?!:»]|« /.test(s)) warn(`copy fr: ${k} has a plain space where French typography wants a no-break space`);
}

// ---- sitemap, robots ---------------------------------------------------------------------------------
const abs = (p) => cfg.site.origin.replace(/\/$/, '') + BASE + p;
const smEntries = [];
for (const kind of ['', 'privacy/']) {
  const have = Object.keys(copies).filter((l) => pages.some((p) => p.rel === `${l}/${kind}index.html`));
  for (const l of have) smEntries.push(`<url><loc>${abs(`${l}/${kind}`)}</loc>${have.map((m) => `<xhtml:link rel="alternate" hreflang="${m}" href="${abs(`${m}/${kind}`)}"/>`).join('')}</url>`);
}
const sitemap = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${smEntries.join('\n')}\n</urlset>\n`);
write('sitemap.xml', sitemap); note('sitemap.xml', sitemap, 'meta');
const robots = Buffer.from(`User-agent: *\nAllow: /\nSitemap: ${abs('sitemap.xml')}\n`);
write('robots.txt', robots); note('robots.txt', robots, 'meta');
// fonts licences travel with the fonts
const fontLicences = fs.readdirSync(FONTS).filter((f) => f.endsWith('.txt'));
for (const f of fontLicences) { const b = fs.readFileSync(path.join(FONTS, f)); write(`assets/fonts/${f}`, b); }
// licenses.txt: the third-party parts of the built page with their versions and full licence texts (linked from the privacy
// page). The scripts themselves carry no licence comments (legalComments: 'none').
{
  const pkg = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules', n, 'package.json'), 'utf8'));
  const text = (...p) => { const f = path.join(...p); if (!exists(f)) { err(`licenses.txt: ${path.relative(ROOT, f)} is missing`); return ''; } return fs.readFileSync(f, 'utf8').trim(); };
  const font = (f) => text(FONTS, f);
  const speechDir = path.join(SRC, 'assets/speech');
  const speechLicences = exists(speechDir) ? fs.readdirSync(speechDir).filter((f) => /^LICEN[CS]E-.+\.txt$/i.test(f)).sort() : [];
  const parts = [
    ['three.js', pkg('three').version, 'https://github.com/mrdoob/three.js', 'the live card', text(ROOT, 'node_modules/three/LICENSE')],
    ['meshoptimizer', pkg('meshoptimizer').version, 'https://github.com/zeux/meshoptimizer', 'the decoder of the models', text(ROOT, 'node_modules/meshoptimizer/LICENSE.md')],
    ['Lucide', '', 'https://github.com/lucide-icons/lucide', 'icons on the display of the card, and the signs of the page', text(STUDIO_UI, 'lucide/LICENSE')],
    ['morphicons', pkg('morphicons').version, 'https://github.com/guillermolg00/morphicons', 'the change of one sign into another', text(ROOT, 'node_modules/morphicons/LICENSE')],
    ['OpenTendo-AGB', '', 'https://github.com/Redherring32/OpenTendo-AGB', 'geometry of the key contacts on the board that the open view shows, adapted', 'Creative Commons Attribution-ShareAlike 4.0 International: https://creativecommons.org/licenses/by-sa/4.0/'],
    ['Inter', '', 'https://github.com/rsms/inter', 'the typeface, cut down to the characters of this page', font('OFL-Inter.txt')],
    ...(exists(path.join(FONTS, 'OFL-NotoSansSC.txt')) ? [['Noto Sans SC', '', 'https://github.com/notofonts/noto-cjk', 'the headlines and the display of the Chinese page, cut down to their characters', font('OFL-NotoSansSC.txt')]] : []),
    ['La Belle Aurore', '', 'https://github.com/google/fonts/tree/main/ofl/labelleaurore', 'the handwriting of the letter on the confirmation page of the list, cut down', fs.readFileSync(path.join(ROOT, 'server/letter/OFL-LaBelleAurore.txt'), 'utf8').trim()],
    ['Mr De Haviland', '', 'https://github.com/google/fonts/tree/main/ofl/mrdehaviland', 'the signature under the same letter, cut down to its characters and renamed', fs.readFileSync(path.join(ROOT, 'server/letter/OFL-MrDeHaviland.txt'), 'utf8').trim()],
    ['Fusion Pixel Font', '', 'https://github.com/TakWolf/fusion-pixel-font', 'the small slot tags, cut down; with glyphs of the fonts below', font('OFL-FusionPixel.txt')],
    // what the voice function loads brings its own licence texts: src/assets/speech/LICENSE-<name>.txt, the first line says what it is for
    ...speechLicences.map((f) => { const [use, ...rest] = text(SRC, 'assets/speech', f).split('\n'); return [f.replace(/^LICEN[CS]E-|\.txt$/gi, ''), '', '', use.trim(), rest.join('\n').trim()]; }),
    ...fontLicences.filter((f) => /^OFL-FusionPixel-/.test(f)).map((f) => [f.replace(/^OFL-FusionPixel-|\.txt$/g, ''), '', '', 'contained in Fusion Pixel Font', font(f)]),
  ];
  const line = '='.repeat(78);
  const body = `Third-party parts of this page\n\n${parts.map(([n, v, url, use]) => `- ${n}${v ? ' ' + v : ''}: ${use}${url ? `. ${url}` : ''}`).join('\n')}\n\n`
    + parts.map(([n, v, , , l]) => `${line}\n${n}${v ? ' ' + v : ''}\n${line}\n\n${l}\n`).join('\n');
  const b = Buffer.from(body);
  write('licenses.txt', b); note('licenses.txt', b, 'meta');
}

// ---- budgets ---------------------------------------------------------------------------------------------
const size = (rel) => (files.get(rel)?.br ?? 0);
const homeRel = `${cfg.site.defaultLanguage}/index.html`;
// What a browser fetches of a page: every <picture> of it, chosen as Chrome chooses, for a window of w px with dpr pixels to each. Reads what the
// templates write into media and sizes, and no more: (min|max-width), (min-resolution), (min-aspect-ratio), and vw, svh, px, calc(a ± b).
function fetched(html, w, h, dpr) {
  const px = (v) => { const [, n, u] = v.trim().match(/^(-?[\d.]+)([a-z%]*)$/) || [err(`sizes: cannot read "${v}"`), 0, 'px']; return n * ({ vw: w / 100, svh: h / 100, vh: h / 100, em: 16, rem: 16 }[u] ?? 1); };
  const fits = (m) => m.split(/\s+and\s+/).every((c) => {
    const [, k, v] = c.match(/\(([\w-]+):\s*([^)]+)\)/) || [];
    if (k === 'min-width') return w >= px(v); if (k === 'max-width') return w <= px(v); if (k === 'min-resolution') return dpr >= parseFloat(v);
    if (k === 'min-aspect-ratio') { const [a, b] = v.split('/'); return w / h >= a / b; } if (k === 'max-height') return h <= px(v);
    err(`media: cannot read "${m}"`); return false;
  });
  // a length: calc() with one level of ( ) / * and a sum; the media before it end with the last ")" that a space follows outside of calc
  const len = (e) => { const t = e.replace(/calc/g, '').replace(/-?[\d.]+(vw|svh|vh|px|rem|em)\b/g, (v) => px(v)); return /^[\d\s().+*\/-]+$/.test(t) ? Function(`return ${t}`)() : err(`sizes: cannot read "${e}"`); };
  const shown = (sizes) => { for (const part of sizes.split(/,(?![^(]*\))/)) { const m = part.trim().match(/^((?:\([^)]*\)(?:\s+and\s+)?)+)\s+(.+)$/); if (!m || !/^\([a-z-]+:/.test(m[1])) return len(part.trim()); if (fits(m[1])) return len(m[2]); } return w; };
  const out = [];
  for (const [, cls, inner] of html.matchAll(/<picture class="([^"]*)"[^>]*>([\s\S]*?)<\/picture>/g)) {
    const from = [...inner.matchAll(/<source([^>]*)>/g)].map(([, a]) => Object.fromEntries([...a.matchAll(/([a-z]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]))).find((x) => x.type === 'image/avif' && (!x.media || fits(x.media)));
    if (!from) continue;
    const need = shown(from.sizes), set = from.srcset.split(', ').map((x) => { const [u, n] = x.split(' '); return [u, parseInt(n, 10)]; });
    let i = 0;
    while (i < set.length - 1) { const a = set[i][1] / need, b = set[i + 1][1] / need; if ((dpr <= 1 && a < dpr) || (dpr > 1 && dpr >= Math.sqrt(a * b))) i++; else break; }
    out.push({ cls, need: Math.round(need), w: set[i][1], bytes: files.get(set[i][0].slice(BASE.length))?.size ?? 0 });
  }
  return out;
}
const homeHtml = pages.find((p) => p.rel === homeRel)?.html ?? '';
const WINDOWS = { laptop: fetched(homeHtml, 1280, 800, 1), phone: fetched(homeHtml, 390, 844, 3) };
const weight = (list, re = /./) => list.filter((x) => re.test(x.cls)).reduce((a, x) => a + x.bytes, 0);
const PHOTOS = /snap__pic|film__still/;
const both = (f) => Math.max(...Object.values(WINDOWS).map(f));
const interFont = fontFiles.find((f) => /inter/.test(f));
const heroPoster = both((l) => l[0]?.bytes ?? 0);
const critical = size(homeRel) + (interFont ? size(interFont) : 0) + heroPoster;
const fvJs = [...firstViewJs].reduce((s, r) => s + size(r), 0);
const pixelFont = fontFiles.find((f) => /pixel/.test(f));
// The poster of the gesture is less than one and a half windows away and comes with the first view; the photographs come when the card lives.
const nextPoster = both((l) => l[1]?.bytes ?? 0);
const firstView = critical + fvJs + (FORM ? size(FORM) : 0) + (pixelFont ? size(pixelFont) : 0) + nextPoster;
const allFonts = fontFiles.reduce((s, r) => s + size(r), 0);
// for somebody who reads to the end on a laptop, without the film and without a word to the card
const whole = size(homeRel) + allFonts + fvJs + (FORM ? size(FORM) : 0) + weight(WINDOWS.laptop);
const budgets = [
  ['HTML, CSS, font and poster of the first screen', critical, cfg.budgets.critical],
  ['until the card lives', firstView, cfg.budgets.firstView],
  ['the page, read to the end', whole, cfg.budgets.page],
  ['photographs, 1280 px', weight(WINDOWS.laptop, PHOTOS), cfg.budgets.photos.laptop],
  ['photographs, phone', weight(WINDOWS.phone, PHOTOS), cfg.budgets.photos.phone],
  ['the films that move by themselves', Object.values(reels).reduce((a, r) => a + (r.wide[0] ? files.get(r.wide[0].rel).size : 0), 0), cfg.budgets.reels],
  ['the sounds', [...files.keys()].filter((f) => f.endsWith('.mp3')).reduce((a, f) => a + size(f), 0), cfg.budgets.sounds],
];
for (const [name, v, max] of budgets) if (v > max) err(`budget: ${name} is ${kb(v)}, more than ${kb(max)}`);

// ---- report ---------------------------------------------------------------------------------------------
const cssBr = br(Buffer.from(CSS));
console.log(`ANet Card site · base ${BASE} · ${Object.keys(copies).join(', ') || 'no language'} · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
console.log(`  HTML ${homeRel} ${kb(size(homeRel))} gzip (inline CSS ${kb(cssBr)} br, boot ${kb(br(Buffer.from(BOOT)))} br)`);
console.log(`  fonts ${fontFiles.map((f) => `${path.basename(f)} ${kb(size(f))}`).join(', ')}`);
console.log(`  js ${jsFiles.map((f) => `${path.basename(f)} ${kb(size(f))}${firstViewJs.has(f) ? '*' : ''}`).join(', ')}  (* first view)${sceneEntry ? '' : '  [no scene yet]'}`);
console.log(`  first view: html ${kb(size(homeRel))}, inter ${kb(interFont ? size(interFont) : 0)}, poster ${kb(heroPoster)}, next poster ${kb(nextPoster)}, scripts and models ${kb(fvJs)}, form ${kb(FORM ? size(FORM) : 0)}`);
console.log(`  visible words ${Object.entries(words).map(([l, n]) => `${l} ${n} of ${cfg.budgets.words?.[l] ?? '-'}`).join(', ')}`);
const spoken = [...files.values()].filter((f) => f.kind === 'speech').reduce((a, f) => a + f.size, 0);
if (spoken) console.log(`  speech ${kb(spoken)} in ${Object.values(speech.assets).reduce((a, x) => a + x.pieces.length, 0)} pieces, fetched after the first press on A: in no budget`);
const videos = [...files.values()].filter((f) => f.kind === 'video').reduce((a, f) => a + f.size, 0);
if (videos) console.log(`  film ${kb(videos)} in all languages and formats, fetched on play only: in no budget`);
for (const [name, v, max] of budgets) console.log(`  budget ${name}: ${kb(v)} of ${kb(max)}${v > max ? '  OVER' : ''}`);
for (const w of warnings) console.log(`  warning: ${w}`);
if (consentNew && !errors.length) { fs.writeFileSync(consentLock, JSON.stringify(consentNew, null, 1) + '\n'); console.log(`  consent-lock.json: version ${cfg.form.consentVersion} recorded`); }
if (errors.length) {
  for (const e of errors) console.error(`  error: ${e}`);
  console.error(`build failed: ${errors.length} error(s)`);
  if (!argv.serve) process.exit(1);
}

// ---- serve ------------------------------------------------------------------------------------------------
if (argv.serve) {
  const port = Number(argv.serve === true ? 8080 : argv.serve);
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.vtt': 'text/vtt; charset=utf-8' };
  http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]);
    if (!u.startsWith(BASE)) { r.writeHead(302, { location: BASE }); return r.end(); }
    u = u.slice(BASE.length);
    let f = path.join(OUT, u);
    if (!f.startsWith(OUT)) { r.writeHead(403); return r.end(); }
    if (exists(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!exists(f)) { r.writeHead(404, { 'content-type': types['.html'] }); return fs.createReadStream(path.join(OUT, '404.html')).pipe(r); }
    r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(r);
  }).listen(port, '127.0.0.1', () => console.log(`  serving http://127.0.0.1:${port}${BASE}`));
}
