"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import type { ActionResult } from "@/lib/server/api";
import type { Coupon } from "@/lib/server/coupons";
import { useActionTransition } from "@/lib/use-action-transition";
import { deleteCouponAction, setCouponActiveAction } from "./actions";

const CONFIRMS = {
  deactivate: {
    title: "Deactivate",
    description: "Learners can't use this code until you activate it again. Past purchases keep their discount.",
  },
  delete: {
    title: "Delete",
    description: "This removes the coupon for good.",
  },
};

interface CouponRowActionsProps {
  coupon: Coupon;
}

export function CouponRowActions({ coupon }: CouponRowActionsProps) {
  const [confirm, setConfirm] = useState<keyof typeof CONFIRMS | null>(null);
  const [pending, startTransition] = useActionTransition();

  function run(action: () => Promise<ActionResult<unknown>>, done: string) {
    startTransition(async () => {
      const res = await action();
      setConfirm(null);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(done);
    });
  }

  function handleConfirm() {
    if (confirm === "delete") run(() => deleteCouponAction(coupon.id), "Coupon deleted.");
    else run(() => setCouponActiveAction(coupon.id, false), "Coupon deactivated.");
  }

  return (
    <>
      {coupon.is_active ? (
        <Button disabled={pending} size="sm" variant="outline" onClick={() => setConfirm("deactivate")}>
          Deactivate
        </Button>
      ) : (
        <Button
          disabled={pending}
          size="sm"
          variant="outline"
          onClick={() => run(() => setCouponActiveAction(coupon.id, true), "Coupon activated.")}
        >
          Activate
        </Button>
      )}
      {coupon.redeemed_count === 0 && (
        <Button disabled={pending} size="sm" variant="outline" onClick={() => setConfirm("delete")}>
          Delete
        </Button>
      )}
      {confirm && (
        <ConfirmDialog
          destructive
          open
          confirmLabel={CONFIRMS[confirm].title}
          description={CONFIRMS[confirm].description}
          pending={pending}
          title={`${CONFIRMS[confirm].title} ${coupon.code}?`}
          onConfirm={handleConfirm}
          onOpenChange={(open) => !open && setConfirm(null)}
        />
      )}
    </>
  );
}
