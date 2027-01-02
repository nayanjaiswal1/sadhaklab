import "server-only"
import { cache } from "react"
import { cookies, headers } from "next/headers"
import { hi } from "@/lib/i18n/messages/hi"
import { intlTag } from "@/lib/i18n/region"
import { appLocale, createI18n, LOCALE_COOKIE, resolveLocale, type AppLocale, type Formats, type Locale, type Messages } from "@/lib/i18n/translate"
import { getAccountLocale, getRegionPreferences } from "@/lib/server/ui-prefs"

export const getLocale = cache(async (): Promise<Locale> => {
  const [account, store, requestHeaders] = await Promise.all([getAccountLocale(), cookies(), headers()])
  return resolveLocale({
    account,
    cookie: store.get(LOCALE_COOKIE)?.value,
    acceptLanguage: requestHeaders.get("accept-language"),
    allowPseudo: process.env.NODE_ENV !== "production",
  })
})

export function localeMessages(locale: Locale): Messages | null {
  return locale === "hi" ? hi : null
}

export const getFormats = cache(async (): Promise<Formats> => {
  const [locale, prefs] = await Promise.all([getLocale(), getRegionPreferences()])
  return { intlLocale: intlTag(locale === "hi" ? "hi" : "en", prefs), timeZone: prefs.timeZone ?? undefined }
})

export const getI18n = cache(async () => {
  const [locale, formats] = await Promise.all([getLocale(), getFormats()])
  return createI18n(locale, localeMessages(locale), formats)
})

export async function staleLocaleCookie(): Promise<AppLocale | null> {
  const [account, store] = await Promise.all([getAccountLocale(), cookies()])
  const saved = appLocale(account)
  return saved && store.get(LOCALE_COOKIE)?.value !== saved ? saved : null
}
