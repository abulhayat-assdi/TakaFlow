import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = 'apps/web/dist';
const assets = (await readdir(root + '/assets')).filter((name) =>
  /\.(js|css|woff2|svg)$/.test(name),
);
const index = await readFile(root + '/index.html', 'utf8');
const cache =
  'takaflow-shell-' +
  createHash('sha256')
    .update(index + assets.join(','))
    .digest('hex')
    .slice(0, 20);
await writeFile(
  root + '/offline-sw.js',
  `
const name=${JSON.stringify(cache)};
const assets=new Set(${JSON.stringify(assets.map((f) => '/assets/' + f))});
self.addEventListener('install', event=>{
 event.waitUntil(caches.open(name).then(cache=>cache.addAll(['/index.html',...assets])));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('takaflow-shell-')&&key!==name).map(key=>caches.delete(key)))));
});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==location.origin)return;
 if(assets.has(url.pathname)){event.respondWith(caches.match(event.request).then(cached=>cached??fetch(event.request)));return;}
 if(event.request.mode==='navigate'&&!/^\\/(api|billing|health)(\\/|$)/.test(url.pathname)){
  event.respondWith(fetch(event.request).catch(()=>caches.open(name).then(cache=>cache.match('/index.html'))));
 }
});`,
);
