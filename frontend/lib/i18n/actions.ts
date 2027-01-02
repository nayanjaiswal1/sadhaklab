"use server"

import { revalidatePath } from "next/cache"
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
