/**
 * The page's language for numbers, times and weekdays, through `Intl`. Pure
 * and without DOM, so it is unit-tested from the modules that use it.
 *
 * One language per page: `app.js` sets it from `/api/settings` before the
 * first render, and the hourly reload picks up a change. Until then, and for
 * a tag the browser cannot use, the page is English, like its words.
 */
const DEFAULT = 'en';

let current;
let formats;

/**
 * Sets the language. A tag the browser does not know gives English: left to
 * itself, `Intl` would fall back to the device's language instead, and the
 * page would format differently on each wall.
 */
export function setLocale(tag) {
  let supported = [];
  try {
    supported = typeof tag === 'string' ? Intl.DateTimeFormat.supportedLocalesOf(tag) : [];
  } catch {
    // Malformed: keep the default.
  }
  current = supported[0] ?? DEFAULT;
  formats = null;
}

/**
 * Built on first use, not when the language is set: a date format keeps the
 * time zone it was made in, and a module loads before a test pins `TZ`.
 */
const use = () => (formats ??= build(current));

export const locale = () => current;

function build(tag) {
  const numbers = [0, 1, 2].map((digits) => new Intl.NumberFormat(tag, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
    // No sign on a value that rounds to zero: "−0,0 °C" reads like a
    // different temperature than "0,0 °C".
    signDisplay: 'negative',
  }));
  // A 24-hour clock pads the hour (08:05), a 12-hour one does not (8:05 AM).
  const twelveHours = /h1[12]/.test(new Intl.DateTimeFormat(tag, { hour: 'numeric' }).resolvedOptions().hourCycle);
  const unit = (name) => new Intl.NumberFormat(tag, { style: 'unit', unit: name, unitDisplay: 'short' });
  return {
    numbers,
    twelveHours,
    hour: new Intl.DateTimeFormat(tag, { hour: 'numeric' }),
    clock: new Intl.DateTimeFormat(tag, { hour: twelveHours ? 'numeric' : '2-digit', minute: '2-digit' }),
    looseClock: new Intl.DateTimeFormat(tag, { hour: 'numeric', minute: '2-digit' }),
    seconds: new Intl.DateTimeFormat(tag, { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    weekday: new Intl.DateTimeFormat(tag, { weekday: 'short' }),
    ago: new Intl.RelativeTimeFormat(tag, { style: 'short', numeric: 'always' }),
    hours: unit('hour'),
    minutes: unit('minute'),
  };
}

setLocale(DEFAULT);

/**
 * A number with a fixed number of decimals (0–2): 21,3 or 21.3. Negative
 * values get a real minus sign; a hyphen is too short to read from two metres.
 */
export const formatNumber = (value, digits) =>
  use().numbers[digits].format(value).replace('-', '\u2212');

/** A clock time as timetables print it: "08:05", "8:05 AM". */
export const formatClock = (utc) => use().clock.format(utc * 1000);

/** A clock time as anyone reads a clock: "6:40", "6:40 AM". */
export const formatLooseClock = (utc) => use().looseClock.format(utc * 1000);

/**
 * A full hour on its own, for a catalogue to use or not: "3 PM" on a 12-hour
 * clock, "15:00" on a 24-hour one. German says "15 Uhr" from the bare hour.
 */
export function formatHour(utc) {
  const { twelveHours, hour } = use();
  return twelveHours ? hour.format(utc * 1000) : formatClock(utc);
}

/** A clock time to the second, for the diagnostics overlay. */
export const formatSeconds = (date) => use().seconds.format(date);

/** The short name of a date's weekday: "Mo", "Mon", "lun.". */
export const formatWeekday = (date) => use().weekday.format(date);

/** An age in whole units, with the language's plural: "vor 2 Tagen", "2 days ago". */
export const formatAgo = (count, unit) => use().ago.format(-count, unit);

/** A duration in whole hours and minutes: "1 Std. 5 Min.", "1 hr 5 min". */
export function formatHoursMinutes(hours, minutes) {
  const { hours: inHours, minutes: inMinutes } = use();
  if (hours === 0) return inMinutes.format(minutes);
  if (minutes === 0) return inHours.format(hours);
  return `${inHours.format(hours)} ${inMinutes.format(minutes)}`;
}
