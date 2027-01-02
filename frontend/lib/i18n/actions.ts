"use server"

import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"
import { appLocale, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from "@/lib/i18n/translate"
import { z } from "zod"
import { apiAction } from "@/lib/server/api"

const regionSchema = z.strictObject({
  timezone: z.string().min(1).max(64),
  region: z.string().regex(/^(auto|[A-Z]{2})$/),
  hour_cycle: z.enum(["auto", "h12", "h23"]),
  week_start: z.enum(["auto", "mon", "sun", "sat"]),
}).partial()

export type RegionChanges = z.infer<typeof regionSchema>

export async function saveRegionAction(changes: RegionChanges): Promise<{ ok: boolean; error?: string }> {
  const parsed = regionSchema.safeParse(changes)
  if (!parsed.success) return { ok: false, error: "Some preferences are not valid." }
  const { timezone, ...prefs } = parsed.data
  const result = await apiAction("POST", "/api/user/onboarding", { ...(timezone && { timezone }), ui_prefs: prefs })
  if (!result.ok) return { ok: false, error: result.error ?? "Couldn't save your preferences." }
  revalidatePath("/", "layout")
  return { ok: true }
}

export async function setLocaleAction(value: string): Promise<{ ok: boolean; error?: string }> {
  const locale = appLocale(value)
  if (!locale) return { ok: false, error: "That language is not available." }
  const store = await cookies()
  if (store.get("access_token")?.value) {
    const result = await apiAction("POST", "/api/user/onboarding", { ui_prefs: { locale } })
    if (!result.ok) return { ok: false, error: result.error ?? "Couldn't save your language." }
  }
  store.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  })
  revalidatePath("/", "layout")
  return { ok: true }
}
