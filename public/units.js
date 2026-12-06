/**
 * The page's units, per quantity, from `/api/settings`: temperature, wind,
 * pressure and rain, as the Netatmo app has them. Pure and without DOM, so it
 * is unit-tested from `src/units.test.js`.
 *
 * **Converted at display time only.** Storage, the plausibility filter, every
 * rule and every threshold — the airing rules, the pressure tendency, the
 * forecast's gusts and felt temperature, the key-value lines — keep computing
 * in metric units, and only the number and symbol a reader sees change. A
 * curve needs no conversion either: every conversion here is linear, so a
 * curve scaled in °C is the same line in °F, and only its labels change.
 *
 * Relative humidity and CO₂ have one unit everywhere and are here only so
 * every value on the page is written the same way; absolute humidity (g/m³)
 * is never shown.
 */
import { words } from './i18n.js';
import { formatNumber } from './locale.js';

/**
 * Per quantity and unit: its symbol, how many decimals a measured value gets,
 * and how a metric value becomes one in this unit. °F reads in whole degrees
 * where °C needs one decimal, inHg needs two where hPa needs none: a decimal
 * in °F says no more than one in °C, and is one more digit to read.
 */
const UNITS = {
  temperature: {
    C: { symbol: () => '°C', digits: 1, from: (c) => c },
    F: { symbol: () => '°F', digits: 0, from: (c) => (c * 9) / 5 + 32 },
  },
  wind: {
    kmh: { symbol: () => 'km/h', digits: 0, from: (kmh) => kmh },
    mph: { symbol: () => 'mph', digits: 0, from: (kmh) => kmh / 1.609344 },
    ms: { symbol: () => 'm/s', digits: 0, from: (kmh) => kmh / 3.6 },
    kn: { symbol: () => 'kn', digits: 0, from: (kmh) => kmh / 1.852 },
    bft: { symbol: () => 'Bft', digits: 0, from: (kmh) => beaufort(kmh) },
  },
  pressure: {
    hPa: { symbol: () => 'hPa', digits: 0, from: (hPa) => hPa },
    // "in", as US weather reports write it: "Min: 29.96 – Max: 30.10 inHg"
    // breaks the line under the curve, which then loses height.
    inHg: { symbol: () => 'in', digits: 2, from: (hPa) => hPa * 0.0295299830714 },
    mmHg: { symbol: () => 'mmHg', digits: 0, from: (hPa) => hPa * 0.750061682704 },
  },
  humidity: { '%': { symbol: () => '%', digits: 0, from: (percent) => percent } },
  co2: { ppm: { symbol: () => 'ppm', digits: 0, from: (ppm) => ppm } },
  rain: {
    // German writes rain as litres per square metre, which is the same number.
    mm: { symbol: () => words.unit.mm, digits: 1, from: (mm) => mm },
    in: { symbol: () => 'in', digits: 2, from: (mm) => mm / 25.4 },
  },
};

/** The metric units every value is stored and computed in. */
export const METRIC = { temperature: 'C', wind: 'kmh', pressure: 'hPa', rain: 'mm', humidity: '%', co2: 'ppm' };

/**
 * Where Beaufort 1–12 begin in km/h, as weather services give them: the
 * force is the number of bounds reached. Gusts from 50 km/h are Beaufort 7.
 */
const BEAUFORT_KMH = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
const beaufort = (kmh) => BEAUFORT_KMH.filter((bound) => kmh >= bound).length;

let current = { ...METRIC };

/**
 * Sets the units, one quantity at a time. A unit the page does not know keeps
 * that quantity metric rather than failing the page.
 */
export function setUnits(units) {
  current = Object.fromEntries(Object.entries(METRIC).map(([quantity, metric]) => {
    const unit = units?.[quantity];
    return [quantity, Object.hasOwn(UNITS[quantity], unit) ? unit : metric];
  }));
}

export const units = () => ({ ...current });

/** The two sets `?units=` names; a quantity's own parameter wins over either. */
export const PRESETS = {
  metric: METRIC,
  imperial: { ...METRIC, temperature: 'F', wind: 'mph', pressure: 'inHg', rain: 'in' },
};

/**
 * The units a URL pins for one browser: `?units=metric|imperial`, then one
 * parameter per quantity (`?temperature=F`, `?wind=kn`, `?pressure=hPa`,
 * `?rain=in`). Only what the URL names, and only units the page knows: a
 * typo leaves that quantity to the account rather than to metric.
 */
export function pinnedUnits(query) {
  const pinned = { ...PRESETS[query.get('units')] };
  for (const quantity of ['temperature', 'wind', 'pressure', 'rain']) {
    const unit = query.get(quantity);
    if (Object.hasOwn(UNITS[quantity], unit)) pinned[quantity] = unit;
  }
  return pinned;
}

const use = (quantity) => UNITS[quantity][current[quantity]];

/** The symbol of a quantity's unit: "°C", "mph", "in", "l/m²". */
export const unitSymbol = (quantity) => use(quantity).symbol();

/** How many decimals a measured value of the quantity gets in its unit. */
export const unitDigits = (quantity) => use(quantity).digits;

/** A metric value in the quantity's unit, as a number. */
export const convert = (quantity, value) => use(quantity).from(value);

/**
 * A metric value written in the quantity's unit, without the symbol: callers
 * put it in their own place. `digits` defaults to the unit's.
 */
export const formatIn = (quantity, value, digits = unitDigits(quantity)) =>
  formatNumber(convert(quantity, value), digits);
