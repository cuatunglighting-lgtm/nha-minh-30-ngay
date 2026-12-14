/* Nhà mình 30 ngày – lưu sẵn giao diện để mở app tức thì.
 * Chỉ lưu file tĩnh cùng nguồn (HTML/CSS/JS/ảnh). KHÔNG BAO GIỜ lưu Apps Script hay dữ liệu.
 * Đổi phiên bản: sửa VERSION (trùng ?v= trong index.html) – cache cũ tự bị xoá. */
const VERSION = '2.3.1';
const CACHE = 'nha-minh-30-ngay-v' + VERSION;
const CORE = [
  './', 'index.html', 'manifest.webmanifest',
  'assets/css/style.css?v=' + VERSION,
  'assets/js/config.js?v=' + VERSION, 'assets/js/api.js?v=' + VERSION, 'assets/js/app.js?v=' + VERSION,
  'assets/images/branding/logo-264.webp', 'assets/images/branding/logo-96.webp', 'assets/images/branding/logo.png',
  'assets/images/branding/icon-192.png', 'assets/images/branding/favicon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.indexOf('nha-minh-30-ngay-') === 0 && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const NETWORK_FIRST = /(\/|index\.html|config\.js(\?.*)?|manifest\.webmanifest)$/;

function fromNetwork(req, timeout) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), timeout);
    fetch(req).then(res => {
      clearTimeout(t);
      if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      resolve(res);
    }, err => { clearTimeout(t); reject(err); });
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // Apps Script, CDN: đi thẳng mạng
  if (req.mode === 'navigate' || NETWORK_FIRST.test(url.pathname + url.search)) {
    // Trang chính và config: ưu tiên mạng (tối đa 1,5 giây), mất mạng/chậm thì dùng bản đã lưu
    e.respondWith(fromNetwork(req, 1500).catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(r => r || caches.match('index.html')).then(r => r || fetch(req))));
    return;
  }
  // CSS/JS có số phiên bản, ảnh: lấy bản đã lưu ngay, không có thì tải rồi lưu
  e.respondWith(caches.match(req).then(r => r || fromNetwork(req, 15000)));
});
