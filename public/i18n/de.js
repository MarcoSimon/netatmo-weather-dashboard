/**
 * The page's words in German, the reference catalogue. Every entry is a string or a function of the
 * values it needs, already formatted: a sentence is built here, in the
 * language's own word order, and never pieced together by the caller.
 *
 * Numbers, clock times, weekdays and ages come formatted from `locale.js`.
 * Units stay with the values. A no-break space (\u00a0) keeps a number and
 * its unit on one line.
 */
export default {
  /** The browser tab. */
  title: 'Wetter',

  tile: {
    noValues: 'noch keine Werte',
    justNow: 'gerade eben',
    /** "Min: 23,8 °C – Max: 24,8 °C" around the two values. */
    min: 'Min: ',
    max: ' – Max: ',
    /** "Nacht: 11,6 °C (6:40)" around the low and its time. */
    night: 'Nacht: ',
    /** "Arbeitszimmer-Luft hier: 49 %" under a room's humidity curve. */
    otherRoom: (name) => `${name}-Luft hier:`,
  },

  /** Unit symbols that differ by language: rain in millimetres is litres per square metre in German. */
  unit: { mm: 'l/m²' },

  /**
   * A local hour on its own, under the curve and in the forecast: the bare
   * hour (0–23), and the same as `locale.js` writes it ("15:00", "3 PM").
   */
  hour: (hour) => `${hour} Uhr`,

  /** The pressure arrow's label, for assistive technology. */
  trend: {
    risingFast: 'steigt stark',
    rising: 'steigt',
    steady: 'gleichbleibend',
    falling: 'fällt',
    fallingFast: 'fällt stark',
  },

  status: {
    battery: (percent) => `Batterie ${percent}\u00a0%`,
    lost: 'kein Funkkontakt',
    weakRadio: 'Funk schwach',
    weakWifi: 'WLAN schwach',
  },

  server: {
    partial: 'Verbindung zum Server gestört – keine Kurven',
    partialSince: (age) => `Verbindung zum Server gestört – letzte Kurven ${age}`,
    lost: 'Keine Verbindung zum Server',
    lostSince: (age) => `Keine Verbindung zum Server – letzte Antwort ${age}`,
  },

  power: (percent) => `Tablet hängt nicht am Strom – Akku ${percent}\u00a0%`,

  /** The two columns of a reason's table. */
  inside: 'Drinnen',
  outside: 'Draußen',

  airing: {
    label: { air: 'Lüften', brief: 'Kurz lüften', dont: 'Nicht lüften', ask: 'Lüften?' },
    /** What airing does to the humidity; `inRoom` is the outside air at the room's temperature. */
    water: {
      drier: (inRoom) => `Die Außenluft hätte drinnen nur ${inRoom}\u00a0% – Lüften trocknet den Raum.`,
      wetter: (inRoom) => `Die Außenluft hätte drinnen ${inRoom}\u00a0% – Lüften macht den Raum feuchter.`,
      same: (inRoom) => `Die Außenluft hätte drinnen ${inRoom}\u00a0% – Lüften ändert die Feuchte kaum.`,
      humid: (inRoom) => `Der Raum ist feucht, doch die Außenluft hätte drinnen ${inRoom}\u00a0% – Lüften trocknet kaum.`,
    },
    /** What airing does to the temperature. */
    temperature: {
      cooler: 'Draußen ist es kühler – Lüften kühlt den Raum.',
      warmer: 'Draußen ist es wärmer – Lüften wärmt den Raum.',
      warm: 'Der Raum ist warm, doch Lüften kühlt ihn kaum.',
      same: 'Lüften ändert die Temperatur kaum.',
    },
    /** The quiet answer while no rule applies: the two sentences above. */
    ask: (water, temperature) => `Kein Grund zu lüften. ${water} ${temperature}`,
    /** CO₂ is high; `caveat` is null, or why only briefly. */
    co2: (caveat) => `Ab 1000\u00a0ppm ist die Luft verbraucht.${caveat ? ` ${caveat}` : ''}`,
    caveat: {
      humid: (inRoom) => `Die Außenluft hätte drinnen ${inRoom}\u00a0% – nur kurz.`,
      hot: 'Draußen ist es wärmer – nur kurz.',
    },
    hot: 'Draußen ist es wärmer – Lüften heizt den Raum auf.',
  },

  window: {
    label: 'Fenster auf?',
    since: 'Seit',
    why: {
      co2: 'So schnell fällt CO₂ nur bei offenem Fenster.',
      cooling: 'So schnell folgt der Raum der Außenluft nur bei offenem Fenster.',
    },
    text: (why) => `${why} Nach dem Schließen bleibt der Hinweis noch eine Weile stehen.`,
  },

  forecast: {
    label: 'Vorhersage',
    /** The reason's last line: where the forecast is from, and when it was fetched. */
    source: (time) => `Open-Meteo, ${time} Uhr`,
    today: 'Heute',
    high: (degrees) => `höchstens ${degrees}`,
    sun: 'Sonne',
    sunOver: 'heute vorbei',
    sunLeft: (hours) => `noch ${hours}`,
    night: 'Nacht',
    low: (degrees) => `tiefstens ${degrees}`,
    rain: 'Regen',
    /** When rain comes: `hour` is null for the current hour. */
    rainFrom: (hour, percent) => `${hour === null ? 'jetzt' : `ab ${hour}`} · ${percent} %`,
    dry: 'trocken',
    amount: 'Menge',
    tomorrow: 'Morgen',
    rainChance: (percent) => `Regen ${percent} %`,
    wind: 'Wind',
    gusts: (speed) => `Böen bis ${speed}`,
    felt: 'Gefühlt',
  },

  /** The `?diag` overlay, for whoever sets up a wall. */
  diag: {
    unknown: 'unbekannt',
    screen: 'Bildschirm',
    mode: 'Modus',
    pinned: ' (gepinnt!)',
    device: 'Gerät',
    noData: 'keine Daten',
    eveningFrom: 'Abend ab',
    forecast: 'Vorhersage',
    present: 'da',
    missing: 'fehlt',
    zone: 'Zone',
    language: 'Sprache',
    units: 'Einheiten',
    differs: ' (abweichend!)',
    yes: 'ja',
    no: 'nein',
  },
};
