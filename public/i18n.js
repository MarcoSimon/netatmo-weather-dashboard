/**
 * The page's words: one catalogue per language in `i18n/`, and `words`, the one
 * in use. The logic modules read their words from `words` and hold none.
 *
 * `words` is a live binding: `app.js` loads the language from `/api/settings`
 * before the first render, and every module sees the new catalogue at once.
 * Until then, and for a language without a catalogue, the page is English.
 */
import en from './i18n/en.js';

export let words = en;

/** The languages with a catalogue, by their primary subtag. */
export const LANGUAGES = ['de', 'en', 'fr'];

/** `fr-CA` → `fr`; null when no catalogue covers the tag. */
export function languageOf(tag) {
  const language = typeof tag === 'string' ? tag.split('-')[0].toLowerCase() : '';
  return LANGUAGES.includes(language) ? language : null;
}

/**
 * The tag the page runs in: the account's when a catalogue has its language,
 * else English in the account's region. `es-ES` becomes `en-ES`, which `Intl`
 * writes with a 24-hour clock and a decimal comma, as the household reads its
 * clocks and numbers; a region `Intl` has no English for gives plain `en`.
 */
export function pageLocale(tag) {
  if (languageOf(tag)) return tag;
  let region;
  try {
    region = new Intl.Locale(tag).region;
  } catch {
    // Not a tag at all.
  }
  return region ? `en-${region}` : 'en';
}

/**
 * The language a URL pins for one browser, `?lang=fr-FR`: the tag as given,
 * or null when there is none or it is not a language tag, which leaves the
 * account's. It then goes through `pageLocale` like the account's would.
 */
export function pinnedLocale(query) {
  const tag = query.get('lang');
  try {
    return tag ? new Intl.Locale(tag).toString() : null;
  } catch {
    return null;
  }
}

/** Uses a catalogue that is already loaded. */
export function useCatalogue(catalogue) {
  words = catalogue;
}

/**
 * Loads the catalogue for a language tag, or keeps the current one when there
 * is none or it fails to load: a page in the wrong language beats no page.
 */
export async function loadCatalogue(tag) {
  const language = languageOf(tag);
  if (language === null) return false;
  try {
    useCatalogue((await import(`./i18n/${language}.js`)).default);
    return true;
  } catch (error) {
    console.warn(`catalogue ${language} failed, keeping the current one: ${error.message}`);
    return false;
  }
}
