import { expect, test } from "vite-plus/test";
import type { DesignScene } from "@/lib/design";
import { DesignSceneSaver } from "./design-saver.ts";

const scene = (name: string) => ({ elements: [], appState: { name } }) as DesignScene;

function setup() {
  const saved: string[] = [];
  const errors: string[] = [];
  const server = { down: false };
  const saver = new DesignSceneSaver(
    async (attemptId, s) => {
      if (server.down) return { error: "offline" };
      saved.push(`${attemptId}:${s.appState.name}`);
      return {};
    },
    (message) => errors.push(message),
  );
  return { saved, errors, server, saver };
}

test("flush writes the latest board of each attempt at once", async () => {
  const { saved, saver } = setup();
  saver.queue("a", scene("one"));
  saver.queue("a", scene("two"));
  saver.queue("b", scene("other"));
  expect(await saver.flush()).toBe(true);
  expect(saved).toEqual(["a:two", "b:other"]);
});

test("a failed save is reported, kept and retried by the next flush", async () => {
  const { saved, errors, server, saver } = setup();
  server.down = true;
  saver.queue("a", scene("one"));
  expect(await saver.flush()).toBe(false);
  expect(await saver.flush()).toBe(false);
  expect(errors).toEqual(["offline", "offline"]);
  server.down = false;
  expect(await saver.flush()).toBe(true);
  expect(saved).toEqual(["a:one"]);
});

test("a retry never overwrites a newer edit", async () => {
  const { saved, server, saver } = setup();
  server.down = true;
  saver.queue("a", scene("old"));
  await saver.flush();
  server.down = false;
  saver.queue("a", scene("new"));
  expect(await saver.flush()).toBe(true);
  expect(saved).toEqual(["a:new"]);
});
