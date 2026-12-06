// Clock times in the forecast and the window reason are local; pin the zone before any Date is made.
process.env.TZ = 'Europe/Berlin';

// The page in German, the language its tests read it in.
await import('./german.js');

const { test, afterEach } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { METRIC, PRESETS, convert, formatIn, pinnedUnits, setUnits, unitDigits, unitSymbol, units } = await import('../public/units.js');
const { setLocale } = await import('../public/locale.js');
const { airingContent, tileContent, windowContent } = await import('../public/format.js');
const { chartContent, GUIDES } = await import('../public/chart.js');
const { forecastContent } = await import('../public/forecast.js');

// Every other test file reads the page in metric units; leave this one the same way.
afterEach(() => setUnits(METRIC));

const IMPERIAL = { temperature: 'F', wind: 'mph', pressure: 'inHg', rain: 'in' };

test('metric is the default, and a unit the page does not know keeps its quantity metric', () => {
  assert.deepEqual(units(), METRIC);
  setUnits({ temperature: 'K', wind: 'mph', pressure: null });
  assert.deepEqual(units(), { ...METRIC, wind: 'mph' });
  setUnits(undefined);
  assert.deepEqual(units(), METRIC);
  setUnits({ humidity: 'g', co2: 'ppb' });
  assert.deepEqual(units(), METRIC);
});

test('a URL pins units by set or by quantity, a quantity over its set, and nothing it does not name', () => {
  const pin = (search) => pinnedUnits(new URLSearchParams(search));
  assert.deepEqual(pin(''), {});
  assert.deepEqual(pin('?units=imperial'), PRESETS.imperial);
  assert.deepEqual(pin('?units=metric'), METRIC);
  assert.deepEqual(pin('?units=imperial&temperature=C'), { ...PRESETS.imperial, temperature: 'C' });
  assert.deepEqual(pin('?wind=kn&rain=in'), { wind: 'kn', rain: 'in' });
  // A typo pins nothing, so the account's unit stays rather than metric.
  assert.deepEqual(pin('?units=US&temperature=K&wind=knots&humidity=g'), {});
  setUnits({ ...PRESETS.imperial, ...pin('?temperature=C') });
  assert.deepEqual(units(), { ...PRESETS.imperial, temperature: 'C' });
});

test('each unit converts from metric', () => {
  const cases = [
    ['temperature', 'C', 21.4, 21.4], ['temperature', 'F', 0, 32], ['temperature', 'F', -40, -40], ['temperature', 'F', 100, 212],
    ['wind', 'kmh', 50, 50], ['wind', 'mph', 160.9344, 100], ['wind', 'ms', 36, 10], ['wind', 'kn', 18.52, 10],
    ['pressure', 'hPa', 1013.25, 1013.25], ['pressure', 'inHg', 1013.25, 29.92], ['pressure', 'mmHg', 1013.25, 760],
    ['rain', 'mm', 1.9, 1.9], ['rain', 'in', 25.4, 1],
  ];
  for (const [quantity, unit, metric, expected] of cases) {
    setUnits({ [quantity]: unit });
    assert.ok(Math.abs(convert(quantity, metric) - expected) < 0.01, `${metric} → ${unit}: ${convert(quantity, metric)}`);
  }
});

test('Beaufort counts the forces reached, and gusts from 50 km/h are 7', () => {
  setUnits({ wind: 'bft' });
  const forces = [0, 0.9, 1, 5.9, 6, 49.9, 50, 61.9, 62, 117.9, 118, 200].map((kmh) => convert('wind', kmh));
  assert.deepEqual(forces, [0, 0, 1, 1, 2, 6, 7, 7, 8, 11, 12, 12]);
});

test('each unit has its symbol and its decimals: whole °F, two decimals of inHg and in', () => {
  const shown = (quantity, unit, value) => {
    setUnits({ [quantity]: unit });
    return `${formatIn(quantity, value)} ${unitSymbol(quantity)} (${unitDigits(quantity)})`;
  };
  assert.deepEqual([
    shown('temperature', 'C', 21.44), shown('temperature', 'F', 21.44),
    shown('pressure', 'hPa', 1015.4), shown('pressure', 'inHg', 1015.4), shown('pressure', 'mmHg', 1015.4),
    shown('rain', 'mm', 1.94), shown('rain', 'in', 1.94),
    shown('wind', 'kmh', 63.4), shown('wind', 'mph', 63.4), shown('wind', 'ms', 63.4), shown('wind', 'kn', 63.4), shown('wind', 'bft', 63.4),
    shown('humidity', '%', 54), shown('co2', 'ppm', 1282),
  ], [
    '21,4 °C (1)', '71 °F (0)',
    '1015 hPa (0)', '29,98 in (2)', '762 mmHg (0)',
    '1,9 l/m² (1)', '0,08 in (2)',
    '63 km/h (0)', '39 mph (0)', '18 m/s (0)', '34 kn (0)', '8 Bft (0)',
    '54 % (0)', '1282 ppm (0)',
  ]);
});

test('below zero in °F is still whole degrees with a real minus', () => {
  setUnits({ temperature: 'F' });
  assert.equal(formatIn('temperature', -30), '\u221222');
  setLocale('en-US');
  try {
    assert.equal(formatIn('temperature', -30), '\u221222');
    setUnits({ pressure: 'inHg' });
    assert.equal(formatIn('pressure', 1015.4), '29.98');
  } finally {
    setLocale('de-DE');
  }
});

// The page in imperial units: every value a reader sees, at rest and behind each tap.

const clock = { serverNowUtc: 10_000, fetchedAtMs: 0, nowMs: 0 };
const local = (y, m, d, h, min = 0) => new Date(y, m - 1, d, h, min).getTime() / 1000;

test('a tile: °F in whole degrees, and the borrowed pressure in inHg', () => {
  setUnits(IMPERIAL);
  const outdoor = { id: 9, type: 'outdoor', name: 'Außen', latest: { time_utc: 10_000, values: { temperature: 13.5, humidity: 61 } } };
  const station = { latest: { time_utc: 10_000, values: { pressure: 1015.4 } } };
  const room = { id: 1, type: 'indoor', name: 'Küche', latest: { time_utc: 10_000, values: { temperature: 19.6, humidity: 45, co2: 506 } } };
  const values = (content) => content.values.map(({ key, text, unit }) => [key, text, unit]);
  assert.deepEqual(values(tileContent(outdoor, clock, station, { level: -1, atUtc: 10_000 })), [
    ['temperature', '56', '°F'], ['humidity', '61', '%'], ['pressure', '29,98', 'in'],
  ]);
  assert.deepEqual(values(tileContent(room, clock)), [['temperature', '67', '°F'], ['humidity', '45', '%'], ['co2', '506', 'ppm']]);
});

test('a curve: the same line in any unit, its low, high and key value converted', () => {
  const now = local(2025, 9, 13, 14);
  const samples = [-2, 1, 4].map((temperature, i) => ({ time_utc: now - (3 - i) * 3600, temperature, pressure: 1010 + i * 3 }));
  const metric = chartContent(samples, now, 'temperature', null, undefined, GUIDES.outdoor.temperature);
  setUnits(IMPERIAL);
  const imperial = chartContent(samples, now, 'temperature', null, undefined, GUIDES.outdoor.temperature);
  assert.equal(imperial.line, metric.line);
  assert.equal(imperial.guideLines, metric.guideLines);
  assert.deepEqual([imperial.min, imperial.max, imperial.guides.map((guide) => guide.label)], ['28\u00a0°F', '39\u00a0°F', ['32']]);
  const pressure = chartContent(samples, now, 'pressure');
  assert.deepEqual([pressure.min, pressure.max], ['29,83', '30,00\u00a0in']);
});

test('the airing reason and the window reason write temperatures in °F', () => {
  setUnits(IMPERIAL);
  const airing = airingContent({
    action: 'air', reason: 'co2',
    inside: { temperature: 21.4, humidity: 54, water: 10, co2: 1282 },
    outside: { temperature: 13.5, humidity: 61, water: 7, inRoom: 37 },
    atUtc: 10_000,
  }, clock);
  assert.deepEqual(airing.rows, [['1282', '', 'ppm'], ['71', '56', '°F'], ['54', '61 → 37', '%']]);
  const window = windowContent({
    why: 'cooling', since: 10_000 - 25 * 60, until: null, atUtc: 10_000,
    from: { co2: 562, temperature: 24 }, now: { co2: 415, temperature: 23.46, outside: 20.94 },
  }, clock);
  assert.deepEqual(window.rows.slice(1), [['Drinnen', '75 → 74 °F'], ['Draußen', '70 °F']]);
});

test('the forecast: whole °F, rain in inches, gusts in mph or Beaufort', () => {
  const hourly = [];
  for (let h = 0; h < 48; h++) {
    const time_utc = local(2025, 9, 13, 0) + h * 3600;
    hourly.push({
      time_utc, temperature: 10 + (h % 24) / 4, apparent_temperature: 2, sunshine: 0,
      precipitation_probability: h >= 15 ? 80 : 0, precipitation: h >= 15 ? 0.5 : 0, wind_gusts: 63,
    });
  }
  const daily = [0, 1].map((day) => ({
    time_utc: local(2025, 9, 13 + day, 0), temperature_max: 15, temperature_min: 9,
    precipitation_sum: 4, precipitation_probability_max: 80, sunshine: 0,
  }));
  const forecast = { fetched_utc: local(2025, 9, 13, 7, 5), hourly, daily };
  const rows = () => forecastContent(forecast, local(2025, 9, 13, 14)).rows;

  setUnits(IMPERIAL);
  const imperial = Object.fromEntries(rows());
  assert.equal(imperial.Heute, 'höchstens 60 °F');
  assert.equal(imperial.Nacht, 'tiefstens 50 °F');
  assert.equal(imperial.Menge, '0,22 in');
  assert.equal(imperial.Wind, 'Böen bis 39 mph');
  assert.equal(imperial.Gefühlt, '36 °F');

  setUnits({ wind: 'bft' });
  assert.equal(Object.fromEntries(rows()).Wind, 'Böen bis 8 Bft');
  setUnits(METRIC);
  const metric = Object.fromEntries(rows());
  assert.deepEqual([metric.Heute, metric.Menge, metric.Wind], ['höchstens 16 °C', '5,5 l/m²', 'Böen bis 63 km/h']);
});
