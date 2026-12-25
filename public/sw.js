// Android only shows notifications that come from a service worker. This one does nothing else.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const from = event.notification.data;
  const show = async () => {
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const page = open.find(({ url }) => url === from) ?? open[0];
    return page ? page.focus() : self.clients.openWindow(from);
  };
  event.waitUntil(show());
});
