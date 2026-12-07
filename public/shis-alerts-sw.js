// SHIS alerts. Shows the school's emergency alerts, approved notices and camp notices on a parent's phone,
// even when the portal is closed. It caches nothing and reads no health records.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "SHIS · Bal Bharati medical room";
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, {
        body: data.body || "Please open SHIS.",
        tag: data.tag || "shis-alert",
        renotify: true,
        requireInteraction: Boolean(data.emergency),
        vibrate: data.emergency ? [900, 250, 900, 250, 900, 250, 900, 250, 900] : [200],
        icon: "/care360-logo.png",
        badge: "/favicon.svg",
        data: { url: data.url || "/login?role=parent", emergency: Boolean(data.emergency) },
      });
      // An open portal starts its siren straight away.
      if (!data.emergency) return;
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of open) client.postMessage({ type: "shis-emergency" });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/login?role=parent";
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of open) {
        if (new URL(client.url).origin === self.location.origin) {
          if (event.notification.data && event.notification.data.emergency) client.postMessage({ type: "shis-emergency" });
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })(),
  );
});
