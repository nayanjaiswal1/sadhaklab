export const HOUR_CYCLE_OPTIONS = [
  { label: "Automatic", value: "auto" },
  { label: "12-hour", value: "h12" },
  { label: "24-hour", value: "h23" },
] as const

export const WEEK_START_OPTIONS = [
  { label: "Automatic", value: "auto" },
  { label: "Monday", value: "mon" },
  { label: "Sunday", value: "sun" },
  { label: "Saturday", value: "sat" },
] as const

export const AUTO_REGION = "auto"

const REGIONS =
  "AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ")

type LocaleWithInfo = Intl.Locale & {
  getTimeZones?: () => string[] | undefined
  getWeekInfo?: () => { firstDay: number }
  weekInfo?: { firstDay: number }
}

export interface RegionPrefs {
  region?: string | null
  hourCycle?: string | null
  weekStart?: string | null
  timeZone?: string | null
}

export function validTimeZone(zone: string | null | undefined): string | undefined {
  if (!zone) return undefined
  try {
    return new Intl.DateTimeFormat("en", { timeZone: zone }).resolvedOptions().timeZone && zone
  } catch {
    return undefined
  }
}

const canonical = (zone: string) => new Intl.DateTimeFormat("en", { timeZone: zone }).resolvedOptions().timeZone

let regionByZone: Map<string, string> | null = null

export function regionForTimeZone(zone: string | null | undefined): string | null {
  const known = validTimeZone(zone)
  if (!known) return null
  if (!regionByZone) {
    regionByZone = new Map()
    for (const region of REGIONS) {
      for (const z of (new Intl.Locale(`und-${region}`) as LocaleWithInfo).getTimeZones?.() ?? []) {
        const key = canonical(z)
        if (!regionByZone.has(key)) regionByZone.set(key, region)
      }
    }
  }
  return regionByZone.get(canonical(known)) ?? null
}

export function regionOptions(intlLocale: string | undefined): { value: string; label: string }[] {
  const names = new Intl.DisplayNames(intlLocale ?? "en", { type: "region" })
  return REGIONS.map((value) => ({ value, label: names.of(value) ?? value })).sort((a, b) => a.label.localeCompare(b.label, intlLocale))
}

export function intlTag(language: string, { region, hourCycle, weekStart, timeZone }: RegionPrefs): string | undefined {
  const saved = region && REGIONS.includes(region) ? region : null
  const place = saved ?? regionForTimeZone(timeZone) ?? (language === "hi" ? "IN" : null)
  const ext = [
    WEEK_START_OPTIONS.some((o) => o.value === weekStart) && weekStart !== "auto" ? `-fw-${weekStart}` : "",
    HOUR_CYCLE_OPTIONS.some((o) => o.value === hourCycle) && hourCycle !== "auto" ? `-hc-${hourCycle}` : "",
  ].join("")
  if (!place && !ext) return undefined
  return `${language}${place ? `-${place}` : ""}${ext ? `-u${ext}` : ""}`
}

export function firstWeekday(intlLocale: string | undefined): number {
  const locale = new Intl.Locale(intlLocale ?? "en-US") as LocaleWithInfo
  const chosen = /-fw-(mon|sun|sat)/.exec(intlLocale ?? "")?.[1]
  if (chosen) return { mon: 1, sun: 0, sat: 6 }[chosen] ?? 0
  return ((locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 7) % 7
}
