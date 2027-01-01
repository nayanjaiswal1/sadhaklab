import { afterEach, expect, it, vi } from "vite-plus/test"
import { apiFetch } from "./api"

afterEach(() => vi.unstubAllGlobals())

it("refreshes an expired session with a JSON request and retries the call", async () => {
  vi.stubGlobal("document", { cookie: "csrf_token=t", querySelector: () => null })
  let signedIn = false
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url === "/api/auth/refresh") {
      signedIn = new Headers(init.headers).get("Content-Type") === "application/json"
      return new Response(null, { status: signedIn ? 200 : 415 })
    }
    return signedIn ? Response.json({ data: "ok" }) : new Response(null, { status: 401 })
  })
  expect(await apiFetch("/x")).toBe("ok")
})
