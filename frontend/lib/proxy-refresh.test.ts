import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test"
import { NextRequest, type NextFetchEvent } from "next/server"
import { proxy } from "@/proxy"

const event = { waitUntil: () => undefined } as unknown as NextFetchEvent

function open(path: string, refreshToken: string) {
  return proxy(new NextRequest(`https://app.test${path}`, { headers: { cookie: `refresh_token=${refreshToken}; csrf_token=c` } }), event)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv("BACKEND_URL", "http://backend.test")
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it("asks the backend once when many requests find the same expired session", async () => {
  const backend = vi.fn(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50))
    return new Response("{}", { status: 200, headers: { "Set-Cookie": "access_token=new; Path=/" } })
  })
  vi.stubGlobal("fetch", backend)
  const pages = Promise.all(Array.from({ length: 12 }, () => open("/dashboard", "burst")))
  await vi.advanceTimersByTimeAsync(50)
  for (const res of await pages) {
    expect(res.headers.get("location")).toBeNull()
    expect(res.headers.getSetCookie().some((c) => c.startsWith("access_token=new"))).toBe(true)
  }
  expect(backend).toHaveBeenCalledTimes(1)
})

it("does not sign the user out when the refresh is rate limited", async () => {
  vi.stubGlobal("fetch", async () => new Response("{}", { status: 429 }))
  const page = open("/dashboard", "limited")
  await vi.runAllTimersAsync()
  const res = await page
  expect(res.status).toBe(503)
  expect(res.headers.get("location")).toBeNull()
})

it("sends a session the backend refused to the login page", async () => {
  vi.stubGlobal("fetch", async () => new Response("{}", { status: 401 }))
  expect((await open("/dashboard", "dead")).headers.get("location")).toContain("/login?next=%2Fdashboard")
})
