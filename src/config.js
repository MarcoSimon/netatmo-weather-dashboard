/**
 * Configuration comes from the environment, loaded by `node --env-file=.env`
 * (see the npm scripts) — no dotenv dependency involved.
 */
import { EVENING } from '../public/evening.js';
import { UNIT_CHOICES, canonicalLocale, knownTimeZone } from './station.js';

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} is not set. Copy .env.example to .env and fill in the credentials\n` +
        `of your Netatmo app (README, "Setting it up").`,
    );
  }
  return value;
}

export function loadConfig() {
  return {
    clientId: required('NETATMO_CLIENT_ID'),
    clientSecret: required('NETATMO_CLIENT_SECRET'),
    tokenFile: process.env.TOKEN_FILE || './token.json',
    databaseFile: process.env.DATABASE_FILE || './data/weather.sqlite',
    intervalMs: Number(process.env.POLL_INTERVAL_MS || 10 * 60 * 1000),
    // Undefined means the module default. Setting this absurdly high forces a
    // refresh on every cycle, which turns "does the chain survive 16 rotations
    // over two days" into a test that runs in minutes.
    skewMs: process.env.TOKEN_SKEW_MS ? Number(process.env.TOKEN_SKEW_MS) : undefined,
  };
}

/**
 * The server's configuration. It deliberately asks for no Netatmo credentials
 * and no token file: the server only reads SQLite.
 */
export function loadServerConfig() {
  const port = Number(process.env.SERVER_PORT || 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`SERVER_PORT must be a port number, got "${process.env.SERVER_PORT}"`);
  }
  return {
    databaseFile: process.env.DATABASE_FILE || './data/weather.sqlite',
    port,
    // All interfaces: the tablet reaches the server over the LAN.
    host: process.env.SERVER_HOST || '0.0.0.0',
    // Both are overrides; the station's own place and the account's settings
    // fill what they leave open (`resolveForecastPlace`, `resolveSettings`).
    forecastPlace: forecastPlace(process.env.FORECAST_LAT, process.env.FORECAST_LON),
    install: installSettings(process.env),
  };
}

/**
 * What differs from one house to the next, as far as `.env` sets it: the
 * language, the units, the time zone, and when the page turns to its evening
 * and its night. Read once at start; a malformed value stops the start with
 * its name.
 *
 * Language, units and time zone are **overrides**: null where `.env` is
 * silent, so the Netatmo account's own choice applies (`resolveSettings`).
 * The evening and night have no account counterpart and take their defaults
 * here, from `EVENING` in `public/evening.js`, the page's own.
 *
 * Times are `HH:MM` in `.env` and minutes after local midnight from here on.
 */
export function installSettings(env) {
  const settings = {
    locale: localeSetting('LOCALE', env.LOCALE),
    units: {
      temperature: unitSetting('UNIT_TEMPERATURE', env.UNIT_TEMPERATURE, UNIT_CHOICES.temperature),
      wind: unitSetting('UNIT_WIND', env.UNIT_WIND, UNIT_CHOICES.wind),
      pressure: unitSetting('UNIT_PRESSURE', env.UNIT_PRESSURE, UNIT_CHOICES.pressure),
      rain: unitSetting('UNIT_RAIN', env.UNIT_RAIN, UNIT_CHOICES.rain),
    },
    timeZone: timeZoneSetting('TIME_ZONE', env.TIME_ZONE),
    sunsetOffsetMin: offsetMinutes('EVENING_SUNSET_OFFSET_MIN', env.EVENING_SUNSET_OFFSET_MIN, EVENING.sunsetOffsetMin),
    fallbackAt: {
      summer: clockMinutes('EVENING_FALLBACK_SUMMER', env.EVENING_FALLBACK_SUMMER, EVENING.fallbackAt.summer),
      winter: clockMinutes('EVENING_FALLBACK_WINTER', env.EVENING_FALLBACK_WINTER, EVENING.fallbackAt.winter),
    },
    nightFrom: clockMinutes('NIGHT_FROM', env.NIGHT_FROM, EVENING.nightFrom),
    dayFrom: clockMinutes('DAY_FROM', env.DAY_FROM, EVENING.dayFrom),
  };
  if (settings.nightFrom === settings.dayFrom) {
    throw new Error('NIGHT_FROM and DAY_FROM must differ: a night needs a start and an end');
  }
  return settings;
}

/** What an install falls back to when neither `.env` nor the account says. */
export const FALLBACK = {
  locale: 'en',
  units: { temperature: 'C', wind: 'kmh', pressure: 'hPa', rain: 'mm' },
};

/**
 * The settings in effect: `.env` first, then the Netatmo account
 * (`reader.account()`, null before the poller's first successful cycle), then
 * `FALLBACK` — and for the time zone the host's. Pure, so the server can
 * resolve it again on every request and follow a change in the Netatmo app
 * without a restart.
 */
export function resolveSettings(install, account, hostZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const unit = (quantity) => install.units[quantity] ?? account?.units[quantity] ?? FALLBACK.units[quantity];
  return {
    ...install,
    locale: install.locale ?? account?.locale ?? FALLBACK.locale,
    units: { temperature: unit('temperature'), wind: unit('wind'), pressure: unit('pressure'), rain: unit('rain') },
    timeZone: install.timeZone ?? knownTimeZone(account?.timeZone) ?? hostZone,
  };
}

/**
 * Where the forecast is for: `FORECAST_LAT`/`FORECAST_LON` when set, else the
 * station's own place, else null — the dashboard then runs without one.
 */
export function resolveForecastPlace(envPlace, account) {
  return envPlace ?? account?.place ?? null;
}

function localeSetting(name, raw) {
  if (!raw) return null;
  const locale = canonicalLocale(raw);
  if (!locale) throw new Error(`${name} must be a language tag like en-GB or fr-FR, got "${raw}"`);
  return locale;
}

function unitSetting(name, raw, choices) {
  if (!raw) return null;
  const unit = choices.find((choice) => choice.toLowerCase() === raw.trim().toLowerCase());
  if (!unit) throw new Error(`${name} must be one of ${choices.join(', ')}, got "${raw}"`);
  return unit;
}

function timeZoneSetting(name, raw) {
  if (!raw) return null;
  const zone = knownTimeZone(raw.trim());
  if (!zone) throw new Error(`${name} must be an IANA zone like Europe/Berlin, got "${raw}"`);
  return zone;
}

/** `HH:MM` → minutes after midnight; unset means the default. */
function clockMinutes(name, raw, fallback) {
  if (!raw) return fallback;
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(raw.trim());
  if (!match) throw new Error(`${name} must be a time of day as HH:MM, got "${raw}"`);
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Whole minutes relative to sunset, negative for before it. Four hours either
 * way is far past any room's need and catches a value typed in seconds.
 */
function offsetMinutes(name, raw, fallback) {
  if (!raw) return fallback;
  const minutes = Number(raw);
  if (raw.trim() === '' || !Number.isInteger(minutes) || Math.abs(minutes) > 240) {
    throw new Error(`${name} must be whole minutes from -240 to 240, got "${raw}"`);
  }
  return minutes;
}

/**
 * The place of the Open-Meteo forecast as `.env` sets it, or null when
 * neither coordinate is set — the station's own place applies then
 * (`resolveForecastPlace`). Two decimals are enough: Open-Meteo's grid cells
 * are kilometres wide.
 */
export function forecastPlace(rawLat, rawLon) {
  if (!rawLat && !rawLon) return null;
  const lat = Number(rawLat);
  const lon = Number(rawLon);
  if (!rawLat || !rawLon || !Number.isFinite(lat) || !Number.isFinite(lon)
    || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    throw new Error(`FORECAST_LAT and FORECAST_LON must both be decimal degrees, got "${rawLat}" and "${rawLon}"`);
  }
  return { lat, lon };
}
