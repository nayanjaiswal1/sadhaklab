"use client"

import "@/lib/zod-messages";
import { createContext, useContext, useMemo } from "react"
import { PasswordLabels } from "@nayanjaiswal1/kit/ui/password-input"
import { createI18n, type Formats, type I18n, type Locale, type Messages } from "@/lib/i18n/translate"

const I18nContext = createContext<I18n>(createI18n("en", null))

interface I18nProviderProps extends Formats {
  locale: Locale
  messages: Messages | null
  children: React.ReactNode
}

export function I18nProvider({ locale, messages, intlLocale, timeZone, children }: I18nProviderProps) {
  const value = useMemo(() => createI18n(locale, messages, { intlLocale, timeZone }), [locale, messages, intlLocale, timeZone])
  const passwordLabels = useMemo(() => ({ show: value.t("Show password"), hide: value.t("Hide password") }), [value])
  return (
    <I18nContext.Provider value={value}>
      <PasswordLabels value={passwordLabels}>{children}</PasswordLabels>
    </I18nContext.Provider>
  )
}

export function useI18n(): I18n {
  return useContext(I18nContext)
}
