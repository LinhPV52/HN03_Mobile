// sw_hien_truong.js — service worker cua ung dung hien truong HN03Grid (thu vien, ban 0.30.0; anh 03/12 20h46 + 20h51).
// Dat CUNG THU MUC voi trang ung dung tren may chu https. Viec lam:
//  1) Trang (cung nguon): mang truoc — co mang thi lay ban moi nhat va luu lai; mat mang / mang cham > 4 giay thi mo ban da luu.
//  2) O anh nen (Esri / OSM): co trong may thi dung luon, chua co thi tai roi luu (toi da 4000 o, bo o cu nhat).
// Khong luu tep du lieu (.json) — tep du lieu nam trong IndexedDB cua trang, khong qua day. Khong gui gi di dau.
const TRANG = 'hn03-ht-trang-v1', NEN = 'hn03-ht-nen-v1', TOI_DA_NEN = 4000, CHO_MANG_MS = 4000;
/* ht089: luu trang ngay luc cai (truoc day lan mo dau trang tai truoc khi co service worker nen chua duoc luu, phai mo 2 lan). Luu khong xong thi cai khong xong -> trang khong bao "da luu". GOC_TRANG = khoa chung cho './' va './index.html' */
const GOC_TRANG = new URL('./', self.location.href).href;
function khoaTrang(r){ const u = (r.url || r).split(/[?#]/)[0]; return u===GOC_TRANG || u===GOC_TRANG + 'index.html' ? GOC_TRANG : r; }
self.addEventListener('install', e=>{ self.skipWaiting(); e.waitUntil(fetch(GOC_TRANG, {cache: 'no-cache', credentials: 'same-origin'}).then(res=>{ if(!res.ok) throw new Error('trang ' + res.status); return caches.open(TRANG).then(ca=>ca.put(GOC_TRANG, res)); })); });
self.addEventListener('activate', e=>{ e.waitUntil(caches.keys()
  .then(ks=>Promise.all(ks.filter(k=>k.startsWith('hn03-ht-') && k!==TRANG && k!==NEN).map(k=>caches.delete(k))))
  .then(()=>self.clients.claim())); });
function trangDaLuu(r){ return caches.open(TRANG).then(ca=>ca.match(khoaTrang(r), {ignoreSearch: true}).then(x=>x || ca.match(r, {ignoreSearch: true}))); }
function layTrang(r){
  /* ht020 (anh 08/12 18h08 dong y): hoi lai may chu moi lan (no-cache = kiem ETag) -> ban moi dua len GitHub dung ngay, khong cho bo nho dem trinh duyet ~10 phut. Request dieu huong khong tao lai duoc kem tuy chon -> fetch theo url. */
  const mang = fetch(r.mode==='navigate' ? r.url : r, {cache: 'no-cache', credentials: 'same-origin'}).then(res=>{ if(res && res.ok){ const c = res.clone(); caches.open(TRANG).then(ca=>ca.put(khoaTrang(r), c)).catch(()=>{}); } return res; });
  const cham = new Promise(ok=>setTimeout(ok, CHO_MANG_MS)).then(()=>trangDaLuu(r));
  return Promise.race([mang.catch(()=>trangDaLuu(r)), cham.then(x=>x || mang)])
    .then(x=>x || trangDaLuu(r)).then(x=>x || mang).catch(()=>trangDaLuu(r).then(x=>x || new Response('Chưa có bản lưu của trang — mở 1 lần khi có mạng.', {status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}}))); }
let dangCat = false;
function catBot(ca){ if(dangCat) return; dangCat = true;
  ca.keys().then(ks=>Promise.all(ks.slice(0, Math.max(0, ks.length - TOI_DA_NEN)).map(k=>ca.delete(k)))).finally(()=>{ dangCat = false; }); }
self.addEventListener('fetch', e=>{ const r = e.request; if(r.method!=='GET') return; const u = new URL(r.url);
  if(u.origin===self.location.origin){ e.respondWith(layTrang(r)); return; }
  if(/(^|\.)arcgisonline\.com$|(^|\.)tile\.openstreetmap\.org$/.test(u.hostname)){
    e.respondWith(caches.open(NEN).then(ca=>ca.match(r).then(x=>x || fetch(r).then(res=>{ if(res && (res.ok || res.type==='opaque')){ ca.put(r, res.clone()); catBot(ca); } return res; })))); } });
