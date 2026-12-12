/** Languages of the interface (D-42). */
export const LANGUAGES = ['pl', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((language) => language === value);
}

/**
 * The language to start in (D-161): the visitor's own choice from an earlier visit, else the
 * first browser language we have (`pl-PL` → Polish, `en-US` → English). A browser that names
 * other languages only gets English, the more widely read one; one that names none gets Polish,
 * the language the app is written in.
 */
export function detectLanguage(
  saved: string | null,
  browserLanguages: readonly string[],
): Language {
  if (isLanguage(saved)) {
    return saved;
  }
  for (const tag of browserLanguages) {
    const primary = tag.toLowerCase().split('-')[0];
    if (isLanguage(primary)) {
      return primary;
    }
  }
  return browserLanguages.length > 0 ? 'en' : 'pl';
}
