"use client";

import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@nayanjaiswal1/kit/ui/dropdown-menu";
import { deleteRoleAction, disableRoleAction, enableRoleAction } from "@/app/(app)/admin/rbac/roles/actions";
import { humanizeKey } from "@/lib/humanize";
import type { ActionResult } from "@/lib/server/api";
import { useActionTransition } from "@/lib/use-action-transition";
import type { RoleEdit } from "./role-table";

interface Props {
  roleId: string;
  roleName: string;
  isActive: boolean;
  onEdit: (edit: RoleEdit) => void;
}

export function RoleActionsMenu({ roleId, roleName, isActive, onEdit }: Props) {
  const [isPending, startTransition] = useActionTransition();
  const [confirm, setConfirm] = useState<"disable" | "delete" | null>(null);
  const label = humanizeKey(roleName);

  function run(action: (id: string) => Promise<ActionResult>, active: boolean | null, done: string) {
    startTransition(async () => {
      onEdit({ ids: [roleId], active });
      const result = await action(roleId);
      if (result.error) toast.error(result.error);
      else toast.success(`${label} ${done}.`);
      setConfirm(null);
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button aria-label={`Actions for ${label}`} className="touch-target" disabled={isPending} size="icon" variant="ghost">
            <MoreHorizontal aria-hidden className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {isActive ? (
            <DropdownMenuItem onSelect={() => setConfirm("disable")}>Disable</DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => run(enableRoleAction, true, "enabled")}>Enable</DropdownMenuItem>
          )}
          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setConfirm("delete")}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        destructive
        confirmLabel={confirm === "delete" ? "Delete" : "Disable"}
        description={
          confirm === "delete"
            ? "The role is removed for good. A role that people still have can’t be deleted."
            : `People with the ${label} role lose what it lets them do. You can enable it again later.`
        }
        open={confirm !== null}
        pending={isPending}
        title={confirm === "delete" ? `Delete ${label}?` : `Disable ${label}?`}
        onConfirm={() => (confirm === "delete" ? run(deleteRoleAction, null, "deleted") : run(disableRoleAction, false, "disabled"))}
        onOpenChange={(open) => !open && setConfirm(null)}
      />
    </>
  );
}
