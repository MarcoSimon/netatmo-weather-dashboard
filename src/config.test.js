import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FALLBACK, installSettings, resolveForecastPlace, resolveSettings } from './config.js';
import { EVENING } from '../public/evening.js';

const NO_UNITS = { temperature: null, wind: null, pressure: null, rain: null };

/** What a German account's getstationsdata says, as `parseAccount` reads it. */
const GERMAN_ACCOUNT = {
  locale: 'de-DE',
  units: { temperature: 'C', wind: 'kmh', pressure: 'hPa', rain: 'mm' },
  place: { lat: 52.52, lon: 13.41 },
  timeZone: 'Europe/Berlin',
};

/** An American one, imperial throughout. */
const US_ACCOUNT = {
  locale: 'en-US',
  units: { temperature: 'F', wind: 'mph', pressure: 'inHg', rain: 'in' },
  place: { lat: 40.71, lon: -74.01 },
  timeZone: 'America/New_York',
};

test('without any setting .env overrides nothing, and the evening and night keep the page\'s defaults', () => {
  assert.deepEqual(installSettings({}), {
    locale: null,
    units: NO_UNITS,
    timeZone: null,
    sunsetOffsetMin: -15,
    fallbackAt: { summer: 20 * 60 + 30, winter: 17 * 60 },
    nightFrom: 22 * 60,
    dayFrom: 6 * 60,
  });
  // The defaults have one home, the page's own.
  const { locale, units, timeZone, ...rest } = installSettings({});
  assert.deepEqual(rest, EVENING);
});

test('another house sets its own language, units, zone, evening and night in .env', () => {
  assert.deepEqual(installSettings({
    LOCALE: 'fr-fr',
    UNIT_TEMPERATURE: 'f',
    UNIT_WIND: 'Bft',
    UNIT_PRESSURE: 'mmHg',
    UNIT_RAIN: ' in ',
    TIME_ZONE: 'America/New_York',
    EVENING_SUNSET_OFFSET_MIN: '20',
    EVENING_FALLBACK_SUMMER: '21:15',
    EVENING_FALLBACK_WINTER: '7:45',
    NIGHT_FROM: '00:30',
    DAY_FROM: ' 05:45 ',
  }), {
    locale: 'fr-FR',
    units: { temperature: 'F', wind: 'bft', pressure: 'mmHg', rain: 'in' },
    timeZone: 'America/New_York',
    sunsetOffsetMin: 20,
    fallbackAt: { summer: 21 * 60 + 15, winter: 7 * 60 + 45 },
    nightFrom: 30,
    dayFrom: 5 * 60 + 45,
  });
});

test('an empty value counts as unset, like every other entry in .env', () => {
  assert.equal(installSettings({ NIGHT_FROM: '', EVENING_SUNSET_OFFSET_MIN: '' }).nightFrom, 22 * 60);
  assert.equal(installSettings({ EVENING_SUNSET_OFFSET_MIN: '0' }).sunsetOffsetMin, 0);
});

test('a malformed setting stops the start and names itself', () => {
  assert.throws(() => installSettings({ TIME_ZONE: 'Berlin' }), /TIME_ZONE .* got "Berlin"/);
  assert.throws(() => installSettings({ LOCALE: 'english' }), /LOCALE must be a language tag .* got "english"/);
  assert.throws(() => installSettings({ UNIT_TEMPERATURE: 'K' }), /UNIT_TEMPERATURE must be one of C, F, got "K"/);
  assert.throws(() => installSettings({ UNIT_WIND: 'km/h' }), /UNIT_WIND must be one of kmh, mph, ms, bft, kn/);
  assert.throws(() => installSettings({ UNIT_PRESSURE: 'mbar' }), /UNIT_PRESSURE must be one of hPa, inHg, mmHg/);
  assert.throws(() => installSettings({ UNIT_RAIN: 'cm' }), /UNIT_RAIN/);
  assert.throws(() => installSettings({ NIGHT_FROM: '22' }), /NIGHT_FROM must be a time of day as HH:MM, got "22"/);
  assert.throws(() => installSettings({ DAY_FROM: '24:00' }), /DAY_FROM/);
  assert.throws(() => installSettings({ EVENING_FALLBACK_WINTER: '17:5' }), /EVENING_FALLBACK_WINTER/);
  assert.throws(() => installSettings({ EVENING_SUNSET_OFFSET_MIN: '-15.5' }), /EVENING_SUNSET_OFFSET_MIN must be whole minutes/);
  assert.throws(() => installSettings({ EVENING_SUNSET_OFFSET_MIN: '-900' }), /from -240 to 240/);
  assert.throws(() => installSettings({ NIGHT_FROM: '06:00' }), /NIGHT_FROM and DAY_FROM must differ/);
});

test('the account\'s language, units and zone apply where .env is silent', () => {
  const settings = resolveSettings(installSettings({}), US_ACCOUNT, 'Europe/Berlin');
  assert.equal(settings.locale, 'en-US');
  assert.deepEqual(settings.units, US_ACCOUNT.units);
  assert.equal(settings.timeZone, 'America/New_York');
  assert.equal(settings.nightFrom, EVENING.nightFrom);
});

test('.env overrides the account one value at a time', () => {
  // A British reader of an American account: English, °C and mm, but mph kept.
  const install = installSettings({ LOCALE: 'en-GB', UNIT_TEMPERATURE: 'C', UNIT_RAIN: 'mm', TIME_ZONE: 'Europe/London' });
  const settings = resolveSettings(install, US_ACCOUNT, 'Europe/Berlin');
  assert.equal(settings.locale, 'en-GB');
  assert.deepEqual(settings.units, { temperature: 'C', wind: 'mph', pressure: 'inHg', rain: 'mm' });
  assert.equal(settings.timeZone, 'Europe/London');
});

test('without an account yet, the fallback is English and metric in the host\'s zone', () => {
  const settings = resolveSettings(installSettings({}), null, 'Asia/Tokyo');
  assert.equal(settings.locale, 'en');
  assert.deepEqual(settings.units, FALLBACK.units);
  assert.equal(settings.timeZone, 'Asia/Tokyo');
});

test('an account that leaves a value out, or names a zone this engine lacks, falls back for that value only', () => {
  const partial = { locale: null, units: { ...GERMAN_ACCOUNT.units, wind: null }, place: null, timeZone: 'Mars/Olympus' };
  const settings = resolveSettings(installSettings({}), partial, 'Europe/Berlin');
  assert.equal(settings.locale, 'en');
  assert.deepEqual(settings.units, { temperature: 'C', wind: 'kmh', pressure: 'hPa', rain: 'mm' });
  assert.equal(settings.timeZone, 'Europe/Berlin');
});

test('the forecast is for the coordinates in .env, else the station\'s place, else nowhere', () => {
  assert.deepEqual(resolveForecastPlace({ lat: 48.14, lon: 11.58 }, GERMAN_ACCOUNT), { lat: 48.14, lon: 11.58 });
  assert.deepEqual(resolveForecastPlace(null, GERMAN_ACCOUNT), { lat: 52.52, lon: 13.41 });
  assert.equal(resolveForecastPlace(null, { ...GERMAN_ACCOUNT, place: null }), null);
  assert.equal(resolveForecastPlace(null, null), null);
});
