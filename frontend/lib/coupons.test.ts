import { describe, expect, it } from "vite-plus/test";
import { createCouponSchema } from "@/lib/coupons";

const base = { code: "LAUNCH25", discount_type: "percent", discount_value: "10", max_per_user: "1", is_active: false };
const errorFor = (patch: object) => createCouponSchema.safeParse({ ...base, ...patch }).error?.issues[0]?.path[0];

describe("createCouponSchema", () => {
  it("accepts what the server accepts", () => {
    for (const patch of [
      { code: " launch_25-x " },
      { discount_value: "1" },
      { discount_value: "100" },
      { discount_type: "fixed", discount_value: "250.5" },
      { max_redemptions: "", max_discount: "", min_purchase: "" },
    ]) {
      expect(errorFor(patch)).toBeUndefined();
    }
    expect(createCouponSchema.parse({ ...base, code: " launch25 " }).code).toBe("LAUNCH25");
  });

  it("refuses what the server refuses", () => {
    for (const code of ["AB", "A".repeat(33), "BAD CODE", "50%OFF"]) expect(errorFor({ code })).toBe("code");
    for (const discount_value of ["0", "-5", "101", "12.5", ""]) expect(errorFor({ discount_value })).toBe("discount_value");
  });
});
