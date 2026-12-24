const canNotify = () => "Notification" in window;

export async function askToNotify() {
  if (!canNotify()) return false;
  if (Notification.permission === "default") await Notification.requestPermission();
  return Notification.permission === "granted";
}

export function notify(title: string, body: string) {
  navigator.vibrate?.([200, 100, 200]);
  if (!canNotify() || Notification.permission !== "granted") return;
  try {
    const note = new Notification(title, { body, tag: "tala" });
    note.onclick = () => window.focus();
  } catch {
    return;
  }
}
