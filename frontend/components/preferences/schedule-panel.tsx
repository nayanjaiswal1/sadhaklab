"use client"

import { Button } from "@nayanjaiswal1/kit/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@nayanjaiswal1/kit/ui/select"
import { Slider } from "@nayanjaiswal1/kit/ui/slider"
import { SettingsSection } from "@/components/profile/settings-section"
import { PrefRow } from "@/components/preferences/pref-row"
import { DEFAULT_LANDING_PAGE_OPTIONS } from "@/lib/constants"
import type { PreferenceValues } from "@/lib/preferences/types"
import { useI18n } from "@/lib/i18n/context"

const GOAL_SLIDER_MAX = 40
const GOAL_STARTING_HOURS = 5

interface SchedulePanelProps {
  values: PreferenceValues
  onChange: (changes: Partial<PreferenceValues>) => void
}

export function SchedulePanel({ values, onChange }: SchedulePanelProps) {
  const { t } = useI18n()
  const goal = values.weekly_goal_hrs
  const landing = DEFAULT_LANDING_PAGE_OPTIONS.find((o) => o.value === values.default_landing_page)
  const sliderMax = Math.max(GOAL_SLIDER_MAX, goal ?? 0)

  return (
    <SettingsSection description={t("Your weekly target and starting page.")} id="schedule" title={t("Schedule")}>
      <div className="divide-y divide-border">
        <PrefRow description={t("Hours of learning you aim for each week.")} label={t("Weekly goal")} labelId="pref-goal-hrs">
          {goal === null || goal === undefined ? (
            <div className="flex items-center gap-4 sm:w-72">
              <span className="flex-1 text-sm text-muted-foreground">{t("Not set")}</span>
              <Button size="sm" type="button" variant="outline" onClick={() => onChange({ weekly_goal_hrs: GOAL_STARTING_HOURS })}>
                {t("Set a goal")}
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-4 sm:w-72">
              <Slider
                max={sliderMax}
                min={1}
                step={1}
                thumbLabel={t("Weekly goal in hours")}
                value={[goal]}
                onValueChange={([hrs]) => onChange({ weekly_goal_hrs: hrs })}
              />
              <output aria-live="off" className="w-16 shrink-0 text-end text-sm font-medium tabular-nums" htmlFor="pref-goal-hrs">
                {t("{count} h", { count: goal })}
              </output>
            </div>
          )}
        </PrefRow>

        <PrefRow description={t("Where the logo takes you.")} label={t("Start page")} labelId="pref-landing">
          <Select
            value={values.default_landing_page ?? undefined}
            onValueChange={(default_landing_page) => onChange({ default_landing_page })}
          >
            <SelectTrigger aria-labelledby="pref-landing" className="w-full sm:w-64">
              <SelectValue placeholder={t("Dashboard")}>
                {landing && t(landing.label)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {DEFAULT_LANDING_PAGE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{t(o.label)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </PrefRow>
      </div>
    </SettingsSection>
  )
}
