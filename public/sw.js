// Receives reminders and shows them. Almanac doesn't cache pages, so this does nothing else.

self.addEventListener('push', (event) => {
  const { title = 'Almanac', body = 'Time for a quick check-in.' } = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(title, { body, icon: '/icon-192.png', badge: '/icon-192.png', tag: 'almanac' }),
  );
});

// Tapping a reminder opens Almanac, or brings it forward if it's already open.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      return open ? open.focus() : self.clients.openWindow('/');
    }),
  );
});
