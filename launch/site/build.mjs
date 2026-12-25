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
const REDIRECT = process.argv.includes('--redirect');
const OUT = process.env.OUT_DIR ? path.resolve(process.env.OUT_DIR) : path.join(ROOT, REDIRECT ? 'dist-redirect' : 'dist');
const CACHE = path.join(ROOT, '.cache');
const STUDIO_UI = path.resolve(ROOT, '../studio/ui');
const FONTS = path.join(SRC, 'assets/fonts');

// sharp renders the text of the Open Graph picture with fontconfig: point it at our fonts before it loads.
// Only the two static instances (inter-og*.ttf) are offered, so that librsvg cannot pick the variable WOFF2.
const ogFonts = path.join(CACHE, 'ogfonts');
fs.rmSync(ogFonts, { recursive: true, force: true });
fs.mkdirSync(ogFonts, { recursive: true });
for (const f of fs.readdirSync(FONTS).filter((f) => /^inter-og.*\.ttf$/.test(f))) fs.copyFileSync(path.join(FONTS, f), path.join(ogFonts, f));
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
const LANGS = argv.lang ? String(argv.lang).split(',') : cfg.site.languages;
const COPY_DIR = process.env.COPY_DIR ? path.resolve(process.env.COPY_DIR) : path.join(SRC, 'copy');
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
// Budgets count what travels: gzip for text (the default of most static hosts; brotli would be smaller), raw for the rest
const note = (rel, buf, kind) => files.set(rel, { size: buf.length, br: /\.(html|css|js|svg|json|xml|txt|mjs)$/.test(rel) ? gz(buf) : buf.length, kind });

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
const STALE = {
  en: /in development|prototype|planned|works today|not made yet|not (?:been )?authori[sz]ed/i,
  fr: /en développement|prototype|prévue?s?\b|fonctionne déjà|pas (?:été )?autorisé/i,
  es: /en desarrollo|prototip|previst[oa]s?\b|ya funciona|no ha sido autorizado/i,
};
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
    const m = STALE[lang]?.exec(String(s));
    if (m) err(`copy ${name}${lang}.json: ${k} speaks of an earlier stage of the product ("${m[0]}")`);
  }
}

// The display of the card is drawn in English on every page (brief, section 5): the English copy is read for it.
const enLeaves = (() => {
  if (copies.en) return flatten(copies.en);
  const f = path.join(COPY_DIR, 'en.json');
  return exists(f) ? flatten(readJson(f, 'en.json') || {}) : {};
})();

// Placeholders of config.json (company name, address, email) are written "[...]". A preview build shows a neutral
// stand-in in the page's language for the name and the email, and leaves an address that is not filled in out, with the comma
// or the point before it (fill() in makeCtx); a release build fails on them. The address is the same string in every language;
// a line may end after one of its commas and nowhere else (the spaces inside its parts are no-break spaces, "7/F" is .nb).
const isPlaceholder = (v) => typeof v !== 'string' || !v.trim() || /^\[.*\]$/.test(v.trim());
const STANDIN = {
  name: { en: '[Company name]', fr: '[Raison sociale]', es: '[Razón social]' },
  email: { en: '[contact address]', fr: '[adresse de contact]', es: '[dirección de contacto]' },
};
const ADDRESS = isPlaceholder(cfg.company.address) ? '' : cfg.company.address.trim().replace(/(?<!,) /g, '\u00A0');
const company = (field, lang) => (isPlaceholder(cfg.company[field]) ? (STANDIN[field][lang] || STANDIN[field].en) : cfg.company[field]);
if (RELEASE) {
  for (const f of ['name', 'address', 'email']) if (isPlaceholder(cfg.company[f])) err(`config: company.${f} is a placeholder ("${cfg.company[f]}"); a release build needs the real value`);
  if (!cfg.company.email || !String(cfg.company.email).includes('@')) err('config: company.email must be an address for a release build');
  if (!cfg.form.endpoint) err('config: a release build needs the list service (form.endpoint)');
}

// ---- styles, scripts, fonts (esbuild) ---------------------------------------------------------------
const ASSET_LOADERS = { '.woff2': 'file', '.svg': 'file', '.png': 'file', '.jpg': 'file', '.webp': 'file', '.avif': 'file', '.glb': 'file', '.bin': 'file', '.ktx2': 'file', '.wasm': 'file', '.onnx': 'file', '.data': 'file' };
const cssRes = await esbuild.build({
  entryPoints: [path.join(SRC, REDIRECT ? 'styles/moved.css' : 'styles/index.css')], bundle: true, minify: true, write: false, metafile: true,
  outdir: OUT, loader: ASSET_LOADERS, assetNames: 'assets/[name]-[hash]', publicPath: BASE, target: ['chrome111', 'safari16.4', 'firefox121'], logLevel: 'silent',
}).catch((e) => { err(`css: ${e.message}`); return null; });
let CSS = '';
const fontFiles = [];
if (cssRes) for (const o of cssRes.outputFiles) {
  const rel = path.relative(OUT, o.path).split(path.sep).join('/');
  if (rel.endsWith('.css')) CSS = o.text.trim();
  else { write(rel, o.contents); note(rel, Buffer.from(o.contents), 'font'); if (rel.endsWith('.woff2')) fontFiles.push(rel); }
}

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
// src/assets/film/ or FILM_DIR (README, "The film"): small-things-<lang>-<16x9|9x16>.mp4 (H.264, plays everywhere) and the same name with
// .av1.mp4 (half as large, offered first when it is there). They go out under hashed names from our own host and, in the same places, from
// the mirrors (config.json -> film.mirrors), which the copy for the former address fills.
const filmFile = (n) => path.join(FILM_DIR, n);
const filmPath = (n, b) => `assets/film/${n.replace(/((?:\.av1)?\.\w+)$/, `-${hash(b, 8)}$1`)}`;
const filmForms = (lang, ratio) => [`small-things-${lang}-${ratio}.av1.mp4`, `small-things-${lang}-${ratio}.mp4`].filter((n) => exists(filmFile(n)));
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
  for (const l of LANGS) for (const n of [...filmForms(l, '16x9'), ...filmForms(l, '9x16')]) { const b = fs.readFileSync(filmFile(n)), rel = filmPath(n, b); write(rel, b); note(rel, b, 'video'); }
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
  fs.writeFileSync(path.join(uiCache, 'assets.js'), ICONS.map((n, i) => `import i${i} from './lucide/${n}.svg';`).join('\n')
    + `\nimport smiley from './smiley.svg';\nimport boot from './boot.webp';\nexport const icons = {${ICONS.map((n, i) => `'${n}': i${i}`).join(', ')}};\nexport { smiley, boot };\n`);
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
  define: { 'process.env.NODE_ENV': '"production"' },
}).catch((e) => { err(`js: ${e.message}`); return null; });
let MAIN = '', FORM = '';
const jsFiles = [];
if (jsRes) for (const o of jsRes.outputFiles) {
  const rel = path.relative(OUT, o.path).split(path.sep).join('/');
  write(rel, o.contents); note(rel, Buffer.from(o.contents), rel.endsWith('.js') ? 'js' : 'asset');
  if (rel.endsWith('.js')) jsFiles.push(rel);
  if (/^assets\/main-[^/]+\.js$/.test(rel)) MAIN = rel;
  if (/^assets\/form-[^/]+\.js$/.test(rel)) FORM = rel;
}
// Which outputs are loaded on first view: main and its static imports. The scene chunk and what it imports are counted
// as first view too, because boot starts it right after the first paint.
const jsMeta = jsRes?.metafile?.outputs || {};
const firstViewJs = new Set();
// Dynamic imports are followed from main only (the scene); what the scene itself loads on demand (the board) is not.
const walk = (rel, dynamicToo) => {
  const key = Object.keys(jsMeta).find((k) => k.split(path.sep).join('/').endsWith(rel));
  if (!key) return;
  const r = path.relative(OUT, path.resolve(key)).split(path.sep).join('/');
  if (firstViewJs.has(r)) return;
  firstViewJs.add(r);
  for (const imp of jsMeta[key].imports || []) {
    if (imp.kind === 'import-statement' || (dynamicToo && imp.kind === 'dynamic-import') || imp.kind === 'file-loader' || imp.kind === 'url-token') {
      if (imp.external) continue;
      walk(path.relative(OUT, path.resolve(imp.path)).split(path.sep).join('/'), false);
    }
  }
};
if (MAIN) walk(MAIN, !!sceneEntry);
const bootRes = await esbuild.build({
  entryPoints: [path.join(SRC, 'js/boot.js')], bundle: true, format: 'iife', minify: true, write: false, target: ['es2017'], logLevel: 'silent',
}).catch((e) => { err(`boot: ${e.message}`); return null; });
const BOOT = bootRes ? bootRes.outputFiles[0].text.trim() : '';

// favicon: the mark, as a small SVG
const { mark, bind } = await import(pathToFileURL(path.join(SRC, 'template/parts.mjs')).href + `?v=${Date.now()}`);
const iconSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg"${mark('').slice(4).replace(' aria-hidden="true" focusable="false"', '')}`);
const iconRel = `assets/icon-${hash(iconSvg)}.svg`;
write(iconRel, iconSvg); note(iconRel, iconSvg, 'asset');

// ---- pictures -------------------------------------------------------------------------------------------
const GROUNDS = { paper: '#E8E5E2', greige: '#D9D5D1', lilac: '#C9C3C7', smoke: '#8B8885', night: '#1C1B1F' };
const BODY = {
  cream: { front: '#e6ddcc', rear: '#e6ddcc' }, 'two-tone': { front: '#e6ddcc', rear: '#6c6b72' },
  'lilac-grey': { front: '#b7b0b5', rear: '#b7b0b5' }, smoke: { front: '#8a8785', rear: '#8a8785', clear: true },
};
// pose -> ground of the band it stands on: the posters are transparent, their JPEG variants are laid on it
const POSES = { hero: 'greige', gesture: 'paper', asks: 'greige', kindred: 'lilac', privacy: 'night', inside: 'smoke' };
// the pictures the page shows (src/template/page.mjs, SHOWN and STILLS); the others stay in src/assets/img as alternates
const tplUrl = (f) => pathToFileURL(path.join(SRC, 'template', f)).href + `?v=${Date.now()}`;
const page = await import(tplUrl('page.mjs')).catch((e) => { err(`template page.mjs: ${e.stack}`); return null; });
const PICTURES = page?.PICTURES || [];
const STILLS = page?.STILLS || [];
const IMG_DIR = path.join(SRC, 'assets/img');
const imgCache = path.join(CACHE, 'img');
fs.mkdirSync(imgCache, { recursive: true });

function findSource(name) {
  for (const dir of [...(POSTER_DIR && name.startsWith('poster-') ? [POSTER_DIR] : []), IMG_DIR]) for (const ext of ['png', 'jpg', 'jpeg', 'webp']) { const f = path.join(dir, `${name}.${ext}`); if (exists(f)) return f; }
  return null;
}
// The record of generated content. The page says it in words in its foot; the file of every picture with generated people or rooms
// carries it as well: GB 45438-2025 (key AIGC) and the IPTC term for composites with generated parts, the same text as in
// launch/media/index.py. Renderings of the product carry none.
const generated = (name) => /^(life-|film-cover|hands$|palm$)/.test(name);
const record = (name) => `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" `
  + `xmlns:TC260="http://www.tc260.org.cn/ns/AIGC/1.0/" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" TC260:AIGC='${JSON.stringify({ Label: '1', ContentProducer: 'ANetResearch', ProduceID: name, ReservedCode1: '', ContentPropagator: '', PropagateID: '', ReservedCode2: '' })}' `
  + `Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia"/></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
// exact: the colour stills. Their colours are the product's: full chroma and a finer step keep every area within two levels
async function encode(input, fmt, w, { ground = null, exact = false, xmp = null } = {}) {
  const s = sharp(input, { limitInputPixels: 64e6 }).rotate().resize({ width: w, withoutEnlargement: true });
  if (xmp) s.withXmp(xmp);
  if (fmt === 'avif') return s.avif({ quality: exact ? 60 : 52, effort: FAST ? 2 : 5, chromaSubsampling: exact ? '4:4:4' : '4:2:0' }).toBuffer();
  if (fmt === 'webp') return s.webp({ quality: exact ? 86 : 74, alphaQuality: 90, effort: FAST ? 2 : 5, smartSubsample: true }).toBuffer();
  return (ground ? s.flatten({ background: ground }) : s).jpeg({ quality: exact ? 88 : 80, mozjpeg: true, progressive: true, chromaSubsampling: exact ? '4:4:4' : '4:2:0' }).toBuffer();
}
// One record per picture: { width, height, variants: [{ fmt, w, url, bytes }], placeholder }
async function processImage(name, input, widths, { placeholder = false, ...how } = {}) {
  const buf = Buffer.isBuffer(input) ? input : fs.readFileSync(input);
  if (generated(name) && !placeholder) how.xmp = record(name);
  const meta = await sharp(buf).metadata();
  const ws = [...new Set(widths.map((w) => Math.min(w, meta.width)))].sort((a, b) => a - b);
  const h = hash(buf, 16);
  const rec = { name, width: ws[ws.length - 1], height: Math.round(meta.height * ws[ws.length - 1] / meta.width), variants: [], placeholder };
  for (const w of ws) for (const fmt of ['avif', 'webp', 'jpg']) {
    const cf = path.join(imgCache, `${name}-${h}-${w}-${FAST ? 'f' : 'q'}${how.exact ? 'x' : ''}${how.xmp ? 'r' : ''}${how.ground ? how.ground.slice(1) : ''}.${fmt}`);
    let out;
    if (exists(cf)) out = fs.readFileSync(cf); else { out = await encode(buf, fmt, w, how); fs.writeFileSync(cf, out); }
    const rel = `assets/img/${name}-${w}-${hash(out, 8)}.${fmt}`;
    write(rel, out); note(rel, out, 'img');
    rec.variants.push({ fmt, w, url: BASE + rel, rel, bytes: out.length });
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
// Life pictures up to 1600 px: on a 1920 px window the first of them can be fetched with the first view (lazy-load
// distance); 1600 px is the largest that the first-view budget allows
const pictureWidths = FAST ? [960, 1600] : [640, 960, 1280, 1600];
const stillWidths = FAST ? [960, 1920] : [640, 960, 1440, 2000];
const images = {};
const posters = {};
const placeholders = [];
const source = async (name) => {
  const src = findSource(name);
  if (!src) placeholders.push(name);
  return { src, input: src || await sharp(placeholderPicture()).png().toBuffer() };
};
for (const name of PICTURES) { const { src, input } = await source(name); images[name] = await processImage(name, input, src ? pictureWidths : [640, 1280], { placeholder: !src }); }
for (const name of STILLS) { const { src, input } = await source(name); images[name] = await processImage(name, input, src ? stillWidths : [640, 1280], { placeholder: !src, exact: true }); }
for (const [pose, ground] of Object.entries(POSES)) {
  const name = `poster-${pose}`;
  const src = findSource(name);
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
  posters[name] = await processImage(name, src || await sharp(placeholderPoster(pose)).png().toBuffer(), posterWidths.map((w) => Math.round(w * wider)), { placeholder: !src, ground: GROUNDS[ground] });
  Object.assign(posters[name], { wider, frame: j.frame, parts: j.parts });
  if (j.display) posters[name].display = (Array.isArray(j.display[0]?.[0]) ? j.display : [j.display]).map((q) => q.flat().join(' ')).join(';');
  if (j.window) posters[name].window = (Array.isArray(j.window[0]) ? j.window : [j.window]).map((w) => w.join(' ')).join(';');
  if (!src && pose !== 'privacy') {
    posters[name].display = pose === 'kindred' ? KINDRED_CARDS.map((k) => displayQuad(k).join(' ')).join(';') : displayQuad(SINGLE_CARD).join(' ');
  }
}
if (placeholders.length) warn(`pictures: placeholders used for ${placeholders.join(', ')}`);

// ---- the film ------------------------------------------------------------------------------------------------------
// Small things count., 48 seconds. A language with both H.264 files and its captions (small-things-<lang>.vtt) gets the player; without them the
// section begins with a picture and the build only warns. Films are fetched when the reader presses the key (preload="none"), so they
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
const films = {};
{
  const f = filmFile;
  const put = (n, kind) => { const b = fs.readFileSync(f(n)), rel = filmPath(n, b); write(rel, b); note(rel, b, kind); return { rel, url: BASE + rel, type: kind === 'video' ? codecs(b) : null }; };
  let cover = null;
  for (const lang of Object.keys(copies)) {
    const want = [`small-things-${lang}-16x9.mp4`, `small-things-${lang}-9x16.mp4`, `small-things-${lang}.vtt`];
    const miss = want.filter((n) => !exists(f(n)));
    if (miss.length) { warn(`film ${lang}: ${miss.length === 3 ? 'not there' : `${miss.join(', ')} missing`}; the page opens "Small things" with a picture instead`); continue; }
    if (!cover) {
      const wide = exists(f('cover-16x9.jpg')) ? f('cover-16x9.jpg') : findSource(PICTURES[0]);
      const tall = exists(f('cover-9x16.jpg')) ? f('cover-9x16.jpg') : null;
      const small = await sharp(wide).resize({ width: 640, height: 360, fit: 'cover', position: 'top' }).withXmp(record('film-cover')).jpeg({ quality: 70, mozjpeg: true }).toBuffer();
      const rel = `assets/film/cover-640-${hash(small, 8)}.jpg`; write(rel, small); note(rel, small, 'img');
      cover = { poster: BASE + rel, wide: await processImage('film-cover-wide', wide, pictureWidths), tall: tall ? await processImage('film-cover-tall', tall, [480, 720, 1080]) : null };
    }
    const forms = (ratio) => filmForms(lang, ratio).flatMap((n) => {
      const { rel, ...ours } = put(n, 'video'), there = filmMirrors.map((host) => ({ url: host + rel, type: ours.type }));
      return cfg.film?.ownFirst?.includes(lang) ? [ours, ...there] : [...there, ours];
    });
    films[lang] = { wide: forms('16x9'), tall: forms('9x16'), captions: put(want[2], 'meta').url, cover, poster: cover.poster };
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
  const src = findSource('poster-hero') || await sharp(placeholderPoster('hero')).png().toBuffer();
  const meta = await sharp(src).metadata();
  const [x0, y0, x1] = posters['poster-hero'].frame || [0, 0, 1, 1];
  const k = FW / ((x1 - x0) * meta.width);
  // the card's right side (OG.right of the frame) stands 58 px from the right edge, its middle (OG.mid) in the middle of the height
  const left = Math.round(W - 58 - OG.right * FW - x0 * meta.width * k), top = Math.round(H / 2 - OG.mid * FW * 0.75 - y0 * meta.height * k);
  const iw = Math.round(meta.width * k), ih = Math.round(meta.height * k);
  const cx = Math.max(0, -left), cy = Math.max(0, -top);
  const card = await sharp(await sharp(src).resize({ width: iw, height: ih }).png().toBuffer())
    .extract({ left: cx, top: cy, width: Math.min(iw - cx, W - Math.max(0, left)), height: Math.min(ih - cy, H - Math.max(0, top)) }).png().toBuffer();
  const hLines = headLines(headline, 14);
  // the longest line is measured as it is drawn: 350 px, clear of the switch at the side of the card
  const drawn = async (s) => (await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="220"><text x="40" y="150" font-family="Inter" font-weight="800" font-size="100" letter-spacing="-4">${esc(s)}</text></svg>`)).trim().toBuffer({ resolveWithObject: true })).info.width;
  const size = Math.min(74, Math.floor(35000 / Math.max(...await Promise.all(hLines.map(drawn)))));
  // the block of the headline, from the top of its capitals to its last baseline, has its middle where the card has its own
  const base = Math.round(H / 2 - (hLines.length - 1) * size * 1.03 / 2 + size * 0.364);
  const head = hLines.map((l, i) => `<tspan x="60" dy="${i ? Math.round(size * 1.03) : 0}">${esc(l)}</tspan>`).join('');
  // The poster is made without the clock, which the page draws over it; a share picture has no page, so the start page stands on
  // its display, as in the colour stills: laid on the display's four corners by the nearest affine map (off by under 2 px)
  let start = '';
  if (posters['poster-hero'].display && exists(path.join(STUDIO_UI, 'boot.png'))) {
    const c = posters['poster-hero'].display.split(' ').map((v, i) => (i % 2 ? top + v * ih : left + v * iw));
    const [ax, ay, bx, by] = [2, 3, 4, 5].map((i) => (i < 4 ? c[i] + c[i + 2] - c[i - 2] - c[i + 4] : c[i] + c[i + 2] - c[i - 4] - c[i - 2]) / 2);
    const [mx, my] = [0, 1].map((i) => (c[i] + c[i + 2] + c[i + 4] + c[i + 6]) / 4);
    const png = await sharp(path.join(STUDIO_UI, 'boot.png')).resize({ width: 480 }).png().toBuffer();
    const [r, cut] = (posters['poster-hero'].window || '0 0 1 1 0.13 0.13').split(' ').slice(4).map((v) => v * 172);
    const edge = `M${2 + cut} 2H${318 - r}A${r} ${r} 0 0 1 318 ${2 + r}V${170 - r}A${r} ${r} 0 0 1 ${318 - r} 170H${2 + r}A${r} ${r} 0 0 1 2 ${170 - r}V${2 + cut}Z`;
    start = `<g transform="matrix(${[ax / 320, ay / 320, bx / 172, by / 172, mx - (ax + bx) / 2, my - (ay + by) / 2].map((v) => v.toFixed(5)).join(' ')})"><clipPath id="d"><path d="${edge}"/></clipPath>
<g clip-path="url(#d)"><rect width="320" height="172" fill="#000"/><image href="data:image/png;base64,${png.toString('base64')}" width="320" height="172" opacity="0.945"/></g></g>`;
  }
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${start}
<text x="60" y="${base}" font-family="Inter" font-weight="800" font-size="${size}" letter-spacing="${(size * -0.04).toFixed(1)}" fill="#1C1B1F">${head}</text></svg>`);
  const out = await sharp(Buffer.from(sweepSvg(W, H, 540)))
    .composite([{ input: card, left: Math.max(0, left), top: Math.max(0, top) }, { input: svg, left: 0, top: 0 }]).flatten({ background: GROUNDS.paper }).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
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

const LOCALE = { en: 'en_US', fr: 'fr_FR', es: 'es_ES' };
const HTMLLANG = { en: 'en-US', fr: 'fr', es: 'es' };
const STATES = ['check-mail', 'confirmed', 'left', 'link-expired', 'invalid', 'busy', 'error'];

function makeCtx(lang, used, { kind = 'home', state = null } = {}) {
  const tree = copies[lang];
  const leaves = flatten(tree);
  const pathFor = (l) => kind === 'privacy' ? `${l}/privacy/` : kind === 'result' ? `${l}/list/${state}/` : kind === '404' ? `${l}/` : `${l}/`;
  const homeFor = (l) => `${l}/`;
  const links = { ...cfg.links, privacy: BASE + `${lang}/privacy/`, home: BASE + `${lang}/`, form: BASE + `${lang}/#top` };
  const fill = (s) => (ADDRESS ? String(s).replace(/\{company_address\}/g, ADDRESS) : String(s).replace(/(?:(?:,| ·) )?\{company_address\},?/g, ''))
    .replace(/\{company_name\}/g, company('name', lang)).replace(/\{company_email\}/g, company('email', lang));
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
    lang, langs: cfg.site.languages, cfg, locale: LOCALE[lang] || lang, htmlLang: HTMLLANG[lang] || lang, base: BASE,
    isHome: kind === 'home', alternates: kind === 'home' || kind === 'privacy', path: pathFor(lang), pathFor, homeFor,
    url: (p) => BASE + p, abs: (p) => cfg.site.origin.replace(/\/$/, '') + BASE + p,
    t: (k, max) => { const s = get(k); check(k, s, max); return md(s); },
    ta: (k, max) => { const s = get(k); check(k, s, max); return esc(plain(s)); },
    raw: (k) => get(k),
    // the English text of a key (the display is drawn in English on every page), filled like the page's own
    en: (k) => { if (!(k in enLeaves)) { err(`copy en: missing key ${k} (needed for the display)`); return get(k); } get(k); return fill(enLeaves[k]); },
    use: (k, max) => { const s = get(k); check(k, s, max); return ''; },
    has: (k) => k in leaves || getTree(k) !== undefined,
    n: (k) => { const v = getTree(k); if (!Array.isArray(v)) { err(`copy ${lang}: ${k} should be a list`); return 0; } return v.length; },
    tree: (k) => { const v = getTree(k); if (v == null) err(`copy ${lang}: missing key ${k}`); return v || {}; },
    poster: (pose) => posters[`poster-${pose}`],
    film: films[lang] || null,
    warn: (m) => { if (!warnings.includes(m)) warn(m); },
    img: (name) => images[name] || images[PICTURES[0]],
    asset: (rel) => BASE + (rel === 'icon.svg' ? iconRel : rel),
    css: CSS, boot: BOOT, speech: { ...speech, late: (cfg.speech?.wholesFirst || []).includes(lang) ? 'mirrors' : 'wholes' }, policy: policy(kind === 'home'), robots: RELEASE || REDIRECT ? null : 'noindex',       // a draft on a public address must not stand beside the page in a search
    // form.js stands first and small: the field works before the rest has arrived
    scripts: [FORM, MAIN].filter(Boolean).map((f) => `<script type="module" src="${BASE + f}"></script>`).join(''),
    preload: fontFiles.filter((f) => /inter/.test(f)).map((f) => `<link rel="preload" href="${BASE + f}" as="font" type="font/woff2" crossorigin>`).join(''),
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
  for (const k of ks) if (!ms.has(k) && !OPTIONAL.has(k)) err(`copy ${m}: missing key ${k} (present in ${l})`);
}
for (const p of pages) { const b = Buffer.from(p.html); write(p.rel, b); note(p.rel, b, 'html'); }

// Visible words of the landing page. Few words are a decision of the owner's: every word that stands on the page counts, except those
// marked data-uncounted (what stands on things: the diary lines, the page, Lea's note, the names of the parts; the address and the legal
// paragraph of the foot; what only an answer brings) and those that only a screen reader reads (.vh, the skip link, hidden parts).
function visibleWords(html) {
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
  const text = out.replace(/&(amp|lt|gt|quot|nbsp);/g, ' ');
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
}
const words = {};
for (const p of pages) if (p.home && p.rel !== 'index.html') {
  const list = visibleWords(p.html), max = cfg.budgets.words?.[p.lang];
  words[p.lang] = list.length;
  if (max && list.length > max) err(`words: the ${p.lang} page shows ${list.length} words; at most ${max}`);
  if (argv.words) console.log(`  words ${p.lang}: ${list.join(' ')}`);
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
    for (const v of Object.values(flatten(tree))) for (const ch of String(v)) if (!inFont(ch.codePointAt(0))) missing.add(ch);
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
    ['Lucide', '', 'https://github.com/lucide-icons/lucide', 'icons on the display of the card', text(STUDIO_UI, 'lucide/LICENSE')],
    ['OpenTendo-AGB', '', 'https://github.com/Redherring32/OpenTendo-AGB', 'geometry of the key contacts on the board that the open view shows, adapted', 'Creative Commons Attribution-ShareAlike 4.0 International: https://creativecommons.org/licenses/by-sa/4.0/'],
    ['Inter', '', 'https://github.com/rsms/inter', 'the typeface, cut down to the characters of this page', font('OFL-Inter.txt')],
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
const variant = (rec, w, fmt = 'avif') => rec.variants.filter((v) => v.fmt === fmt).sort((a, b) => Math.abs(a.w - w) - Math.abs(b.w - w))[0];
const homeRel = `${cfg.site.defaultLanguage}/index.html`;
// the poster of the first screen at the width that a 1920 px window asks for (its 4:3 frame is 56 % of the window)
const heroPoster = variant(posters['poster-hero'], 1067 * posters['poster-hero'].wider);
const interFont = fontFiles.find((f) => /inter/.test(f));
const critical = size(homeRel) + (interFont ? size(interFont) : 0) + (heroPoster ? heroPoster.bytes : 0);
const fvJs = [...firstViewJs].reduce((s, r) => s + size(r), 0);
const pixelFont = fontFiles.find((f) => /pixel/.test(f));
// The poster of the gesture lies within the browser's lazy-load distance (1250 px below the window): it counts, at the width a 1920 px
// window asks for. The pictures of "Small things" lie two screens further down and do not. The speech files come with the first press on A.
const nextPoster = variant(posters['poster-gesture'], 1200 * posters['poster-gesture'].wider);
const firstView = critical + fvJs + (FORM ? size(FORM) : 0) + (pixelFont ? size(pixelFont) : 0) + (nextPoster ? nextPoster.bytes : 0);
const allJs = [...files].filter(([r, f]) => f.kind === 'js' || (f.kind === 'asset' && !r.endsWith('.svg'))).reduce((s, [, f]) => s + f.br, 0);
const allImg = Object.values(images).concat(Object.values(posters)).reduce((s, rec) => s + (variant(rec, 1280)?.bytes || 0), 0);
const allFonts = fontFiles.reduce((s, r) => s + size(r), 0);
const whole = size(homeRel) + allFonts + allJs + allImg;
const budgets = [
  ['HTML, CSS, fonts, first poster, boot', critical, cfg.budgets.critical],
  ['everything on first view', firstView, cfg.budgets.firstView],
  ['the whole page', whole, cfg.budgets.page],
];
for (const [name, v, max] of budgets) if (v > max) err(`budget: ${name} is ${kb(v)}, more than ${kb(max)}`);

// ---- report ---------------------------------------------------------------------------------------------
const cssBr = br(Buffer.from(CSS));
console.log(`ANet Card site · base ${BASE} · ${Object.keys(copies).join(', ') || 'no language'} · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
console.log(`  HTML ${homeRel} ${kb(size(homeRel))} gzip (inline CSS ${kb(cssBr)} br, boot ${kb(br(Buffer.from(BOOT)))} br)`);
console.log(`  fonts ${fontFiles.map((f) => `${path.basename(f)} ${kb(size(f))}`).join(', ')}`);
console.log(`  js ${jsFiles.map((f) => `${path.basename(f)} ${kb(size(f))}${firstViewJs.has(f) ? '*' : ''}`).join(', ')}  (* first view)${sceneEntry ? '' : '  [no scene yet]'}`);
console.log(`  first view: html ${kb(size(homeRel))}, inter ${kb(interFont ? size(interFont) : 0)}, poster ${kb(heroPoster?.bytes || 0)}, next poster ${kb(nextPoster?.bytes || 0)}, scripts and models ${kb(fvJs)}, form ${kb(FORM ? size(FORM) : 0)}`);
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
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8' };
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
