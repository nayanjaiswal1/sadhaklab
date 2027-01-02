import { describe, expect, it } from "vite-plus/test"
import { firstWeekday, intlTag, regionForTimeZone, validTimeZone } from "@/lib/i18n/region"
import { createI18n } from "@/lib/i18n/translate"

describe("region", () => {
  it("finds the country of a time zone under its old and new name", () => {
    expect(regionForTimeZone("Asia/Kolkata")).toBe("IN")
    expect(regionForTimeZone("Asia/Calcutta")).toBe("IN")
    expect(regionForTimeZone("UTC")).toBeNull()
    expect(regionForTimeZone("Not/AZone")).toBeNull()
  })

  it("lets a saved choice win over the time zone", () => {
    expect(intlTag("en", { timeZone: "Asia/Kolkata" })).toBe("en-IN")
    expect(intlTag("en", { region: "GB", timeZone: "Asia/Kolkata", hourCycle: "h23", weekStart: "sat" })).toBe("en-GB-u-fw-sat-hc-h23")
    expect(intlTag("en", { region: "ZZ", hourCycle: "bad" })).toBeUndefined()
    expect(intlTag("hi", {})).toBe("hi-IN")
  })

  it("reads the first day of the week from the choice, then the region", () => {
    expect(firstWeekday("en-IN-u-fw-mon")).toBe(1)
    expect(firstWeekday("en-IN")).toBe(0)
    expect(firstWeekday("en-GB")).toBe(1)
  })

  it("rejects an unknown time zone", () => {
    expect(validTimeZone("Mars/Base")).toBeUndefined()
  })

  it("formats in the saved zone and clock", () => {
    const i18n = createI18n("en", null, { intlLocale: "en-IN-u-hc-h23", timeZone: "Asia/Kolkata" })
    expect(i18n.formatDateTime("2027-01-01T20:16:00Z")).toBe("2 Jan 2027, 01:46")
    expect(i18n.formatTime("2027-01-01T17:16:00Z")).toBe("22:46")
  })
})
