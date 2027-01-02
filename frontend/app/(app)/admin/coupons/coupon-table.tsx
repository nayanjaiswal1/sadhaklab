"use client";

import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import type { ChecklistOption } from "@nayanjaiswal1/kit/ui/checklist-grid";
import { InfiniteSentinel } from "@nayanjaiswal1/kit/ui/infinite-sentinel";
import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import type { Coupon } from "@/lib/server/coupons";
import { useInfinitePage } from "@/lib/use-infinite-page";
import { useMoney } from "@nayanjaiswal1/kit/ui/currency-context";
import { loadMoreCouponsAction } from "./actions";
import { CouponRowActions } from "./coupon-row-actions";
import { EditCouponDialog } from "./edit-coupon-dialog";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";

function formatDiscount(
  c: Coupon,
  money: (minorUnits: number) => string,
): string {
  const base =
    c.discount_type === "percent"
      ? `${c.discount_value}% off`
      : `${money(c.discount_value)} off`;
  const withMin = c.min_purchase_cents > 0 ? `${base}, min ${money(c.min_purchase_cents)}` : base;
  if (c.discount_type === "percent" && c.max_discount_cents) {
    return `${withMin} (up to ${money(c.max_discount_cents)})`;
  }
  return withMin;
}

function formatRedemptions(c: Coupon): string {
  const total = c.max_redemptions
    ? `${c.redeemed_count} / ${c.max_redemptions}`
    : `${c.redeemed_count} / ∞`;
  return c.max_per_user > 1 ? `${total} · ${c.max_per_user} per learner` : total;
}

function formatScope(c: Coupon, courseTitleById: Map<string, string>): string {
  if (c.course_ids.length === 0) return "All courses";
  const titles = c.course_ids.map(
    (id) => courseTitleById.get(id) ?? "Unknown course",
  );
  return titles.length <= 2
    ? titles.join(", ")
    : `${titles.slice(0, 2).join(", ")} +${titles.length - 2} more`;
}

interface CouponTableProps {
  page: Page<Coupon>;
  courseTitleById: Map<string, string>;
  courseOptions: ChecklistOption[];
}

export function CouponTable({
  page,
  courseTitleById,
  courseOptions,
}: CouponTableProps) {
  const money = useMoney();
  const {
    items: coupons,
    hasMore,
    loading,
    fetchNext,
  } = useInfinitePage(page, loadMoreCouponsAction);

  return (
    <>
      <ResponsiveTable>
        <table className="w-full text-sm">
          <thead>
            <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
              <th className="pb-2 pe-6 font-medium">Code</th>
              <th className="pb-2 pe-6 font-medium">Discount</th>
              <th className="pb-2 pe-6 font-medium">Courses</th>
              <th className="pb-2 pe-6 font-medium">Redemptions</th>
              <th className="pb-2 pe-6 font-medium">Status</th>
              <th className="pb-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {coupons.map((c) => (
              <tr
                className="whitespace-nowrap border-b border-border last:border-0"
                key={c.id}
              >
                <td className="min-w-0 py-3 pe-6">
                  <p className="font-mono font-medium">{c.code}</p>
                  {c.description && (
                    <p className="truncate text-xs text-muted-foreground">
                      {c.description}
                    </p>
                  )}
                </td>
                <td className="py-3 pe-6 text-muted-foreground" data-label="Discount">
                  {formatDiscount(c, money)}
                </td>
                <td className="min-w-0 truncate py-3 pe-6 text-muted-foreground sm:max-w-64" data-label="Courses">
                  {formatScope(c, courseTitleById)}
                </td>
                <td className="py-3 pe-6 text-muted-foreground" data-label="Redemptions">
                  {formatRedemptions(c)}
                </td>
                <td className="py-3 pe-6" data-label="Status">
                  {c.is_active ? (
                    <Badge variant="default">Active</Badge>
                  ) : (
                    <Badge variant="secondary">Inactive</Badge>
                  )}
                </td>
                <td className="py-3 text-end">
                  <div className="flex flex-wrap justify-end gap-2">
                    <EditCouponDialog
                      coupon={c}
                      courseOptions={courseOptions}
                    />
                    <CouponRowActions coupon={c} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ResponsiveTable>
      <InfiniteSentinel
        hasMore={hasMore}
        loading={loading}
        onVisible={fetchNext}
      />
    </>
  );
}
