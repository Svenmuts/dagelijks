// Meldingen (optioneel). Op iPhone werkt dit alleen als de app op je beginscherm staat (iOS 16.4+).
import * as S from './store.js';

export const supported = () => 'Notification' in window && 'serviceWorker' in navigator;

export async function enable() {
  if (!supported()) return { ok: false, reason: 'unsupported' };
  let p = Notification.permission;
  if (p === 'default') p = await Notification.requestPermission();
  const ok = p === 'granted';
  S.update(s => { s.settings.notifications = ok; });
  return { ok, reason: ok ? null : p };
}
export function disable() { S.update(s => { s.settings.notifications = false; }); }

export async function notify(title, body) {
  if (!S.get().settings.notifications || !supported() || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'dagelijks' });
  } catch (e) { console.warn('notify', e); }
}

// Herinneringen terwijl de app open staat of net weer geopend wordt.
const sent = new Set();
export function reminderTick() {
  const st = S.get();
  if (!st.settings.notifications) return;
  const now = new Date(), d = S.today();
  const hm = n => `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
  const soon = new Date(now.getTime() + 15 * 60000);
  st.items.filter(i => i.date === d && i.time && !i.done).forEach(i => {
    const key = i.id + i.time;
    if (sent.has(key)) return;
    if (i.time > hm(now) && i.time <= hm(soon)) {
      sent.add(key);
      notify(i.kind === 'event' ? `Zo: ${i.title}` : `Bijna tijd: ${i.title}`, `Om ${i.time}`);
    }
  });
}
