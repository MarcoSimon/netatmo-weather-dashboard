/**
 * The page's words: one catalogue per language in `i18n/`, and `words`, the one
 * in use. The logic modules read their words from `words` and hold none.
 *
 * `words` is a live binding: `app.js` loads the language from `/api/settings`
 * before the first render, and every module sees the new catalogue at once.
 * Until then, and for a language without a catalogue, the page stays German.
 */
import de from './i18n/de.js';

export let words = de;

/** The languages with a catalogue, by their primary subtag. */
export const LANGUAGES = ['de'];

/** `fr-CA` → `fr`; null when no catalogue covers the tag. */
export function languageOf(tag) {
  const language = typeof tag === 'string' ? tag.split('-')[0].toLowerCase() : '';
  return LANGUAGES.includes(language) ? language : null;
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
