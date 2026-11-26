/* SIMPUSKESWAN — service worker
   1) Menyimpan salinan aplikasi supaya bisa dibuka tanpa sinyal (setelah pernah dibuka sekali saat online)
   2) Menerima notifikasi HP (Firebase Cloud Messaging) saat aplikasi tertutup
   Letakkan berkas ini di FOLDER YANG SAMA dengan index.html. */
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyAT4bGsWNDfVZhNApP_TrbSu28AMMPnxyk",
  authDomain: "simpuskeswan-wilayah-ii.firebaseapp.com",
  projectId: "simpuskeswan-wilayah-ii",
  storageBucket: "simpuskeswan-wilayah-ii.firebasestorage.app",
  messagingSenderId: "210975115319",
  appId: "1:210975115319:web:6b214694e9268c01a057b2"
});
const messaging = firebase.messaging();

// Pesan dikirim sebagai "data" saja, lalu ditampilkan di sini (hindari notifikasi ganda)
messaging.onBackgroundMessage((payload)=>{
  const d = payload.data || {};
  self.registration.showNotification(d.judul || 'SIMPUSKESWAN', {
    body: d.isi || 'Ada aktivitas data baru',
    icon: d.ikon || undefined,
    tag: d.tag || 'simpuskeswan-aktivitas'
  });
});
self.addEventListener('notificationclick', (event)=>{
  event.notification.close();
  event.waitUntil(clients.matchAll({type:'window', includeUncontrolled:true}).then(list=>{
    for(const c of list){ if('focus' in c) return c.focus(); }
    return clients.openWindow('./');
  }));
});

/* ---- Cache aplikasi (hanya untuk membuka tanpa sinyal) ---- */
const CACHE = 'simpuskeswan-shell-v1';
self.addEventListener('install', (e)=>{
  self.skipWaiting();
  // Simpan halaman utama & halaman offline sejak awal (jika ada); gagal satu berkas tidak membatalkan yang lain
  e.waitUntil(caches.open(CACHE).then(ch=> Promise.all(['./','./index.html','./offline.html'].map(u=> ch.add(u).catch(()=>null)))));
});
self.addEventListener('activate', (e)=>{
  e.waitUntil(caches.keys().then(ks=> Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
const HOST_CDN = ['www.gstatic.com','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('fetch', (e)=>{
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  const sama = url.origin === self.location.origin;
  if(!sama && !HOST_CDN.includes(url.host)) return;          // Firestore/Auth tidak disentuh
  if(sama && /firebase-messaging-sw\.js$/.test(url.pathname)) return;
  const simpan = (res)=>{ if(res && res.ok){ const c = res.clone(); caches.open(CACHE).then(ch=>ch.put(req, c)); } return res; };
  if(req.mode === 'navigate' || (sama && /\.html?$/.test(url.pathname))){
    // Halaman aplikasi: selalu ambil versi terbaru bila online; bila offline pakai salinan terakhir
    e.respondWith(fetch(req).then(simpan).catch(async ()=> (await caches.match(req)) || (await caches.match('./index.html')) || (await caches.match('./')) || (await caches.match('./offline.html'))));
  }else{
    // Pustaka & font: pakai salinan dulu, perbarui di belakang layar
    e.respondWith(caches.match(req).then(r=>{ const jaringan = fetch(req).then(simpan).catch(()=>r); return r || jaringan; }));
  }
});
