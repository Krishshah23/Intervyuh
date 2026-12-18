// Interview dates are calendar days stored as UTC midnight ("2026-09-03" is
// 2026-09-03T00:00:00Z). They must be read in UTC, or users west of UTC see
// the previous day and every save shifts the date back by one.

const DAY_MS = 24 * 60 * 60 * 1000;

const dateFormat = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const shortDateFormat = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const relativeFormat = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

function toDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "Sep 3, 2026" */
export function formatDate(value) {
  const date = toDate(value);
  return date ? dateFormat.format(date) : '';
}

/** "Sep 3" */
export function formatShortDate(value) {
  const date = toDate(value);
  return date ? shortDateFormat.format(date) : '';
}

/** "2026-09-03", for <input type="date"> and the API. */
export function toDateInputValue(value) {
  const date = toDate(value);
  return date ? date.toISOString().slice(0, 10) : '';
}

/** Today's date in the user's own timezone, as "YYYY-MM-DD". */
export function todayInputValue(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Whole days from the user's today to a calendar date (negative = past). */
export function daysFromToday(value, now = new Date()) {
  const date = toDate(value);
  if (!date) return null;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const target = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.round((target - today) / DAY_MS);
}

/** "today", "tomorrow", "in 3 days", "2 days ago" */
export function relativeDay(value, now = new Date()) {
  const days = daysFromToday(value, now);
  if (days === null) return '';
  return relativeFormat.format(days, 'day');
}

/** "5 minutes ago", for timestamps (not calendar dates). */
export function timeAgo(value, now = Date.now()) {
  const date = toDate(value);
  if (!date) return '';
  const seconds = Math.round((date.getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 45) return 'just now';
  if (abs < 3600) return relativeFormat.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return relativeFormat.format(Math.round(seconds / 3600), 'hour');
  return relativeFormat.format(Math.round(seconds / 86400), 'day');
}

/** A review interval in days, e.g. 10 minutes, "1 day", "3 wk". */
export function formatInterval(days) {
  if (typeof days !== 'number' || Number.isNaN(days)) return '';
  if (days < 1) return `${Math.max(1, Math.round(days * 24 * 60))} min`;
  if (days < 14) return `${Math.round(days)} day${Math.round(days) === 1 ? '' : 's'}`;
  if (days < 60) return `${Math.round(days / 7)} wk`;
  if (days < 365) return `${Math.round(days / 30)} mo`;
  return `${(days / 365).toFixed(1).replace(/\.0$/, '')} yr`;
}

export function formatRating(rating) {
  return typeof rating === 'number' ? `${rating}/10` : '—';
}
