import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { ORG_STATS, ROLE_COLUMNS, ROLE_MATRIX } from "@/components/landing/org-landing-content";
import { SYSTEM_ROLES } from "@/lib/auth/role-icons";

const golden = JSON.parse(
  readFileSync(join(process.cwd(), "../backend/internal/authz/testdata/role_matrix.golden.json"), "utf8"),
) as Record<string, string[]>;

describe("roles on the organizations page", () => {
  it("names and counts the roles the product really has", () => {
    expect([...SYSTEM_ROLES].sort()).toEqual(Object.keys(golden).sort());
    expect(ORG_STATS.find((s) => s.unit === "roles")?.value).toBe(String(Object.keys(golden).length));
  });

  it("ticks only what each role's permissions allow", () => {
    for (const { label, permission, roles } of ROLE_MATRIX) {
      expect(roles, label).toEqual(ROLE_COLUMNS.filter((role) => golden[role].includes(permission)));
    }
  });
});
