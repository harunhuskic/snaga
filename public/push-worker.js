self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let data;
      try {
        data = event.data?.json();
      } catch {
        return;
      }
      if (!data || typeof data.title !== "string") return;
      await self.registration.showNotification(data.title.slice(0, 120), {
        body: typeof data.body === "string" ? data.body.slice(0, 300) : "",
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: typeof data.tag === "string" ? data.tag : "snaga-reminder",
        data: { path: data.path === "/#train" ? "/#train" : "/#progress" },
      });
    })(),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path =
    event.notification.data?.path === "/#train" ? "/#train" : "/#progress";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of windows)
        if (new URL(client.url).origin === self.location.origin) {
          await client.navigate(path);
          await client.focus();
          return;
        }
      await self.clients.openWindow(path);
    })(),
  );
});
