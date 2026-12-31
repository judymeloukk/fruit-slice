// node server/dev.mjs [port] [folder]  ->  the battle server (and the website, when a folder is given) on your own computer.
import { createReadStream, existsSync, statSync } from 'node:fs'; import { join, normalize } from 'node:path'; import { battleServer } from './listen.js';
const [port = '8787', folder] = process.argv.slice(2), types = { html: 'text/html; charset=utf-8', bin: 'application/octet-stream' };
const page = (q, a) => { const path = new URL(q.url, 'http://x').pathname; if (!folder || path.startsWith('/api/')) return false; const f = join(folder, normalize(path === '/' ? '/index.html' : decodeURIComponent(path))); if (!existsSync(f) || !statSync(f).isFile()) return false; a.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'application/octet-stream' }); createReadStream(f).pipe(a); return true; };
battleServer({ page }).listen(+port, () => console.log('Fruit Battle server: ws://localhost:' + port + '/api/battle'));
