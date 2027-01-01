import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { ALL_NAV_ITEMS, TUTOR_NAV_GROUPS, searchablePages } from "@/lib/nav";
import { SEARCH_ENTRIES } from "@/lib/search-nav";

const NOT_SEARCHABLE = new Set([
  "/", "/login", "/login/mfa", "/login/sso", "/register", "/forgot-password", "/reset-password", "/verify-email",
  "/legal/accept", "/onboarding", "/org-select", "/org/create", "/org/setup", "/orgs/join", "/invitations/accept",
  "/unavailable", "/demo", "/dev/lab-bar-preview", "/settings/integrations/authorize",
  "/achievements", "/mentoring", "/mentoring/tickets", "/support/queue", "/org", "/org/settings/members", "/settings",
  "/sessions/credits", "/platform/staff", "/platform/jobs/workers", "/learning/days", "/learning/overview", "/now/focus-wall",
]);

const staticPages = (dir: string, url = ""): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === "page.tsx") return [url || "/"];
    if (!entry.isDirectory() || /^[[@_]/.test(entry.name)) return [];
    return staticPages(join(dir, entry.name), entry.name.startsWith("(") ? url : `${url}/${entry.name}`);
  });

describe("global search coverage", () => {
  it("lists every static page, so a new page cannot ship unfindable", () => {
    const everything = new Set<string>(Object.values(PERMISSIONS).flatMap((group) => Object.values(group)));
    const pages = searchablePages([...Object.values(ALL_NAV_ITEMS), ...TUTOR_NAV_GROUPS.flatMap((g) => g.items)], everything, { platform_role: "super_admin" });
    const known = new Set([...pages, ...SEARCH_ENTRIES].map((p) => p.href.split("#")[0]));
    const missing = staticPages(join(process.cwd(), "app")).filter((p) => !known.has(p) && !NOT_SEARCHABLE.has(p));
    expect(missing, "add each to SEARCH_ENTRIES in lib/search-nav.ts (or a nav list)").toEqual([]);
  });
});
