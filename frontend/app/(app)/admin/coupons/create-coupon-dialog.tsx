"use client";

import { useState } from "react";
import { useQueryState, parseAsBoolean } from "nuqs";
import { useWatch, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@nayanjaiswal1/kit/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@nayanjaiswal1/kit/ui/form";
import { Label } from "@nayanjaiswal1/kit/ui/label";
import { FormInputField } from "@nayanjaiswal1/kit/ui/form-input-field";
import { FormSwitchField } from "@nayanjaiswal1/kit/ui/form-switch-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@nayanjaiswal1/kit/ui/select";
import { MultiSelectDropdown } from "@nayanjaiswal1/kit/ui/multi-select-dropdown";
import type { ChecklistOption } from "@nayanjaiswal1/kit/ui/checklist-grid";
import { useCurrency, useMoney } from "@nayanjaiswal1/kit/ui/currency-context";
import { toMinorUnits } from "@nayanjaiswal1/kit/lib/money";
import { useActionTransition } from "@/lib/use-action-transition";
import { createCouponAction } from "./actions";
import { createCouponSchema, limitsToPayload } from "@/lib/coupons";

type FormInput = z.input<typeof createCouponSchema>;
type FormData = z.output<typeof createCouponSchema>;

interface CreateCouponDialogProps {
  courseOptions: ChecklistOption[];
}

export function CreateCouponDialog({ courseOptions }: CreateCouponDialogProps) {
  const [open, setOpen] = useQueryState("modal", parseAsBoolean.withDefault(false));
  const [courseIDs, setCourseIDs] = useState<Set<string>>(new Set());
  const currency = useCurrency();
  const money = useMoney();
  const form = useForm<FormInput, unknown, FormData>({
    resolver: zodResolver(createCouponSchema),
    defaultValues: { code: "", description: "", discount_type: "percent", discount_value: 10, max_per_user: 1, is_active: false },
  });

  const [saving, save] = useActionTransition();

  const onSubmit = (data: FormData) => save(async () => {
    const res = await createCouponAction({
      code: data.code,
      description: data.description?.trim(),
      discount_type: data.discount_type,
      discount_value: data.discount_type === "fixed" ? toMinorUnits(data.discount_value, currency) : data.discount_value,
      max_discount_cents:
        data.discount_type === "percent" && data.max_discount ? toMinorUnits(data.max_discount, currency) : undefined,
      course_ids: Array.from(courseIDs),
      max_redemptions: data.max_redemptions,
      is_active: data.is_active,
      ...limitsToPayload(data, currency),
    });
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(data.is_active ? "Coupon created and active." : "Coupon created. Activate it when you're ready.");
    form.reset();
    setCourseIDs(new Set());
    void setOpen(false);
  });

  const discountType = useWatch({ control: form.control, name: "discount_type" });

  return (
    <Dialog open={open} onOpenChange={(next) => void setOpen(next || null)}>
      <DialogTrigger asChild>
        <Button>New coupon</Button>
      </DialogTrigger>
      <DialogContent className="modal-responsive">
        <DialogHeader>
          <DialogTitle>New coupon</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className="form-stack" onSubmit={form.handleSubmit(onSubmit)}>
            <FormInputField
              control={form.control}
              label="Code"
              name="code"
              placeholder="e.g. LAUNCH25"
            />
            <FormInputField
              control={form.control}
              label="Description (optional)"
              name="description"
              placeholder="What is this coupon for?"
            />
            <FormField
              control={form.control}
              name="discount_type"
              render={({ field }) => (
                <FormItem>
                  <Label>Discount type</Label>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger aria-label="Discount type">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="percent">Percent off</SelectItem>
                      <SelectItem value="fixed">Fixed amount off</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormInputField
              control={form.control}
              label={discountType === "percent" ? "Discount (%)" : `Discount (${currency})`}
              name="discount_value"
              step="any"
              type="number"
            />
            {discountType === "percent" && (
              <FormInputField
                control={form.control}
                label={`Max discount cap (${currency}, optional)`}
                name="max_discount"
                placeholder={`e.g. 200 caps it at ${money(toMinorUnits(200, currency))} off, however large the % is`}
                step="any"
                type="number"
              />
            )}
            <FormInputField
              control={form.control}
              label="Max redemptions (optional)"
              name="max_redemptions"
              placeholder="Leave blank for unlimited"
              type="number"
            />
            <FormInputField
              control={form.control}
              label={`Minimum purchase (${currency}, optional)`}
              name="min_purchase"
              placeholder="Leave blank for no minimum"
              step="any"
              type="number"
            />
            <FormInputField
              control={form.control}
              label="Uses per learner"
              name="max_per_user"
              type="number"
            />
            <FormItem>
              <Label>Courses (optional)</Label>
              <MultiSelectDropdown
                options={courseOptions}
                placeholder={courseOptions.length ? "Search courses…" : "No paid courses yet"}
                selected={courseIDs}
                onToggle={(id) =>
                  setCourseIDs((prev) => {
                    const next = new Set(prev);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  })
                }
              />
              <p className="text-xs text-muted-foreground">Leave empty to apply to any paid course in the org.</p>
            </FormItem>
            <FormSwitchField
              control={form.control}
              description="Off keeps the coupon unusable until you activate it."
              label="Active now"
              name="is_active"
            />
            <Button disabled={saving} type="submit">
              {saving ? "Creating…" : "Create Coupon"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
