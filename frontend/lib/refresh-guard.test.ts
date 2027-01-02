import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { guardRefresh, isActionPending, REFRESH_GRACE_MS } from "@/lib/refresh-guard";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("refresh guard", () => {
  it("asks for the page again when the refresh after a saved change never lands", () => {
    const retry = vi.fn();
    guardRefresh("settling", true, retry);
    vi.advanceTimersByTime(REFRESH_GRACE_MS);
    expect(retry).toHaveBeenCalledOnce();
  });

  it("sends nothing extra when the refresh lands in time", () => {
    const retry = vi.fn();
    guardRefresh("settling", true, retry)?.();
    vi.advanceTimersByTime(REFRESH_GRACE_MS * 2);
    expect(retry).not.toHaveBeenCalled();
  });

  it("does not start counting while the save itself is running", () => {
    expect(guardRefresh("working", true, vi.fn())).toBeUndefined();
  });

  it("enables the button again once released, even if the stuck refresh is still open", () => {
    expect(isActionPending("working", false)).toBe(true);
    expect(isActionPending("settling", true)).toBe(true);
    expect(isActionPending("settling", false)).toBe(false);
    expect(isActionPending("released", true)).toBe(false);
  });

  it.each([
    "components/cohort/action-button.tsx",
    "components/sessions/credit-pack-manager.tsx",
    "components/sessions/availability-exceptions.tsx",
    "app/(app)/admin/rbac/roles/role-actions-menu.tsx",
    "app/(app)/admin/rbac/roles/role-bulk-actions.tsx",
    "app/(app)/admin/coupons/create-coupon-dialog.tsx",
  ])("%s saves through the guarded transition", (file) => {
    const source = readFileSync(file, "utf8");
    expect(source).toContain("useActionTransition()");
    expect(source).not.toMatch(/\buseTransition\b/);
  });
});
