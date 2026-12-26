const whole = new Intl.NumberFormat('en-EG', { maximumFractionDigits: 0 });
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Cairo' });
const dayShort = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Cairo' });
const clock = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' });

export const num = n => whole.format(Math.round(n || 0));
export const money = n => `EGP ${num(n)}`;
/** 128400 -> "128k", for chart axes. */
export const short = n => n >= 1e6 ? `${+(n / 1e6).toFixed(1)}m` : n >= 1000 ? `${+(n / 1000).toFixed(n >= 1e4 ? 0 : 1)}k` : String(Math.round(n));
export const date = iso => day.format(new Date(iso));
export const dateShort = iso => dayShort.format(new Date(iso));
export const dateTime = iso => clock.format(new Date(iso));
export const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
export function ago(iso, now = Date.now()) {
  const s = Math.max(0, (now - new Date(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return plural(Math.floor(s / 86400), 'day') + ' ago';
  return date(iso);
}
export const saving = (price, was) => was > price ? Math.round((1 - price / was) * 100) : 0;
