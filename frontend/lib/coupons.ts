import { z } from "zod";
import { toMajorUnits, toMinorUnits } from "@nayanjaiswal1/kit/lib/money";

const blankToUndefined = (v: unknown) => (v === "" || v === null ? undefined : v);

export const optionalPositive = z.preprocess(blankToUndefined, z.coerce.number().positive().optional());
export const optionalPositiveInt = z.preprocess(blankToUndefined, z.coerce.number().int().positive().optional());

const MAX_PERCENT = 100;

export const couponLimitsShape = {
  min_purchase: z.preprocess(blankToUndefined, z.coerce.number().min(0, "Cannot be negative.").optional()),
  max_per_user: z.coerce.number().int().min(1, "At least 1.").default(1),
};

export const createCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,32}$/, "Use 3 to 32 characters: letters, digits, - and _ only."),
    description: z.string().max(255).optional(),
    discount_type: z.enum(["percent", "fixed"]),
    discount_value: z.coerce.number().positive("Enter a number above 0."),
    max_discount: optionalPositive,
    max_redemptions: optionalPositiveInt,
    is_active: z.boolean(),
    ...couponLimitsShape,
  })
  .refine((v) => v.discount_type !== "percent" || (Number.isInteger(v.discount_value) && v.discount_value <= MAX_PERCENT), {
    path: ["discount_value"],
    message: "Enter a whole number from 1 to 100.",
  });

export function limitsToPayload(v: { min_purchase?: number; max_per_user: number }, currency: string) {
  return {
    min_purchase_cents: v.min_purchase ? toMinorUnits(v.min_purchase, currency) : 0,
    max_per_user: v.max_per_user,
  };
}

export function limitsFromCoupon(c: { min_purchase_cents: number; max_per_user: number }, currency: string) {
  return {
    min_purchase: c.min_purchase_cents ? toMajorUnits(c.min_purchase_cents, currency) : undefined,
    max_per_user: c.max_per_user,
  };
}
