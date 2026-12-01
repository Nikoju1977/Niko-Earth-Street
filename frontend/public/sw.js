// Online-first PWA. No game, API, audio, video, location or private data cached.
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("fetch",event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=="GET"||req.mode!=="navigate"||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 if(u.pathname.includes("/api/"))return;
 event.respondWith(fetch(req).catch(()=>new Response('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NIKO Earth – Hors connexion</title><body style="font:18px system-ui;background:#0c1218;color:#eaf7f4;padding:2rem"><h1>NIKO Earth Street</h1><p>Connexion nécessaire pour charger le monde 3D, les salons et les flux multimédias.</p><button onclick="location.reload()">Réessayer</button></body></html>',{status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})));
});
