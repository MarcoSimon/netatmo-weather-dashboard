import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalLocale, parseAccount, parseStations, summarize } from './station.js';

/** Shaped after a real getstationsdata response, trimmed to what we read. */
const RESPONSE = {
  status: 'ok',
  body: {
    devices: [
      {
        _id: '70:ee:50:00:00:01',
        type: 'NAMain',
        station_name: 'Zuhause',
        module_name: 'Wohnzimmer',
        reachable: true,
        firmware: 300,
        wifi_status: 56,
        data_type: ['Temperature', 'CO2', 'Humidity', 'Noise', 'Pressure'],
        dashboard_data: {
          time_utc: 1757400000,
          Temperature: 21.0,
          Humidity: 55,
          CO2: 1240,
          Noise: 38,
          Pressure: 1013.4,
          AbsolutePressure: 1001.2,
          temp_trend: 'up',
          max_temp: 22.4,
        },
        modules: [
          {
            _id: '02:00:00:00:00:02',
            type: 'NAModule1',
            module_name: 'Außen',
            reachable: true,
            battery_percent: 68,
            battery_vp: 5684,
            rf_status: 62,
            firmware: 53,
            data_type: ['Temperature', 'Humidity'],
            dashboard_data: { time_utc: 1757399880, Temperature: 5.0, Humidity: 90 },
          },
          {
            _id: '03:00:00:00:00:03',
            type: 'NAModule4',
            module_name: 'Schlafzimmer',
            reachable: false,
            battery_percent: 12,
            rf_status: 86,
          },
        ],
      },
    ],
  },
  time_server: 1757400300,
};

test('the base unit and its modules end up in one flat list', () => {
  const { stationName, modules } = parseStations(RESPONSE);
  assert.equal(stationName, 'Zuhause');
  assert.deepEqual(
    modules.map((m) => [m.name, m.type]),
    [
      ['Wohnzimmer', 'base'],
      ['Außen', 'outdoor'],
      ['Schlafzimmer', 'indoor'],
    ],
  );
});

test('every module knows the device it reports through and what it measures', () => {
  const [base, outdoor] = parseStations(RESPONSE).modules;
  assert.equal(base.deviceId, '70:ee:50:00:00:01');
  assert.equal(outdoor.deviceId, '70:ee:50:00:00:01');
  assert.deepEqual(outdoor.dataTypes, ['Temperature', 'Humidity']);
});

test('the status fields are read, the measured values are not', () => {
  const [base, outdoor] = parseStations(RESPONSE).modules;
  assert.deepEqual(
    { wifi: base.wifiStatus, firmware: base.firmware, vp: outdoor.batteryVp, rf: outdoor.rfStatus },
    { wifi: 56, firmware: 300, vp: 5684, rf: 62 },
  );
  // The series come from getmeasure; dashboard_data would be a second path.
  assert.equal('readings' in base, false);
});

test('the server time is kept as the moment of the status snapshot', () => {
  assert.equal(parseStations(RESPONSE).timeServer, 1757400300);
});

test('the base unit reports no battery or radio link', () => {
  const [base] = parseStations(RESPONSE).modules;
  assert.equal(base.batteryPercent, null);
  assert.equal(base.rfStatus, null);
  assert.equal(base.reachable, true);
});

test('a module without data_type or battery survives with empty defaults', () => {
  const bedroom = parseStations(RESPONSE).modules[2];
  assert.deepEqual(bedroom.dataTypes, []);
  assert.equal(bedroom.batteryVp, null);
  assert.equal(bedroom.reachable, false);
});

test('an unknown module type is passed through rather than dropped', () => {
  const { modules } = parseStations({
    body: { devices: [{ _id: 'x', type: 'NAMain', modules: [{ _id: 'y', type: 'NAModule9' }] }] },
  });
  assert.equal(modules[1].type, 'NAModule9');
});

test('a module falls back to its id when it has no name', () => {
  const { modules } = parseStations({ body: { devices: [{ _id: 'bare', type: 'NAMain' }] } });
  assert.equal(modules[0].name, 'bare');
});

test('a response without devices is an error, not an empty list', () => {
  assert.throws(() => parseStations({ status: 'ok', body: {} }), /no body\.devices/);
});

test('the summary names offline modules and low batteries', () => {
  const summary = summarize(parseStations(RESPONSE));
  assert.equal(summary, '3 modules | offline: Schlafzimmer | low battery: Schlafzimmer 12%');
});

test('a healthy station summarizes to the module count alone', () => {
  const summary = summarize({
    modules: [{ name: 'a', reachable: true, batteryPercent: 90 }],
  });
  assert.equal(summary, '1 modules');
});

/**
 * The account's part of a real getstationsdata response, in its real shape:
 * `user.administrative` with the app's settings as numeric codes, and a
 * `place` per device with the location as [longitude, latitude]. The place
 * here is Berlin, not a station's.
 */
const withAccount = (administrative, place) => ({
  ...RESPONSE,
  body: {
    ...RESPONSE.body,
    user: { mail: 'someone@example.org', administrative },
    devices: RESPONSE.body.devices.map((device) => ({ ...device, place })),
  },
});

const BERLIN = { altitude: 34, city: 'Berlin', country: 'DE', timezone: 'Europe/Berlin', location: [13.404954, 52.520008] };

test('a German account reads as German and metric, at the station\'s place and zone', () => {
  const body = withAccount(
    { lang: 'de-DE', reg_locale: 'de-DE', country: 'DE', unit: 0, windunit: 0, pressureunit: 0, feel_like_algo: 0 },
    BERLIN,
  );
  assert.deepEqual(parseStations(body).account, {
    locale: 'de-DE',
    units: { temperature: 'C', rain: 'mm', wind: 'kmh', pressure: 'hPa' },
    place: { lat: 52.52, lon: 13.4 },
    timeZone: 'Europe/Berlin',
  });
});

test('every unit code maps to its unit; imperial sets temperature and rain together', () => {
  const account = (admin) => parseAccount(withAccount({ lang: 'en-US', ...admin }, BERLIN));
  assert.deepEqual(account({ unit: 1, windunit: 1, pressureunit: 1 }).units, { temperature: 'F', rain: 'in', wind: 'mph', pressure: 'inHg' });
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((windunit) => account({ windunit }).units.wind),
    ['kmh', 'mph', 'ms', 'bft', 'kn'],
  );
  assert.deepEqual([0, 1, 2].map((pressureunit) => account({ pressureunit }).units.pressure), ['hPa', 'inHg', 'mmHg']);
});

test('what the account leaves out or sends unknown is null, so the install falls back for that value', () => {
  const account = parseAccount(withAccount(
    { lang: 'klingon', unit: 7, windunit: '1' },
    { timezone: 'Mars/Olympus', location: [200, 52] },
  ));
  assert.deepEqual(account, {
    locale: null,
    units: { temperature: null, rain: null, wind: null, pressure: null },
    place: null,
    timeZone: null,
  });
  // A response without a user at all, as the older fixtures here have.
  assert.deepEqual(parseAccount(RESPONSE).units, { temperature: null, rain: null, wind: null, pressure: null });
});

test('the station\'s place is kept to two decimals, about a kilometre', () => {
  const { place } = parseAccount(withAccount({}, { ...BERLIN, location: [-74.005974, 40.712776] }));
  assert.deepEqual(place, { lat: 40.71, lon: -74.01 });
});

test('a language tag is canonicalised, and a word that only looks like one is refused', () => {
  assert.equal(canonicalLocale('fr-fr'), 'fr-FR');
  assert.equal(canonicalLocale('en'), 'en');
  assert.equal(canonicalLocale('english'), null);
  assert.equal(canonicalLocale(''), null);
  assert.equal(canonicalLocale(undefined), null);
});
