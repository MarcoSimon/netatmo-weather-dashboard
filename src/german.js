/**
 * Puts the page in German for a test file, imported for its effect alone.
 * The page starts in English, but its tests read it in German, the reference
 * catalogue, as it was written and checked on the wall. A test that switches
 * language switches back to this.
 */
import { setLocale } from '../public/locale.js';
import { useCatalogue } from '../public/i18n.js';
import de from '../public/i18n/de.js';

setLocale('de-DE');
useCatalogue(de);
