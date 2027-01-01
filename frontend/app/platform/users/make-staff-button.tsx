"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import { setPlatformStaffRoleAction } from "./staff-actions";

export function MakeStaffButton({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function promote() {
    startTransition(async () => {
      const result = await setPlatformStaffRoleAction(userId, "platform_admin");
      if (result.ok) toast.success(`${name} is now platform staff.`);
      else toast.error(result.error ?? "Couldn't add this person to staff.");
      setOpen(false);
    });
  }

  return (
    <>
      <Button disabled={isPending} size="sm" variant="outline" onClick={() => setOpen(true)}>
        Make staff
      </Button>
      <ConfirmDialog
        confirmLabel="Add to staff"
        description="Staff can approve or reject organization change requests and manage access requests, pricing and features across every organization."
        open={open}
        pending={isPending}
        title={`Give ${name} platform staff access?`}
        onConfirm={promote}
        onOpenChange={setOpen}
      />
    </>
  );
}
