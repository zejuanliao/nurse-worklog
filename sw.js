/* 手术室护士工时记录 — 离线缓存 Service Worker
 * 策略：
 *  - 安装时预缓存应用外壳（index.html / icon.svg / manifest.json）
 *  - 同源 GET 请求：缓存优先，无缓存再走网络并回写缓存
 *  - 页面导航请求：优先缓存中的 index.html（断网也能打开）
 * 数据本身保存在浏览器 LocalStorage，与缓存无关。
 */
const CACHE = "nurse-pwa-v1";
const SHELL = ["index.html", "icon.svg", "manifest.json", "./", "index.html?utm=launch"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 页面导航：缓存优先，离线时回退到已缓存的 index.html
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match("index.html").then((r) => r || caches.match("./")))
    );
    return;
  }

  // 其它同源静态资源：缓存优先，缺失则取网络并写入缓存
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
