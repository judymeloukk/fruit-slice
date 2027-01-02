// npm install, then:
//   node build.mjs          ->  "Fruit Slice.html", the whole game in one file that works without internet
//   node build.mjs --web    ->  public/, the same game for a website: a tiny page, with the heavy files next to it in small pieces
import * as esbuild from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync as read, rmSync, writeFileSync as put } from 'node:fs';
import { gzipSync } from 'node:zlib';

const web = process.argv.includes('--web'), debug = process.argv.includes('--debug');
const base = { bundle: true, write: false, minify: !debug, target: 'chrome110', legalComments: 'none', logLevel: 'error', format: 'iife' };

/** Change a text in exactly one place, or stop. */
const swap = (s, a, c) => { if (s.split(a).length !== 2) throw new Error('not found once: ' + a); return s.replace(a, () => c); };

// The hand tracking runs in workers. Their code travels inside the main script as text.
const worker = (await esbuild.build({ ...base, entryPoints: ['src/worker.js'], define: { __DEBUG__: String(debug) } })).outputFiles[0].text;
const workerCode = { name: 'worker', setup(b) {
  b.onResolve({ filter: /^worker:code$/ }, () => ({ path: 'w', namespace: 'w' }));
  b.onLoad({ filter: /.*/, namespace: 'w' }, () => ({ contents: worker, loader: 'text' }));
} };

// On a website the heavy files are fetched by src/net.js, and the start screen shows how far that is.
const online = { name: 'online', setup(b) {
  const swaps = {
    'main.js': [
      ["say('Getting ready to follow your hands…');", "net.show((n) => say(n < 100 ? `Loading the game… ${n}%` : 'Getting ready to follow your hands…'));"],
      ['tracker.start(); game.menu();', "net.show(null); say(''); tracker.start(); game.menu();"],
    ],
    'tracker.js': [
      ['const el = document.getElementById(id), b64 = el.textContent.trim();', ''],
      ['const raw = Uint8Array.fromBase64 ? Uint8Array.fromBase64(b64) : Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));', ''],
      ['new Response(new Blob([raw]).stream()', 'new Response((await net.get(id)).stream()'],
    ],
  };
  b.onLoad({ filter: /[\\/](main|tracker)\.js$/ }, ({ path }) => ({ contents: swaps[path.split(/[\\/]/).pop()].reduce((s, [a, c]) => swap(s, a, c), read(path, 'utf8')), loader: 'js' }));
} };

const main = (await esbuild.build({ ...base, entryPoints: ['src/main.js'], define: { __DEBUG__: String(debug) }, plugins: web ? [workerCode, online] : [workerCode] })).outputFiles[0].text;
const css = `@font-face{font-family:"Slice Hand";src:url(data:font/woff;base64,${read('assets/hand.woff').toString('base64')}) format("woff")}` + read('src/style.css', 'utf8');
const engine = 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal';
const heavy = { 'd-loader': engine + '.js', 'd-wasm': engine + '.wasm', 'd-model': 'assets/hand_landmarker.task', 'd-face': 'assets/blaze_face_short_range.tflite' };
let html = swap(read('src/index.html', 'utf8'), '/*CSS*/', css);

if (debug) html = swap(html, 'connect-src blob: data:', 'connect-src ws://localhost:* blob: data:'); // tests bring their own battle server
if (!web) {
  html = swap(html, '/*JS*/', main.replaceAll('</script', '<\\/script'));
  html = swap(html, '<!--DATA-->', Object.entries(heavy).map(([id, f]) => `<script type="text/plain" id="${id}">${gzipSync(read(f), { level: 9 }).toString('base64')}</script>`).join('\n'));
  const out = debug ? 'debug.html' : 'Fruit Slice.html'; put(out, html); console.log(out, (html.length / 1e6).toFixed(1) + ' MB');
} else {
  const list = {}, size = 300000; rmSync('public', { recursive: true, force: true }); mkdirSync('public/d', { recursive: true });
  for (const id of ['code', 'd-loader', 'd-face', 'd-wasm', 'd-model']) {
    const all = gzipSync(id === 'code' ? main : read(heavy[id]), { level: 9 }); list[id] = [];
    for (let i = 0; i < all.length; i += size) { const piece = all.subarray(i, i + size), name = createHash('sha1').update(piece).digest('hex').slice(0, 12) + '.bin'; put('public/d/' + name, piece); list[id].push({ name, size: piece.length }); }
  }
  html = swap(html, 'connect-src ', "connect-src 'self' "); html = swap(html, 'The only thing this page may talk to is the Fruit Battle server, and only about scores:', 'This page fetches its own files and talks to the Fruit Battle server, only about scores:');
  html = swap(html, '<!--DATA-->', ''); html = swap(html, '/*JS*/', swap(read('src/net.js', 'utf8').replaceAll('\r', ''), '/*LIST*/{}', JSON.stringify(list))); put('public/index.html', html);
  console.log('public/', (html.length / 1e3).toFixed(1) + ' KB page,', Object.values(list).flat().length, 'pieces');
}
