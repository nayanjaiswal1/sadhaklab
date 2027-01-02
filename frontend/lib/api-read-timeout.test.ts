import { afterEach, expect, it, vi } from "vite-plus/test";
import { apiGet, apiPost } from "@/lib/server/api";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: () => Promise.resolve({ get: () => undefined }),
  headers: () => Promise.resolve(new Headers()),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("limits how long a page read may hang, but never cuts off a write", async () => {
  vi.stubEnv("BACKEND_URL", "http://backend.test");
  const backend = vi.fn((_url: string, _init: RequestInit) => Promise.resolve(Response.json({ data: [] })));
  vi.stubGlobal("fetch", backend);
  await apiGet("/api/things");
  await apiPost("/api/things", {});
  expect(backend.mock.calls.map(([, init]) => init.signal instanceof AbortSignal)).toEqual([true, false]);
});
