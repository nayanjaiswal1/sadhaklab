"use client"

import { useState } from "react"
import { LocateFixed } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@nayanjaiswal1/kit/ui/button"
import { DebouncedSaver } from "@nayanjaiswal1/kit/lib/debounced-saver"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@nayanjaiswal1/kit/ui/select"
import { LanguageSelect } from "@/components/preferences/language-select"
import { PrefRow } from "@/components/preferences/pref-row"
import { SegmentedOption } from "@/components/preferences/segmented-option"
import { LocalTime } from "@/components/shared/local-time"
import { SettingsSection } from "@/components/profile/settings-section"
import { saveRegionAction, type RegionChanges } from "@/lib/i18n/actions"
import { useI18n } from "@/lib/i18n/context"
import { AUTO_REGION, HOUR_CYCLE_OPTIONS, regionOptions, WEEK_START_OPTIONS } from "@/lib/i18n/region"
import { trackSave } from "@/lib/preferences/save-status"

const saver = new DebouncedSaver<Required<RegionChanges>>(trackSave(saveRegionAction), { onError: (message) => toast.error(message) })
if (typeof document !== "undefined") saver.flushWhenHidden()

export interface RegionValues {
  timezone: string | null
  region: string
  hour_cycle: string
  week_start: string
}

interface RegionPanelProps {
  saved: RegionValues
  timezones: readonly string[]
  now: string
}

const zoneName = (zone: string) => zone.replace("Asia/Calcutta", "Asia/Kolkata").replaceAll("_", " ")

export function RegionPanel({ saved, timezones, now }: RegionPanelProps) {
  const { t, intlLocale } = useI18n()
  const [values, setValues] = useState(saved)
  const zones = values.timezone && !timezones.includes(values.timezone) ? [values.timezone, ...timezones] : timezones
  const regions = regionOptions(intlLocale)

  function change(changes: RegionChanges) {
    setValues({ ...values, ...changes })
    saver.queue(changes, { ...saved, timezone: saved.timezone ?? undefined } as Required<RegionChanges>)
  }

  function useLocation() {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (!timezone) {
      toast.error(t("This device does not share its time zone. Choose it from the list."))
      return
    }
    change({ timezone, region: AUTO_REGION, hour_cycle: "auto", week_start: "auto" })
    toast.success(t("Time zone set to {zone}.", { zone: zoneName(timezone) }))
  }

  return (
    <SettingsSection
      description={t("How dates, times and numbers look everywhere in the app.")}
      id="region"
      title={t("Language and region")}
    >
      <div className="divide-y divide-border">
        <PrefRow description={t("Sets the time zone and region from where this device is.")} label={t("Location")} labelId="pref-location">
          <Button type="button" variant="outline" onClick={useLocation}>
            <LocateFixed aria-hidden className="size-4" />
            {t("Use my location")}
          </Button>
        </PrefRow>

        <PrefRow label={t("Language")} labelId="pref-language">
          <LanguageSelect className="w-full sm:w-64" labelledBy="pref-language" />
        </PrefRow>

        <PrefRow description={t("Used for every time you see, and for reminders and streaks.")} label={t("Time zone")} labelId="pref-timezone">
          <Select value={values.timezone ?? undefined} onValueChange={(timezone) => change({ timezone })}>
            <SelectTrigger aria-labelledby="pref-timezone" className="w-full sm:w-64">
              <SelectValue placeholder={t("Choose a time zone")}>{values.timezone && zoneName(values.timezone)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {zones.map((z) => (
                <SelectItem key={z} value={z}>{zoneName(z)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </PrefRow>

        <PrefRow description={t("Decides the order of dates and how numbers are written.")} label={t("Region")} labelId="pref-region">
          <Select value={values.region} onValueChange={(region) => change({ region })}>
            <SelectTrigger aria-labelledby="pref-region" className="w-full sm:w-64">
              <SelectValue>
                {values.region === AUTO_REGION ? t("Same as time zone") : regions.find((r) => r.value === values.region)?.label}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={AUTO_REGION}>{t("Same as time zone")}</SelectItem>
              {regions.map((r) => (
                <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </PrefRow>

        <PrefRow label={t("Clock")} labelId="pref-clock">
          <SegmentedOption
            itemWidth="6rem"
            labelId="pref-clock"
            options={HOUR_CYCLE_OPTIONS}
            value={values.hour_cycle}
            onChange={(hour_cycle) => change({ hour_cycle: hour_cycle as RegionChanges["hour_cycle"] })}
          />
        </PrefRow>

        <PrefRow label={t("Week starts on")} labelId="pref-week">
          <Select value={values.week_start} onValueChange={(week_start) => change({ week_start: week_start as RegionChanges["week_start"] })}>
            <SelectTrigger aria-labelledby="pref-week" className="w-full sm:w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WEEK_START_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{t(o.label)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </PrefRow>

        <PrefRow label={t("Example")} labelId="pref-example">
          <LocalTime className="text-sm font-medium tabular-nums" iso={now} />
        </PrefRow>
      </div>
    </SettingsSection>
  )
}
