import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { anonSnapshot, parseAnonProgress, setAnonModuleCompleted, subscribeAnonProgress } from "./anon-progress.ts";

let stored: Map<string, string>;
let full: boolean;

beforeEach(() => {
  stored = new Map();
  full = false;
  vi.stubGlobal("window", {
    addEventListener: () => {},
    removeEventListener: () => {},
    localStorage: {
      getItem: (k: string) => stored.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (full) throw new Error("quota");
        stored.set(k, v);
      },
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

test("completing a lesson notifies subscribers, even when storage is unavailable", () => {
  const seen: string[][] = [];
  const stop = subscribeAnonProgress(() => seen.push(parseAnonProgress(anonSnapshot("c1")).completedModuleIds));
  setAnonModuleCompleted("c1", "a", true);
  full = true;
  setAnonModuleCompleted("c1", "b", true);
  full = false;
  setAnonModuleCompleted("c1", "a", false);
  stop();
  setAnonModuleCompleted("c1", "c", true);
  expect(seen).toEqual([["a"], ["a", "b"], ["b"]]);
});
