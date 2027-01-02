import type { ReactNode } from "react"
import type { MessageKey } from "@/lib/i18n/messages/en"
import type { LANGUAGE_OPTIONS } from "@/lib/constants"

export type AppLocale = (typeof LANGUAGE_OPTIONS)[number]["value"]
const ENABLED_LOCALES: readonly AppLocale[] = ["en"]
export const PSEUDO_RTL_LOCALE = "ar-XB"
export type Locale = AppLocale | typeof PSEUDO_RTL_LOCALE
export type Messages = Partial<Record<MessageKey, string>>

const DEFAULT_LOCALE: AppLocale = "en"
export const LOCALE_COOKIE = "locale"
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export function appLocale(value: string | null | undefined): AppLocale | null {
  return ENABLED_LOCALES.find((locale) => locale === value) ?? null
}

function preferredLocale(acceptLanguage: string | null | undefined): AppLocale | null {
  const ranked = (acceptLanguage ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";")
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="))
      return { language: tag.toLowerCase().split("-")[0], q: q ? Number(q.slice(2)) : 1 }
    })
    .filter(({ q }) => q > 0)
    .sort((a, b) => b.q - a.q)
  for (const { language } of ranked) {
    const match = appLocale(language)
    if (match) return match
  }
  return null
}

interface LocaleSources {
  account?: string | null
  cookie?: string | null
  acceptLanguage?: string | null
  allowPseudo?: boolean
}

export function resolveLocale({ account, cookie, acceptLanguage, allowPseudo }: LocaleSources): Locale {
  if (allowPseudo && cookie === PSEUDO_RTL_LOCALE) return PSEUDO_RTL_LOCALE
  return appLocale(account) ?? appLocale(cookie) ?? preferredLocale(acceptLanguage) ?? DEFAULT_LOCALE
}

export function localeDirection(locale: Locale): "ltr" | "rtl" {
  return locale === PSEUDO_RTL_LOCALE ? "rtl" : "ltr"
}

type Params<T> = Record<string, T>
interface PluralForms {
  one: MessageKey
  other: MessageKey
}

export interface I18n {
  locale: Locale
  intlLocale: string | undefined
  t: (key: MessageKey, params?: Params<string | number>) => string
  text: <T extends string | null | undefined>(english: T) => T extends string ? string : T
  timeZone: string | undefined
  formatDate: (iso: string | Date, options?: Intl.DateTimeFormatOptions) => string
  formatDateTime: (iso: string | Date, options?: Intl.DateTimeFormatOptions) => string
  formatTime: (iso: string | Date, options?: Intl.DateTimeFormatOptions) => string
  formatRelative: (iso: string | Date) => string
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string
  plural: (forms: PluralForms, count: number, params?: Params<string | number>) => string
  rich: (key: MessageKey, params: Params<ReactNode>) => ReactNode[]
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
]

const PLACEHOLDER = /\{(\w+)\}/g

export type Translate = Pick<I18n, "t" | "text" | "plural" | "intlLocale" | "timeZone" | "formatDate" | "formatDateTime" | "formatTime" | "formatRelative" | "formatNumber">

export interface Formats {
  intlLocale?: string
  timeZone?: string
}

export function createI18n(locale: Locale, messages: Messages | null, formats: Formats = {}): I18n {
  const intlLocale = formats.intlLocale ?? (locale === "hi" ? "hi-IN" : undefined)
  const { timeZone } = formats
  const formatter = (fallback: Intl.DateTimeFormatOptions) => (iso: string | Date, options: Intl.DateTimeFormatOptions = fallback) =>
    new Intl.DateTimeFormat(intlLocale, { timeZone, ...options }).format(new Date(iso))
  const catalog: Record<string, string | undefined> = messages ?? {}
  const lookup = (english: string): string => {
    if (locale === PSEUDO_RTL_LOCALE) return `[${english}]`
    return (Object.hasOwn(catalog, english) && catalog[english]) || english
  }
  const t: I18n["t"] = (key, params) => {
    const template = lookup(key)
    return params ? template.replace(PLACEHOLDER, (raw, name: string) => (Object.hasOwn(params, name) ? String(params[name]) : raw)) : template
  }
  const rules = new Intl.PluralRules(locale === PSEUDO_RTL_LOCALE ? "en" : locale)
  return {
    locale,
    intlLocale,
    timeZone,
    formatDate: formatter({ dateStyle: "medium" }),
    formatDateTime: formatter({ dateStyle: "medium", timeStyle: "short" }),
    formatTime: formatter({ timeStyle: "short" }),
    formatRelative: (iso) => {
      const seconds = (new Date(iso).getTime() - Date.now()) / 1000
      const [unit, size] = RELATIVE_UNITS.find(([, s]) => Math.abs(seconds) >= s) ?? ["minute", Infinity]
      return new Intl.RelativeTimeFormat(intlLocale, { numeric: "auto" }).format(Math.round(seconds / size) || 0, unit)
    },
    formatNumber: (value, options) => new Intl.NumberFormat(intlLocale, options).format(value),
    t,
    text: ((english) => english && lookup(english)) as I18n["text"],
    plural: (forms, count, params) => t(rules.select(count) === "one" ? forms.one : forms.other, { count, ...params }),
    rich: (key, params) => lookup(key).split(PLACEHOLDER).map((part, i) => (i % 2 === 1 ? params[part] : part)),
  }
}

export const ENGLISH: Translate = createI18n("en", null)

export function translateOptions<V extends string>(options: readonly { label: string; value: V }[], text: I18n["text"]): { label: string; value: V }[] {
  return options.map((o) => ({ ...o, label: text(o.label) }))
}
