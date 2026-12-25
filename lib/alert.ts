export const buzz = () => navigator.vibrate?.([120, 90, 120]);

const canNotify = () => "Notification" in window;

export async function askToNotify() {
  if (!canNotify()) return false;
  void navigator.serviceWorker?.register("/sw.js").catch(() => null);
  if (Notification.permission === "default") await Notification.requestPermission();
  return Notification.permission === "granted";
}

export async function notify(title: string, body: string) {
  navigator.vibrate?.([200, 100, 200]);
  if (!canNotify() || Notification.permission !== "granted") return;
  try {
    const worker = await navigator.serviceWorker?.getRegistration();
    if (worker?.active)
      return await worker.showNotification(title, { body, tag: "tala", data: location.href });
    const note = new Notification(title, { body, tag: "tala" });
    note.onclick = () => window.focus();
  } catch {
    return;
  }
}
