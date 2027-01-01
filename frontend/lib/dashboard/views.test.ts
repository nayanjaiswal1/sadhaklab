import { describe, expect, it } from "vite-plus/test";

import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { availableViews, isSupportOnly, resolveView } from "@/lib/dashboard/views";

const { ADMIN, COURSES, PRACTICE, SUPPORT } = PERMISSIONS;

describe("dashboard views", () => {
  it("opens the saved view only when the person may see it", () => {
    const perms = [ADMIN.MANAGE_ORG, COURSES.CREATE, PRACTICE.USE];
    expect(resolveView(perms)).toBe("organization");
    expect(resolveView(perms, "learning")).toBe("learning");
    expect(resolveView(perms, "mentoring")).toBe("organization");
    expect(availableViews([PERMISSIONS.MENTORING.MANAGE_BATCHES])).toEqual(["teaching"]);
    expect(resolveView([PRACTICE.USE], "organization")).toBe("learning");
  });
  it("always has one view, and sends pure support staff to the queue", () => {
    expect(availableViews([])).toEqual(["learning"]);
    expect(isSupportOnly([SUPPORT.MANAGE, PRACTICE.USE])).toBe(true);
    expect(isSupportOnly([SUPPORT.MANAGE, ADMIN.MANAGE_ORG])).toBe(false);
  });
});
