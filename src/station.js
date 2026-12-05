/**
 * Pure parsing of a `getstationsdata` response into a flat list of modules.
 *
 * Netatmo nests the base unit and its modules differently — the base carries
 * its fields directly, the modules sit in a `modules` array — and the store
 * wants one uniform shape. Keeping this pure means the shape can be pinned by
 * tests without ever calling the API.
 *
 * The measured values in `dashboard_data` are deliberately not read: the
 * series come from `getmeasure` (see measure.js), which delivers every point
 * rather than the newest one. What only this call has is the module list and
 * each module's status — battery, radio, Wi-Fi, reachability, firmware —
 * and the account's language and units and the station's place, which set
 * an install's defaults.
 */

/** Netatmo module types, by what they actually are. */
export const MODULE_TYPES = {
  NAMain: 'base',
  NAModule1: 'outdoor',
  NAModule2: 'wind',
  NAModule3: 'rain',
  NAModule4: 'indoor',
};

const numberOrNull = (value) => (typeof value === 'number' ? value : null);

function toModule(raw, { deviceId, isBase }) {
  return {
    id: raw._id,
    deviceId,
    name: raw.module_name ?? raw.station_name ?? raw._id,
    type: MODULE_TYPES[raw.type] ?? raw.type,
    dataTypes: Array.isArray(raw.data_type) ? raw.data_type : [],
    // The base unit is mains-powered and always "reachable"; only add-on
    // modules report a battery and a radio link, only the base a Wi-Fi link.
    reachable: isBase ? raw.reachable !== false : raw.reachable === true,
    batteryPercent: numberOrNull(raw.battery_percent),
    batteryVp: numberOrNull(raw.battery_vp),
    rfStatus: numberOrNull(raw.rf_status),
    wifiStatus: numberOrNull(raw.wifi_status),
    firmware: numberOrNull(raw.firmware),
  };
}

/**
 * The units a Netatmo account chose in its app, by the codes
 * `user.administrative` reports. `unit` sets temperature and rain together,
 * the way the app does; wind and pressure have their own. Netatmo's "mbar"
 * is the same number as hPa, and hPa is what the page writes.
 */
export const UNIT_CHOICES = {
  temperature: ['C', 'F'],
  rain: ['mm', 'in'],
  wind: ['kmh', 'mph', 'ms', 'bft', 'kn'],
  pressure: ['hPa', 'inHg', 'mmHg'],
};

const unitOf = (choices, code) => (Number.isInteger(code) ? choices[code] ?? null : null);

/**
 * A BCP 47 tag such as `de-DE`, canonicalised, or null when it is none.
 * BCP 47 itself admits a language subtag of five to eight letters, so
 * "english" would pass `Intl`; only an ISO 639 code of two or three does here.
 */
export function canonicalLocale(tag) {
  if (typeof tag !== 'string' || !/^[a-z]{2,3}(-|$)/i.test(tag.trim())) return null;
  try {
    return Intl.getCanonicalLocales(tag.trim())[0] ?? null;
  } catch {
    return null;
  }
}

/** An IANA zone this engine knows, or null. */
export function knownTimeZone(zone) {
  if (typeof zone !== 'string' || zone === '') return null;
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return zone;
  } catch {
    return null;
  }
}

/**
 * Two decimals of a degree are about a kilometre: enough for Open-Meteo,
 * whose grid cells are wider, and no more of the house's position than that
 * is ever stored.
 */
const round2 = (degrees) => Math.round(degrees * 100) / 100;

function placeOf(devices) {
  for (const device of devices) {
    const [lon, lat] = Array.isArray(device.place?.location) ? device.place.location : [];
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      return { lat: round2(lat), lon: round2(lon) };
    }
  }
  return null;
}

/**
 * What the account and the station say about language, units and place:
 * the defaults an install starts from before `.env` overrides any of them.
 * Every field is null where Netatmo leaves it out or sends something this
 * code does not know, so a surprise falls back instead of failing the cycle.
 */
export function parseAccount(body) {
  const admin = body?.body?.user?.administrative ?? {};
  const devices = Array.isArray(body?.body?.devices) ? body.body.devices : [];
  return {
    locale: canonicalLocale(admin.lang),
    units: {
      temperature: unitOf(UNIT_CHOICES.temperature, admin.unit),
      rain: unitOf(UNIT_CHOICES.rain, admin.unit),
      wind: unitOf(UNIT_CHOICES.wind, admin.windunit),
      pressure: unitOf(UNIT_CHOICES.pressure, admin.pressureunit),
    },
    place: placeOf(devices),
    timeZone: knownTimeZone(devices.find((device) => device.place?.timezone)?.place.timezone),
  };
}

/**
 * @returns {{stationName: string|null, timeServer: number|null, modules: Array, account: object}}
 * one entry per module, base unit first, in the order Netatmo returned them,
 * and the account's language, units and place (`parseAccount`).
 */
export function parseStations(body) {
  const devices = body?.body?.devices;
  if (!Array.isArray(devices)) {
    throw new Error('getstationsdata response has no body.devices array');
  }
  const modules = [];
  let stationName = null;
  for (const device of devices) {
    stationName ??= device.station_name ?? null;
    modules.push(toModule(device, { deviceId: device._id, isBase: true }));
    for (const module of device.modules ?? []) {
      modules.push(toModule(module, { deviceId: device._id, isBase: false }));
    }
  }
  return { stationName, timeServer: numberOrNull(body.time_server), modules, account: parseAccount(body) };
}

/** One-line summary for the poll log — the outcome, not the data. */
export function summarize({ modules }) {
  const offline = modules.filter((m) => !m.reachable);
  const low = modules.filter((m) => m.batteryPercent !== null && m.batteryPercent < 20);
  const parts = [`${modules.length} modules`];
  if (offline.length) parts.push(`offline: ${offline.map((m) => m.name).join(', ')}`);
  if (low.length) {
    parts.push(`low battery: ${low.map((m) => `${m.name} ${m.batteryPercent}%`).join(', ')}`);
  }
  return parts.join(' | ');
}
