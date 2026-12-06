// Clock times and weekdays are local; pin the zone before any Date is made.
process.env.TZ = 'Europe/Berlin';

// The page in German, the language its tests read it in.
await import('./german.js');

const { test, afterEach } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { locale, setLocale, formatNumber, formatClock, formatHour, formatLooseClock } = await import('../public/locale.js');
const { formatAge, formatDuration } = await import('../public/format.js');
const { clockTime } = await import('../public/night.js');
const { weekMarks, WEEK_S } = await import('../public/chart.js');

/** Unix seconds of a local wall-clock time in Berlin. */
const local = (y, m, d, h, min = 0) => new Date(y, m - 1, d, h, min).getTime() / 1000;

// Every test file reads the page in German; leave this one the same way.
afterEach(() => setLocale('de-DE'));

/**
 * Which space `Intl` puts between a number and its unit or "AM" (plain, no-break
 * or narrow no-break) changes between ICU versions, and the wall's browser
 * does not share Node's. These tests are about the formats, so every space
 * counts as a plain one.
 */
const spaces = (value) => (typeof value === 'string' ? value.replace(/[\u00a0\u202f]/g, ' ') : value);

/** What each language makes of the same values, in the page's own functions. */
function sample() {
  const sunday = local(2025, 9, 14, 18);
  const result = {
    numbers: [formatNumber(-3.25, 1), formatNumber(-0.04, 1), formatNumber(1013.4, 0), formatNumber(1234.5, 1)],
    clocks: [formatClock(local(2025, 9, 12, 8, 5)), formatClock(local(2025, 9, 12, 23, 5)), clockTime(local(2025, 9, 12, 6, 40))],
    ages: [formatAge(30), formatAge(12 * 60), formatAge(3600), formatAge(86400), formatAge(3 * 86400)],
    durations: [formatDuration(25 * 60), formatDuration(3600), formatDuration(2 * 3600), formatDuration(3900)],
    weekdays: weekMarks(sunday - WEEK_S, sunday).labels.map((mark) => mark.label),
  };
  return Object.fromEntries(Object.entries(result).map(([key, values]) => [key, values.map(spaces)]));
}

test('German stays as the page printed it before Intl', () => {
  assert.equal(locale(), 'de-DE');
  assert.deepEqual(sample(), {
    numbers: ['\u22123,3', '0,0', '1013', '1234,5'],
    clocks: ['08:05', '23:05', '6:40'],
    ages: ['gerade eben', 'vor 12 Min.', 'vor 1 Std.', 'vor 1 Tag', 'vor 3 Tagen'],
    durations: ['25 Min.', '1 Std.', '2 Std.', '1 Std. 5 Min.'],
    weekdays: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  });
});

test('American English: a decimal point, a 12-hour clock and English plurals', () => {
  setLocale('en-US');
  assert.deepEqual(sample(), {
    numbers: ['\u22123.3', '0.0', '1013', '1234.5'],
    clocks: ['8:05 AM', '11:05 PM', '6:40 AM'],
    ages: ['gerade eben', '12 min. ago', '1 hr. ago', '1 day ago', '3 days ago'],
    durations: ['25 min', '1 hr', '2 hr', '1 hr 5 min'],
    weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  });
});

test('British English: a decimal point and a 24-hour clock', () => {
  setLocale('en-GB');
  assert.deepEqual(sample(), {
    numbers: ['\u22123.3', '0.0', '1013', '1234.5'],
    clocks: ['08:05', '23:05', '6:40'],
    ages: ['gerade eben', '12 min ago', '1 hr ago', '1 day ago', '3 days ago'],
    durations: ['25 mins', '1 hr', '2 hrs', '1 hr 5 mins'],
    weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  });
});

test('French: a decimal comma, a 24-hour clock and French plurals', () => {
  setLocale('fr-FR');
  assert.deepEqual(sample(), {
    numbers: ['\u22123,3', '0,0', '1013', '1234,5'],
    clocks: ['08:05', '23:05', '6:40'],
    ages: ['gerade eben', 'il y a 12 min', 'il y a 1 h', 'il y a 1 j', 'il y a 3 j'],
    durations: ['25 min', '1 h', '2 h', '1 h 5 min'],
    weekdays: ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'],
  });
});

test('a tag the browser does not know gives English instead of the device\'s language', () => {
  for (const tag of ['xx', 'english', '', null, undefined, 42]) {
    setLocale(tag);
    assert.equal(locale(), 'en', String(tag));
    assert.equal(formatNumber(1.5, 1), '1.5');
  }
});

test('an hour on its own: "3 PM" on a 12-hour clock, "15:00" on a 24-hour one', () => {
  const hours = () => [0, 8, 12, 15].map((h) => spaces(formatHour(local(2025, 9, 12, h))));
  setLocale('en-US');
  assert.deepEqual(hours(), ['12 AM', '8 AM', '12 PM', '3 PM']);
  setLocale('en-GB');
  assert.deepEqual(hours(), ['00:00', '08:00', '12:00', '15:00']);
  setLocale('en-DE');
  assert.deepEqual(hours(), ['00:00', '08:00', '12:00', '15:00']);
});

test('the formats follow a change of language at once', () => {
  setLocale('en-US');
  assert.equal(formatLooseClock(local(2025, 9, 12, 13, 0)), '1:00 PM');
  setLocale('de-DE');
  assert.equal(formatLooseClock(local(2025, 9, 12, 13, 0)), '13:00');
});
