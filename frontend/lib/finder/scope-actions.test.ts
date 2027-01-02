import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { searchFinderCatalogAction } from "@/lib/finder/scope-actions";

const server = vi.hoisted(() => ({ permissions: [] as string[] }));

vi.mock("@/lib/server/api", () => ({ apiGet: vi.fn() }));
vi.mock("@/lib/server/permissions", () => ({ getMyPermissions: () => Promise.resolve(server.permissions) }));
vi.mock("@/lib/server/courses", () => ({ getCourses: () => Promise.resolve([]), getEnrollments: vi.fn(), getCourseDetailBySlug: vi.fn() }));
vi.mock("@/lib/server/paths", () => ({
  getPathItems: vi.fn(),
  getUserPaths: vi.fn(),
  getPublicPaths: () =>
    Promise.resolve([
      { name: "System Design Mental Models Roadmap", slug: "mental-models", description: null },
      { name: "LeetCode 150", slug: "leetcode-150", description: "Design of algorithms" },
    ]),
  getDiscoverPaths: () => Promise.reject(new Error("down")),
}));

const pathLabels = async (q: string) => {
  const { data } = await searchFinderCatalogAction(q);
  return data?.find((g) => g.label === "Paths")?.entries.map((e) => e.label);
};

describe("finder catalog search", () => {
  beforeEach(() => {
    server.permissions = ["content.paths"];
  });

  it("finds platform paths the user has not joined, even when one source is down", async () => {
    expect(await pathLabels("system design")).toEqual(["System Design Mental Models Roadmap"]);
  });

  it("returns no paths to someone who may not open them", async () => {
    server.permissions = [];
    expect(await pathLabels("system design")).toEqual([]);
  });
});
