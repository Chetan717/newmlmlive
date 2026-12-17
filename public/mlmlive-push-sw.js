// Dedicated scope. Leave the offline worker and its caches untouched.
self.addEventListener("push", event => {
  let data;
  try { data = event.data.json().data; } catch { return; }
  if (data?.mlmlivePush !== "1") return;
  event.waitUntil(self.registration.showNotification(data.title || "MLM LIVE", {
    body: data.body || "", icon: "/mlmboo2.ico",
    ...(data.imageUrl?.startsWith("https://") ? { image: data.imageUrl } : {}),
    data: { url: data.url },
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL("/", self.location.origin);
  try {
    const input = new URL(event.notification.data?.url);
    const template = input.searchParams.get("pushTemplate"), graphic = input.searchParams.get("pushGraphic");
    if (input.origin === target.origin && [template, graphic].every(v => v && /^[\w-]{1,128}$/.test(v))) {
      target.searchParams.set("pushTemplate", template);
      target.searchParams.set("pushGraphic", graphic);
      const type = input.searchParams.get("pushType"), mainType = input.searchParams.get("pushMain");
      if (type && /^[\w-]{1,128}$/.test(type) && ["General", "MLM"].includes(mainType)) {
        target.searchParams.set("pushType", type);
        target.searchParams.set("pushMain", mainType);
      }
    }
  } catch { /* General notifications go home. */ }
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const home = list.find(c => {
      const url = new URL(c.url);
      return url.origin === target.origin && url.pathname === "/" && !url.search;
    });
    if (home?.navigate) {
      try {
        const opened = await home.navigate(target.href);
        if (opened) return opened.focus();
      } catch { /* A tab may have closed. */ }
    }
    return self.clients.openWindow(target.href);
  })());
});
