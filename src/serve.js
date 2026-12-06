/**
 * The HTTP server as a program. It runs next to the poller as its own process:
 * a crash here must never be able to take the token file with it.
 */
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { loadServerConfig, resolveForecastPlace, resolveSettings } from './config.js';
import { createForecast } from './openMeteo.js';
import { log } from './log.js';
import { openReader } from './reader.js';
import { createHandler } from './server.js';

const PUBLIC_DIR = fileURLToPath(new URL('../public', import.meta.url));

function main() {
  const config = loadServerConfig();
  const reader = openReader(config.databaseFile);
  // Asked again on every request and every forecast round, so a change in
  // the Netatmo app, or the first cycle of a freshly started poller, needs no
  // restart here.
  const settings = () => resolveSettings(config.install, reader.account());
  const place = () => resolveForecastPlace(config.forecastPlace, reader.account());
  const forecast = createForecast({ place, timeZone: () => settings().timeZone });
  const { locale, units, timeZone } = settings();
  log.info(`settings: ${locale}, ${Object.values(units).join('/')}, ${timeZone}`);
  if (!place()) log.info('no place for the forecast yet — set FORECAST_LAT/FORECAST_LON or let the poller store the station\'s');
  const server = createServer(createHandler({ reader, publicDir: PUBLIC_DIR, forecast, settings }));

  server.on('error', (error) => {
    log.error(`server failed: ${error.message}`);
    forecast?.stop();
    reader.close();
    process.exitCode = 1;
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      log.info(`${signal} — stopping`);
      // The tablet keeps its connection open; without this, close() would
      // wait for it to time out.
      forecast?.stop();
      server.closeAllConnections();
      server.close(() => reader.close());
    });
  }

  server.listen(config.port, config.host, () => {
    log.info(`serving ${config.databaseFile} on http://${config.host}:${config.port} — Ctrl-C to stop`);
    forecast?.start();
  });
}

try {
  main();
} catch (error) {
  log.error(error.message);
  process.exitCode = 1;
}
