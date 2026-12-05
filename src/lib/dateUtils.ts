/**
 * Safari-safe date utilities.
 *
 * Safari misparses ISO date-only strings ("YYYY-MM-DD") as UTC midnight,
 * causing off-by-one-day errors and blank dates.  All helpers here use
 * parseDateSafe() so they work correctly on Safari, Chrome, and Firefox.
 *
 * toLocaleDateString / toLocaleString with locale tags are also unreliable
 * on Safari, so we format manually using a fixed month-name array.
 */

const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTHS_LONG  = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAYS_LONG    = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

/**
 * Parse a date string safely on Safari.
 * - Date-only strings ("YYYY-MM-DD") are converted to slash format so Safari
 *   treats them as local time rather than UTC midnight.
 * - ISO datetime strings that already contain "T" are passed through as-is.
 */
export function parseDateSafe(dateStr: string | null | undefined): Date {
  if (!dateStr) return new Date(NaN);
  if (dateStr.includes('T')) return new Date(dateStr);
  // Replace dashes → slashes: Safari parses "YYYY/MM/DD" as local time
  return new Date(dateStr.replace(/-/g, '/'));
}

/**
 * Format a date string as "DD Mon YYYY"  (e.g. "05 Jan 2026")
 * Equivalent to toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })
 */
export function formatDateShort(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = parseDateSafe(dateStr);
  if (isNaN(d.getTime())) return '—';
  const day   = String(d.getDate()).padStart(2, '0');
  const month = MONTHS_SHORT[d.getMonth()];
  const year  = d.getFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Format a date string as "D Month YYYY"  (e.g. "5 January 2026")
 * Equivalent to toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' })
 */
export function formatDateLong(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = parseDateSafe(dateStr);
  if (isNaN(d.getTime())) return '—';
  return `${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Format a date string as "Weekday, D Month YYYY"  (e.g. "Monday, 5 January 2026")
 * Equivalent to toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' })
 */
export function formatDateFull(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = parseDateSafe(dateStr);
  if (isNaN(d.getTime())) return '—';
  return `${DAYS_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Format a Date object (already constructed) as "D Month YYYY"
 * Used when you already have a Date instance (e.g. new Date()).
 */
export function formatDateObjLong(d: Date): string {
  if (isNaN(d.getTime())) return '—';
  return `${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Format a Date object as "HH:MM"  (24-hour, zero-padded)
 * Equivalent to toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' })
 */
export function formatTime(d: Date): string {
  if (isNaN(d.getTime())) return '—';
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * Format a date string as "D Month YYYY, HH:MM"
 * Equivalent to toLocaleString('en-GB', { day:'2-digit', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit' })
 */
export function formatDateTimeLong(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = parseDateSafe(dateStr);
  if (isNaN(d.getTime())) return '—';
  return `${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}, ${formatTime(d)}`;
}
