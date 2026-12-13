self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font:18px system-ui;background:#e9ede8;color:#173d35;padding:12vw"><h1>Lumivance</h1><p>暂时无法连接电脑。请检查 Wi-Fi 和本地服务。</p><a href="./">重新连接</a>',
    { headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'} }
  )));
});