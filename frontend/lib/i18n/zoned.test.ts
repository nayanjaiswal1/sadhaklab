import { describe, expect, it } from "vite-plus/test"
import { fromWall, inputToIso, isoToInput, todayIn, toWall } from "@/lib/i18n/zoned"

describe("zoned times", () => {
  it("reads a typed time in the chosen zone, not the device zone", () => {
    expect(inputToIso("2027-01-02T01:30", "Asia/Kolkata")).toBe("2027-01-01T20:00:00.000Z")
    expect(inputToIso("2027-07-01T17:00", "America/New_York")).toBe("2027-07-01T21:00:00.000Z")
  })

  it("shows what was typed when it is loaded again", () => {
    for (const zone of ["Asia/Kolkata", "America/New_York", "Pacific/Auckland", "UTC"]) {
      expect(isoToInput(inputToIso("2027-03-14T09:45", zone), zone)).toBe("2027-03-14T09:45")
    }
  })

  it("uses the right offset on both sides of a clock change", () => {
    expect(inputToIso("2027-03-14T01:30", "America/New_York")).toBe("2027-03-14T06:30:00.000Z")
    expect(inputToIso("2027-03-14T03:30", "America/New_York")).toBe("2027-03-14T07:30:00.000Z")
  })

  it("round-trips wall dates", () => {
    const instant = new Date("2027-01-01T20:16:00Z")
    expect(toWall(instant, "Asia/Kolkata").getDate()).toBe(2)
    expect(fromWall(toWall(instant, "Asia/Kolkata"), "Asia/Kolkata")).toEqual(instant)
    expect(toWall(instant, undefined)).toEqual(instant)
  })

  it("gives the calendar day of the chosen zone", () => {
    const now = new Date("2027-01-01T20:16:00Z")
    expect(todayIn("Asia/Kolkata", now)).toBe("2027-01-02")
    expect(todayIn("America/New_York", now)).toBe("2027-01-01")
  })
})
