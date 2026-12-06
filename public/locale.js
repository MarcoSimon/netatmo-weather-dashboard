/**
 * The page's language for numbers, times and weekdays, through `Intl`. Pure
 * and without DOM, so it is unit-tested from the modules that use it.
 *
 * One language per page: `app.js` sets it from `/api/settings` before the
 * first render, and the hourly reload picks up a change. Until then, and for
 * a tag the browser cannot use, the page stays German, like its words; the
 * fallback turns English together with the words (#12).
 */
const DEFAULT = 'de-DE';

let current;
let formats;

/**
 * Sets the language. A tag the browser does not know keeps German: left to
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
  formats = build(current);
}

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
  formats.numbers[digits].format(value).replace('-', '−');

/** A clock time as timetables print it: "08:05", "8:05 AM". */
export const formatClock = (utc) => formats.clock.format(utc * 1000);

/** A clock time as anyone reads a clock: "6:40", "6:40 AM". */
export const formatLooseClock = (utc) => formats.looseClock.format(utc * 1000);

/** A clock time to the second, for the diagnostics overlay. */
export const formatSeconds = (date) => formats.seconds.format(date);

/** The short name of a date's weekday: "Mo", "Mon", "lun.". */
export const formatWeekday = (date) => formats.weekday.format(date);

/** An age in whole units, with the language's plural: "vor 2 Tagen", "2 days ago". */
export const formatAgo = (count, unit) => formats.ago.format(-count, unit);

/** A duration in whole hours and minutes: "1 Std. 5 Min.", "1 hr 5 min". */
export function formatHoursMinutes(hours, minutes) {
  if (hours === 0) return formats.minutes.format(minutes);
  if (minutes === 0) return formats.hours.format(hours);
  return `${formats.hours.format(hours)} ${formats.minutes.format(minutes)}`;
}
