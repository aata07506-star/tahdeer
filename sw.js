const C='tahdeer-v16';
const SHELL=['./','index.html','style.css','core.js','worker.js','wfield.js','admin.js','afield.js','amedia.js','adisc.js','ps.js','brand.js','aexec.js','atruck.js','nav.js','main.js','i18n.js','acc.html','acc.css','theme.css','icons.js','acc.js','acc2.js','acc3.js','acc.json','manifest.json','icon-192.png','https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.hostname.endsWith('supabase.co'))return;
  // الشبكة أولاً ثم النسخة المحفوظة (عشان التحديثات توصل)
  e.respondWith(fetch(e.request).then(r=>{if(r.ok||r.type==='opaque'){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
});
