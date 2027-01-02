const PARTS: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
}

const pad = (n: number) => String(n).padStart(2, "0")

function wallFields(instant: Date, timeZone: string): number[] {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { ...PARTS, timeZone }).formatToParts(instant).map((p) => [p.type, Number(p.value)]))
  return [parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second]
}

const asUtc = (fields: number[]) => Date.UTC(fields[0], fields[1], fields[2], fields[3], fields[4], fields[5])

export function toWall(value: string | Date, timeZone: string | undefined): Date {
  const instant = new Date(value)
  if (!timeZone || Number.isNaN(instant.getTime())) return instant
  const [y, m, d, h, min, s] = wallFields(instant, timeZone)
  return new Date(y, m, d, h, min, s)
}

export function fromWall(wall: Date, timeZone: string | undefined): Date {
  if (!timeZone || Number.isNaN(wall.getTime())) return wall
  const target = Date.UTC(wall.getFullYear(), wall.getMonth(), wall.getDate(), wall.getHours(), wall.getMinutes(), wall.getSeconds(), wall.getMilliseconds())
  const offsetAt = (ms: number) => asUtc(wallFields(new Date(ms), timeZone)) - Math.floor(ms / 1000) * 1000
  const first = target - offsetAt(target)
  return new Date(target - offsetAt(first))
}

export function inputToIso(value: string, timeZone: string | undefined): string {
  return fromWall(new Date(value.includes("T") ? value : `${value}T00:00`), timeZone).toISOString()
}

export function isoToInput(iso: string | Date, timeZone: string | undefined): string {
  const d = toWall(iso, timeZone)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function todayIn(timeZone: string | undefined, now = new Date()): string {
  return isoToInput(now, timeZone).slice(0, 10)
}
