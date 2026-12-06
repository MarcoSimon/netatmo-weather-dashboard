/**
 * The page's words in English, the fallback for a language without a
 * catalogue of its own. Written for the wall, not translated word for word:
 * short enough for the slots the German texts were fitted to, and in the
 * register of a wall that answers a question.
 *
 * The entries and their values are German's (`de.js`). Percentages keep the
 * no-break space the tiles' units have (\u00a0%), so a sentence and the
 * tile above it write a value alike, as SI and NIST write it.
 */
export default {
  title: 'Weather',

  tile: {
    noValues: 'no values yet',
    justNow: 'just now',
    min: 'Min: ',
    max: ' – Max: ',
    night: 'Night: ',
    otherRoom: (name) => `${name} air here:`,
  },

  /** Unit symbols that differ by language. */
  unit: { mm: 'mm' },

  hour: (hour, clock) => clock,

  trend: {
    risingFast: 'rising fast',
    rising: 'rising',
    steady: 'steady',
    falling: 'falling',
    fallingFast: 'falling fast',
  },

  status: {
    battery: (percent) => `Battery ${percent}\u00a0%`,
    lost: 'out of reach',
    weakRadio: 'weak radio',
    weakWifi: 'weak Wi-Fi',
  },

  server: {
    partial: 'Trouble reaching the server – no curves',
    partialSince: (age) => `Trouble reaching the server – curves from ${age}`,
    lost: 'No connection to the server',
    lostSince: (age) => `No connection to the server – last reply ${age}`,
  },

  power: (percent) => `Tablet unplugged – battery ${percent}\u00a0%`,

  inside: 'Inside',
  outside: 'Outside',

  airing: {
    label: { air: 'Air now', brief: 'Air briefly', dont: 'Don’t air', ask: 'Air?' },
    water: {
      drier: (inRoom) => `Outside air would be only ${inRoom}\u00a0% in here – airing dries the room.`,
      wetter: (inRoom) => `Outside air would be ${inRoom}\u00a0% in here – airing makes the room damper.`,
      same: (inRoom) => `Outside air would be ${inRoom}\u00a0% in here – airing hardly changes the humidity.`,
      humid: (inRoom) => `The room is damp, but outside air would be ${inRoom}\u00a0% in here – airing hardly dries it.`,
    },
    temperature: {
      cooler: 'It is cooler outside – airing cools the room.',
      warmer: 'It is warmer outside – airing warms the room.',
      warm: 'The room is warm, but airing hardly cools it.',
      same: 'Airing hardly changes the temperature.',
    },
    ask: (water, temperature) => `No reason to air. ${water} ${temperature}`,
    co2: (caveat) => `From 1000\u00a0ppm on, the air is stale.${caveat ? ` ${caveat}` : ''}`,
    caveat: {
      humid: (inRoom) => `Outside air would be ${inRoom}\u00a0% in here – only briefly.`,
      hot: 'It is warmer outside – only briefly.',
    },
    hot: 'It is warmer outside – airing heats the room.',
  },

  window: {
    label: 'Window open?',
    since: 'Since',
    why: {
      co2: 'CO₂ only falls this fast with a window open.',
      cooling: 'The room only follows the outside air this fast with a window open.',
    },
    text: (why) => `${why} The hint stays a while after the window is closed.`,
  },

  forecast: {
    label: 'Forecast',
    source: (time) => `Open-Meteo, ${time}`,
    today: 'Today',
    high: (degrees) => `high ${degrees}`,
    sun: 'Sun',
    sunOver: 'over for today',
    sunLeft: (hours) => `${hours} left`,
    night: 'Night',
    low: (degrees) => `low ${degrees}`,
    rain: 'Rain',
    rainFrom: (hour, percent) => `${hour === null ? 'now' : `from ${hour}`} · ${percent} %`,
    dry: 'dry',
    amount: 'Amount',
    tomorrow: 'Tomorrow',
    rainChance: (percent) => `Rain ${percent} %`,
    wind: 'Wind',
    gusts: (speed) => `gusts up to ${speed}`,
    felt: 'Feels like',
  },

  diag: {
    unknown: 'unknown',
    screen: 'Screen',
    mode: 'Mode',
    pinned: ' (pinned!)',
    device: 'Device',
    noData: 'no data',
    eveningFrom: 'Evening from',
    forecast: 'Forecast',
    present: 'present',
    missing: 'missing',
    zone: 'Zone',
    language: 'Language',
    units: 'Units',
    differs: ' (differs!)',
    yes: 'yes',
    no: 'no',
  },
};
