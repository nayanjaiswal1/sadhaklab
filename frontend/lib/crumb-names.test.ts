import { expect, it, vi } from "vite-plus/test";
import { getCrumbNames, setCrumbName, subscribeCrumbNames } from "@/lib/crumb-names";

it("tells the breadcrumb about a name that arrives after the page, once per change", () => {
  const listener = vi.fn();
  const stop = subscribeCrumbNames(listener);
  setCrumbName("/courses/docker", "Docker Essentials");
  const first = getCrumbNames();
  setCrumbName("/courses/docker", "Docker Essentials");
  expect(getCrumbNames()).toBe(first);
  setCrumbName("/courses/docker", "Docker in depth");
  expect(getCrumbNames().get("/courses/docker")).toBe("Docker in depth");
  expect(listener).toHaveBeenCalledTimes(2);
  stop();
  setCrumbName("/groups/1", "Team");
  expect(listener).toHaveBeenCalledTimes(2);
});
