/**
 * The page's words in French. Written for the wall, not translated word for
 * word: short enough for the slots the German texts were fitted to.
 *
 * French typography: a no-break space before a colon and before %
 * (\u00a0), a narrow one before ? and ! (\u202f), and apostrophes as ’.
 * Hours on their own are written "15 h", as French clocks are read aloud.
 */
export default {
  title: 'Météo',

  tile: {
    noValues: 'pas encore de valeurs',
    justNow: 'à l’instant',
    // As French forecasts write them: "Min : " wraps the line under the curve.
    min: 'min. ',
    max: ' – max. ',
    night: 'Nuit\u00a0: ',
    otherRoom: (name) => `Air de ${name} ici\u00a0:`,
  },

  /** Unit symbols that differ by language. */
  unit: { mm: 'mm' },

  hour: (hour) => `${hour}\u00a0h`,

  trend: {
    risingFast: 'monte vite',
    rising: 'monte',
    steady: 'stable',
    falling: 'baisse',
    fallingFast: 'baisse vite',
  },

  status: {
    battery: (percent) => `Piles ${percent}\u00a0%`,
    lost: 'hors de portée',
    weakRadio: 'radio faible',
    weakWifi: 'Wi-Fi faible',
  },

  server: {
    partial: 'Liaison au serveur perturbée – pas de courbes',
    partialSince: (age) => `Liaison au serveur perturbée – dernières courbes ${age}`,
    lost: 'Pas de connexion au serveur',
    lostSince: (age) => `Pas de connexion au serveur – dernière réponse ${age}`,
  },

  power: (percent) => `Tablette débranchée – batterie ${percent}\u00a0%`,

  inside: 'Intérieur',
  outside: 'Extérieur',

  airing: {
    label: { air: 'Aérer', brief: 'Aérer un peu', dont: 'Ne pas aérer', ask: 'Aérer\u202f?' },
    water: {
      drier: (inRoom) => `L’air extérieur n’aurait ici que ${inRoom}\u00a0% – aérer assèche la pièce.`,
      wetter: (inRoom) => `L’air extérieur aurait ici ${inRoom}\u00a0% – aérer humidifie la pièce.`,
      same: (inRoom) => `L’air extérieur aurait ici ${inRoom}\u00a0% – aérer change peu l’humidité.`,
      humid: (inRoom) => `La pièce est humide, mais l’air extérieur aurait ici ${inRoom}\u00a0% – aérer l’assèche peu.`,
    },
    temperature: {
      cooler: 'Il fait plus frais dehors – aérer rafraîchit la pièce.',
      warmer: 'Il fait plus chaud dehors – aérer réchauffe la pièce.',
      warm: 'La pièce est chaude, mais aérer la rafraîchit peu.',
      same: 'Aérer change peu la température.',
    },
    ask: (water, temperature) => `Pas de raison d’aérer. ${water} ${temperature}`,
    co2: (caveat) => `À partir de 1000\u00a0ppm, l’air est vicié.${caveat ? ` ${caveat}` : ''}`,
    caveat: {
      humid: (inRoom) => `L’air extérieur aurait ici ${inRoom}\u00a0% – brièvement seulement.`,
      hot: 'Il fait plus chaud dehors – brièvement seulement.',
    },
    hot: 'Il fait plus chaud dehors – aérer surchauffe la pièce.',
  },

  window: {
    label: 'Fenêtre ouverte\u202f?',
    since: 'Depuis',
    why: {
      co2: 'Le CO₂ ne baisse aussi vite qu’avec une fenêtre ouverte.',
      cooling: 'La pièce ne suit aussi vite l’air extérieur qu’avec une fenêtre ouverte.',
    },
    text: (why) => `${why} L’indication reste affichée un moment après la fermeture.`,
  },

  forecast: {
    label: 'Prévisions',
    source: (time) => `Open-Meteo, ${time}`,
    today: 'Journée',
    high: (degrees) => `max. ${degrees}`,
    sun: 'Soleil',
    sunOver: 'plus aujourd’hui',
    sunLeft: (hours) => `encore ${hours}`,
    night: 'Nuit',
    low: (degrees) => `min. ${degrees}`,
    rain: 'Pluie',
    rainFrom: (hour, percent) => `${hour === null ? 'en cours' : `dès ${hour}`} · ${percent}\u00a0%`,
    dry: 'sec',
    amount: 'Quantité',
    tomorrow: 'Demain',
    rainChance: (percent) => `Pluie ${percent}\u00a0%`,
    wind: 'Vent',
    gusts: (speed) => `rafales ${speed}`,
    felt: 'Ressenti',
  },

  diag: {
    unknown: 'inconnu',
    screen: 'Écran',
    mode: 'Mode',
    pinned: ' (épinglé\u202f!)',
    device: 'Appareil',
    noData: 'pas de données',
    eveningFrom: 'Soir dès',
    forecast: 'Prévisions',
    present: 'présentes',
    missing: 'absentes',
    zone: 'Fuseau',
    language: 'Langue',
    units: 'Unités',
    differs: ' (différent\u202f!)',
    yes: 'oui',
    no: 'non',
  },
};
