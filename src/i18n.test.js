// Clock times in the forecast and the window reason are local; pin the zone before any Date is made.
process.env.TZ = 'Europe/Berlin';

// The page in German, the language its tests read it in.
await import('./german.js');

const { test, afterEach } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readdir } = await import('node:fs/promises');
// The namespace, not a destructured copy: `words` is a live binding.
const i18n = await import('../public/i18n.js');
const { LANGUAGES, languageOf, loadCatalogue, pageLocale, pinnedLocale, useCatalogue } = i18n;
const { default: de } = await import('../public/i18n/de.js');
const { airingContent, formatDuration, otherRooms, serverLine, tileContent, windowContent } = await import('../public/format.js');
const { forecastContent } = await import('../public/forecast.js');
const { localMarks } = await import('../public/chart.js');
const { statusHint } = await import('../public/status.js');
const { powerHint } = await import('../public/power.js');

const CATALOGUES = new URL('../public/i18n/', import.meta.url);

afterEach(() => useCatalogue(de));

/** Every entry of a catalogue as `path → kind`, the kind being `string`, `function` or `array`. */
function shape(catalogue, prefix = '') {
  return Object.entries(catalogue).flatMap(([key, value]) => {
    const path = prefix + key;
    if (typeof value === 'function') return [[path, 'function']];
    if (Array.isArray(value)) return [[path, 'array']];
    if (value !== null && typeof value === 'object') return shape(value, `${path}.`);
    return [[path, typeof value]];
  });
}

test('every catalogue has the German entries, each of the same kind, and no others', async () => {
  const reference = new Map(shape(de));
  for (const file of await readdir(CATALOGUES)) {
    const { default: catalogue } = await import(new URL(file, CATALOGUES));
    const entries = new Map(shape(catalogue));
    const missing = [...reference.keys()].filter((path) => !entries.has(path));
    const extra = [...entries.keys()].filter((path) => !reference.has(path));
    const otherKind = [...reference].filter(([path, kind]) => entries.has(path) && entries.get(path) !== kind).map(([path]) => path);
    assert.deepEqual({ missing, extra, otherKind }, { missing: [], extra: [], otherKind: [] }, file);
  }
});

test('every catalogue file is a language the page can load, and the other way round', async () => {
  const files = (await readdir(CATALOGUES)).map((file) => file.replace(/\.js$/, '')).sort();
  assert.deepEqual(files, [...LANGUAGES].sort());
});

test('a language tag finds its catalogue by its language alone', () => {
  assert.equal(languageOf('de-DE'), 'de');
  assert.equal(languageOf('de-AT'), 'de');
  assert.equal(languageOf('DE'), 'de');
  for (const tag of ['xx', 'english', '', null, undefined]) assert.equal(languageOf(tag), null, String(tag));
});

test('a language without a catalogue gives English in the account\'s region', () => {
  assert.equal(pageLocale('de-DE'), 'de-DE');
  assert.equal(pageLocale('en-GB'), 'en-GB');
  assert.equal(pageLocale('es-ES'), 'en-ES');
  assert.equal(pageLocale('pt-BR'), 'en-BR');
  assert.equal(pageLocale('ja'), 'en');
  for (const tag of ['', 'not a tag', null, undefined]) assert.equal(pageLocale(tag), 'en', String(tag));
});

test('English: an hour as the clock writes it, and every sentence in English', async () => {
  const { default: en } = await import('../public/i18n/en.js');
  assert.equal(en.hour(15, '3 PM'), '3 PM');
  assert.equal(en.hour(15, '15:00'), '15:00');
  assert.equal(en.forecast.rainFrom('3 PM', 70), 'from 3 PM · 70 %');
  assert.equal(en.forecast.rainFrom(null, 70), 'now · 70 %');
  assert.equal(en.airing.ask(en.airing.water.drier('48'), en.airing.temperature.cooler),
    'No reason to air. Outside air would be only 48\u00a0% in here – airing dries the room. It is cooler outside – airing cools the room.');
  assert.equal(en.airing.co2(en.airing.caveat.hot), 'From 1000\u00a0ppm on, the air is stale. It is warmer outside – only briefly.');
});

test('French: hours as "15 h", French spacing, and every sentence in French', async () => {
  const { default: fr } = await import('../public/i18n/fr.js');
  assert.equal(pageLocale('fr-FR'), 'fr-FR');
  assert.equal(pageLocale('fr-CA'), 'fr-CA');
  assert.equal(languageOf('fr-BE'), 'fr');
  assert.equal(fr.hour(15, '15:00'), '15\u00a0h');
  assert.equal(fr.forecast.rainFrom(fr.hour(19, '19:00'), 83), 'dès 19\u00a0h · 83\u00a0%');
  assert.equal(fr.forecast.rainFrom(null, 83), 'en cours · 83\u00a0%');
  assert.equal(fr.airing.label.ask, 'Aérer\u202f?');
  assert.equal(fr.window.label, 'Fenêtre ouverte\u202f?');
  assert.equal(fr.airing.ask(fr.airing.water.drier('48'), fr.airing.temperature.cooler),
    'Pas de raison d’aérer. L’air extérieur n’aurait ici que 48\u00a0% – aérer assèche la pièce. Il fait plus frais dehors – aérer rafraîchit la pièce.');
  assert.equal(fr.airing.co2(fr.airing.caveat.hot), 'À partir de 1000\u00a0ppm, l’air est vicié. Il fait plus chaud dehors – brièvement seulement.');
});

test('a URL pins a language tag, and a malformed one pins nothing', () => {
  const pin = (search) => pinnedLocale(new URLSearchParams(search));
  assert.equal(pin('?lang=fr-FR'), 'fr-FR');
  assert.equal(pin('?lang=en-us'), 'en-US');
  assert.equal(pageLocale(pin('?lang=es')), 'en');
  for (const search of ['', '?lang=', '?lang=not a tag', '?mode=night']) assert.equal(pin(search), null, search);
});

test('a language without a catalogue keeps the current one', async () => {
  const marked = { ...de, title: 'marked' };
  useCatalogue(marked);
  assert.equal(await loadCatalogue('xx-YY'), false);
  assert.equal(i18n.words, marked);
  assert.equal(await loadCatalogue('de-CH'), true);
  assert.equal(i18n.words, de);
});

/**
 * German with every entry replaced by its own name: "«airing.label.air»", or
 * "«server.lostSince(vor 3 Min.)»" with the values a function was given.
 */
function marked(catalogue, prefix = '') {
  return Object.fromEntries(Object.entries(catalogue).map(([key, value]) => {
    const path = prefix + key;
    if (typeof value === 'function') return [key, (...values) => `«${path}(${values.join('|')})»`];
    if (Array.isArray(value)) return [key, value.map((_, i) => `«${path}.${i}»`)];
    if (value !== null && typeof value === 'object') return [key, marked(value, `${path}.`)];
    return [key, `«${path}»`];
  }));
}

/** The text of everything the page shows, without colours, tones and keys. */
function texts(value) {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(texts);
  if (value && typeof value === 'object') {
    return Object.entries(value).filter(([key]) => !['colour', 'tone', 'key'].includes(key)).flatMap(([, v]) => texts(v));
  }
  return [];
}

const local = (y, m, d, h, min = 0) => new Date(y, m - 1, d, h, min).getTime() / 1000;

test('no word on the page comes from anywhere but the catalogue', () => {
  useCatalogue(marked(de));
  const clock = { serverNowUtc: 10_000, fetchedAtMs: 0, nowMs: 0 };
  const recommendation = (fields) => ({
    inside: { temperature: 23.4, humidity: 62, water: 12.73, co2: 1180 },
    outside: { temperature: 25.06, humidity: 75, water: 17.31, inRoom: 83.2 },
    atUtc: 10_000,
    ...fields,
  });
  const ask = { action: 'ask', humid: false, warm: false, water: null, temperature: null };
  const guess = (why) => ({
    why, since: 10_000 - 25 * 60, until: null, atUtc: 10_000,
    from: { co2: 562, temperature: 24 }, now: { co2: 415, temperature: 23.46, outside: 20.94 },
  });
  const status = (fields) => ({ type: 'indoor', latest: { time_utc: 100 }, status: { time_utc: 100, reachable: true, ...fields } });
  const room = (id, name) => ({ id, type: 'indoor', name, latest: { time_utc: 10_000, values: { temperature: 21, humidity: 50 } } });
  const outdoor = { id: 9, type: 'outdoor', name: '9', latest: { time_utc: 10_000, values: { temperature: 5, humidity: 90 } } };
  const station = { latest: { time_utc: 10_000, values: { pressure: 1013 } } };
  const rainy = {};
  for (let h = 8; h < 24; h++) rainy[local(2025, 9, 13, h)] = { precipitation_probability: 70, precipitation: 0.5, wind_gusts: 80, apparent_temperature: 2 };
  const forecast = (rain) => {
    const hourly = [];
    for (let day = 0; day < 3; day++) {
      for (let h = 0; h < 24; h++) {
        const time_utc = local(2025, 9, 13 + day, h);
        hourly.push({ time_utc, temperature: 12, apparent_temperature: 12, precipitation_probability: 0, precipitation: 0, sunshine: h >= 7 && h < (rain ? 19 : 12) ? 3600 : 0, wind_gusts: 20, ...(rain ? rainy[time_utc] : {}) });
      }
    }
    const daily = [0, 1, 2].map((day) => ({
      time_utc: local(2025, 9, 13 + day, 0), temperature_max: 20, temperature_min: 10,
      precipitation_sum: 4, precipitation_probability_max: 60, sunshine: 3600,
    }));
    return { fetched_utc: local(2025, 9, 13, 7, 5), hourly, daily };
  };

  const shown = [
    ...['co2', 'humid', 'dry', 'hot', 'cool'].map((reason) => airingContent(recommendation({ action: 'air', reason }), clock)),
    airingContent(recommendation({ action: 'dont', reason: 'humid' }), clock),
    airingContent(recommendation({ action: 'brief', reason: 'co2', caveat: 'humid' }), clock),
    airingContent(recommendation({ action: 'brief', reason: 'co2', caveat: 'hot' }), clock),
    ...[{}, { humid: true, warm: true }, { water: 'drier', temperature: 'cooler' }, { water: 'wetter', temperature: 'warmer' }]
      .map((fields) => airingContent(recommendation({ ...ask, ...fields }), clock)),
    windowContent(guess('co2'), clock),
    windowContent(guess('cooling'), clock),
    ...[[2, 1], [2, 0]].map(([failures, partial]) => [
      serverLine({ failures, partial, contactAtMs: null, answeredAtMs: null, nowMs: 0 }),
      serverLine({ failures, partial, contactAtMs: 0, answeredAtMs: 0, nowMs: 180_000 }),
    ]),
    tileContent({ name: '8', type: 'indoor', latest: null }, clock),
    ...[2, 1, 0, -1, -2].map((level) => tileContent(outdoor, clock, station, { level, atUtc: 10_000 })),
    otherRooms(room(1, 'R1'), [room(1, 'R1'), room(2, 'R2')], clock),
    statusHint(status({ battery_percent: 5 }), false),
    statusHint({ ...status({ reachable: false }), latest: { time_utc: 50 } }, false),
    statusHint(status({ rf_status: 95 }), true),
    statusHint({ ...status({ wifi_status: 95 }), type: 'base' }, true),
    powerHint({ plugged: false, level: 30 }),
    forecastContent(forecast(true), local(2025, 9, 13, 8)),
    forecastContent(forecast(false), local(2025, 9, 13, 21)),
    forecastContent(forecast(false), local(2025, 9, 13, 14)),
    localMarks(local(2025, 9, 13, 0), local(2025, 9, 14, 0)),
  ];

  // What is left once the catalogue's entries are taken out: units, symbols,
  // numbers, the modules' own names (digits here), and what `locale.js`
  // formats.
  const allowed = /°C|ppm|hPa|km\/h|l\/m²|\bh\b|CO₂/g;
  const duration = formatDuration(25 * 60);
  const unmarked = (text) => {
    // Inside out: a sentence's entry holds the entries it was given.
    for (let before = ''; before !== text;) [before, text] = [text, text.replace(/«[^«»]*»/g, '')];
    return text;
  };
  const left = texts(shown).map((text) => unmarked(text.replace(duration, '')).replace(allowed, ''));
  assert.deepEqual(left.filter((text) => /\p{L}/u.test(text)), []);
  // And every kind of output was reached, so the check above saw something.
  const used = new Set(texts(shown).flatMap((text) => [...text.matchAll(/«([\w.]+)/g)].map((m) => m[1])));
  const unused = shape(de).map(([path]) => path).filter((path) => !used.has(path) && !path.startsWith('diag.') && !['title', 'tile.min', 'tile.max', 'tile.night'].includes(path));
  assert.deepEqual(unused, [], 'entries no test output reached');
});
