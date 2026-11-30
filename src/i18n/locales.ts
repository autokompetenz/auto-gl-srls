export const locales = ['it', 'fr', 'en', 'de', 'es', 'el', 'ro', 'nl'] as const

export type Locale = (typeof locales)[number]

export const defaultLocale: Locale = 'it'

export const localeNames: Record<Locale, string> = {
  it: 'Italiano',
  fr: 'Français',
  en: 'English',
  de: 'Deutsch',
  es: 'Español',
  el: 'Ελληνικά',
  ro: 'Română',
  nl: 'Nederlands',
}

export const intlLocales: Record<Locale, string> = {
  it: 'it-IT',
  fr: 'fr-FR',
  en: 'en-GB',
  de: 'de-DE',
  es: 'es-ES',
  el: 'el-GR',
  ro: 'ro-RO',
  nl: 'nl-NL',
}

export function isLocale(value: string | null | undefined): value is Locale {
  return Boolean(value && (locales as readonly string[]).includes(value))
}
