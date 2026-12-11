// Oriz push alerts service worker (Firebase Cloud Messaging web push).
// Registered only after the visitor presses "Get alerts", with the scope /firebase-cloud-messaging-push-scope,
// which matches no page. It has no fetch handler: it never caches or serves pages. It loads no scripts.
// FCM delivers {"notification": {...}, "fcmOptions": {"link": ...}} (see @firebase/messaging payload parsing).

const ORIGIN = self.location.origin;
const DEFAULT_LINK = `${ORIGIN}/blog/`;

function safeLink(value) {
  try {
    const url = new URL(typeof value === 'string' ? value : DEFAULT_LINK, ORIGIN);
    return url.origin === ORIGIN ? url.href : DEFAULT_LINK;
  } catch {
    return DEFAULT_LINK;
  }
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }
  const n = payload.notification || {};
  const data = payload.data || {};
  const title = String(n.title || data.title || 'Oriz');
  const link = safeLink(payload.fcmOptions?.link || n.click_action || data.link);
  event.waitUntil(
    self.registration.showNotification(title, {
      body: String(n.body || data.body || ''),
      icon: '/pwa-192.png',
      badge: '/pwa-192.png',
      tag: String(data.tag || n.tag || 'oriz'),
      data: { link },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = safeLink(event.notification.data?.link);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url === link && 'focus' in client) return client.focus();
      }
      return self.clients.openWindow(link);
    }),
  );
});
