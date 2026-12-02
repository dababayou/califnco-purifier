const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const dateTime = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// Indian digit grouping, for example 1,23,456
export const rupees = (n: number): string => '₹' + inr.format(n);

export const shortId = (id: string): string => '#' + id.slice(-6).toUpperCase();

export function formatTime(d: Date | null): string {
  return d ? dateTime.format(d) : 'Just now';
}

export function relativeTime(d: Date | null, now: number): string {
  if (!d) return 'syncing';
  const seconds = Math.max(0, Math.round((now - d.getTime()) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} d ago`;
}

export const pluralize = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

export const titleCase = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
