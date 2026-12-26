/* 由 sw_build.py 生成，勿手改 */
const CACHE = 'archive-cf94a315fc85069a';
const BASE = '/lit-archive/';
const LIST = ["assets/icon-180.png", "assets/icon-192.png", "assets/icon-512.png", "briefs_export.json", "cite_button_snippet.html", "index.html", "manifest.json", "papers/1.html", "papers/10.html", "papers/100.html", "papers/101.html", "papers/102.html", "papers/103.html", "papers/104.html", "papers/105.html", "papers/106.html", "papers/107.html", "papers/108.html", "papers/109.html", "papers/11.html", "papers/110.html", "papers/112.html", "papers/113.html", "papers/114.html", "papers/115.html", "papers/116.html", "papers/117.html", "papers/118.html", "papers/119.html", "papers/12.html", "papers/13.html", "papers/14.html", "papers/15.html", "papers/16.html", "papers/17.html", "papers/18.html", "papers/19.html", "papers/2.html", "papers/20.html", "papers/21.html", "papers/22.html", "papers/23.html", "papers/24.html", "papers/25.html", "papers/26.html", "papers/27.html", "papers/28.html", "papers/29.html", "papers/3.html", "papers/30.html", "papers/31.html", "papers/32.html", "papers/33.html", "papers/34.html", "papers/36.html", "papers/37.html", "papers/38.html", "papers/39.html", "papers/4.html", "papers/40.html", "papers/41.html", "papers/42.html", "papers/43.html", "papers/44.html", "papers/45.html", "papers/46.html", "papers/47.html", "papers/48.html", "papers/49.html", "papers/5.html", "papers/50.html", "papers/51.html", "papers/52.html", "papers/53.html", "papers/54.html", "papers/55.html", "papers/56.html", "papers/57.html", "papers/58.html", "papers/6.html", "papers/60.html", "papers/61.html", "papers/62.html", "papers/63.html", "papers/64.html", "papers/65.html", "papers/67.html", "papers/68.html", "papers/69.html", "papers/7.html", "papers/70.html", "papers/72.html", "papers/73.html", "papers/74.html", "papers/75.html", "papers/76.html", "papers/78.html", "papers/79.html", "papers/8.html", "papers/80.html", "papers/81.html", "papers/82.html", "papers/83.html", "papers/84.html", "papers/85.html", "papers/86.html", "papers/87.html", "papers/88.html", "papers/89.html", "papers/9.html", "papers/90.html", "papers/91.html", "papers/92.html", "papers/93.html", "papers/94.html", "papers/95.html", "papers/96.html", "papers/97.html", "papers/98.html", "papers/99.html", "quotes.html", "robots.txt", "subthemes/1-1.html", "subthemes/1-2.html", "subthemes/1-3.html", "subthemes/1-4.html", "subthemes/10-1.html", "subthemes/11-1.html", "subthemes/11-2.html", "subthemes/11-3.html", "subthemes/11-4.html", "subthemes/2-1.html", "subthemes/2-2.html", "subthemes/2-3.html", "subthemes/3-1.html", "subthemes/4-1.html", "subthemes/5-1.html", "subthemes/6-1.html", "subthemes/7-1.html", "subthemes/7-2.html", "subthemes/7-3.html", "subthemes/7-4.html", "subthemes/8-1.html", "subthemes/8-2.html", "subthemes/8-3.html", "subthemes/9-1.html", "tables/admission.html", "tables/definitions.html", "themes/1.html", "themes/10.html", "themes/11.html", "themes/2.html", "themes/3.html", "themes/4.html", "themes/5.html", "themes/6.html", "themes/7.html", "themes/8.html", "themes/9.html", "文献档案网站.html"];

// 规范化：去掉 ?v= 时间戳，避免每次构建都当新版本
function norm(u){ try { const x = new URL(u, self.location.href);
  x.search = ''; x.hash = ''; return x.href; } catch(e){ return u; } }

// 分批次补缓存：并发 93 个在弱网/代理下大量超时被吞，导致"不全库缓存"。
// 改成每批 5 个串行推进，单个失败重试 1 次，返回成功数。
async function ensureCache(){
  const c = await caches.open(CACHE);
  const existing = new Set((await c.keys()).map(r => norm(r.url)));
  const missing = LIST.filter(p => !existing.has(norm(BASE + p)));
  let ok = 0;
  for (let i = 0; i < missing.length; i += 5) {
    const batch = missing.slice(i, i + 5);
    const res = await Promise.all(batch.map(async p => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try { const resp = await fetch(BASE + p, {cache: 'no-store'});
          if (resp && resp.ok) { await c.put(norm(BASE + p), resp.clone()); return true; }
        } catch(e) {}
      }
      return false;
    }));
    ok += res.filter(Boolean).length;
  }
  return {missing: missing.length, cached: ok};
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    // install 只缓存最少核心页，快速完成注册——慢速网络下抓全库会让 SW 被判超时中断。
    // 全库缓存交给前台脚本（有完整网络栈、不受 SW install 超时限制）分批补。
    const c = await caches.open(CACHE);
    for (const p of ['', 'index.html', 'manifest.json']) {
      try { const r = await fetch(BASE + p); if (r.ok) await c.put(norm(BASE + p), r.clone()); }
      catch(e) {}
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('archive-') && k !== CACHE)
                         .map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// stale-while-revalidate：先回缓存，后台更新
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = norm(req.url);
    const hit = await cache.match(req.url) || await cache.match(key);
    const network = fetch(req).then(resp => {
      if (resp && resp.status === 200) cache.put(key, resp.clone());
      return resp;
    }).catch(() => null);
    if (hit) { network.catch(() => {}); return hit; }   // 离线/缓存命中：秒开，后台更新
    const fresh = await network;
    if (fresh) return fresh;
    // 完全离线且缓存没有：给个友好提示
    return new Response('<h1 style="font:18px system-ui;padding:40px">离线状态，此页尚未缓存。联网打开一次即可离线使用。</h1>',
      {status: 503, headers: {'Content-Type': 'text/html; charset=utf-8'}});
  })());
});

// 页面消息：CHECK_UPDATE 查版本；ENSURE_CACHE 后台补全全库缓存
self.addEventListener('message', e => {
  if (e.data === 'CHECK_UPDATE') {
    fetch(BASE + 'sw-manifest.json?t=' + Date.now(), {cache: 'no-store'})
      .then(r => r.json()).then(m => {
        if (m.version !== 'cf94a315fc85069a') self.skipWaiting();
      }).catch(() => {});
  } else if (e.data === 'ENSURE_CACHE') {
    ensureCache().catch(() => {});
  }
});
