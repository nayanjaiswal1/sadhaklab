"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { InviteSendForm } from "./invite-send-form";
import { InviteTable } from "./invite-table";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import { InfiniteSentinel } from "@nayanjaiswal1/kit/ui/infinite-sentinel";
import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import { SKIPPED_REASON_LABEL } from "@/lib/orgs/invite-emails";
import { useInfinitePage } from "@/lib/use-infinite-page";
import {
  batchInviteAction,
  batchRevokeAction,
  batchResendAction,
  loadMoreInvitesAction,
  revokeInviteAction,
} from "./actions";

export interface Invite {
  id: string;
  email: string;
  role: string;
  invited_by: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  created_at: string;
  email_status: "pending" | "sent" | "failed";
  email_error?: string | null;
}

interface InviteManagerProps {
  orgId: string;
  page: Page<Invite>;
  currentStatus: string;
}

interface RevokeUiState {
  selected: Set<string>;
  confirmId: string | null;
  confirmBatch: boolean;
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export function InviteManager({
  orgId,
  page,
  currentStatus,
}: InviteManagerProps) {
  const { t, text } = useI18n();
  const router = useRouter();
  const { items: invites, hasMore, loading, fetchNext, setItems: setInvites } = useInfinitePage(page, (cursor) =>
    loadMoreInvitesAction(orgId, currentStatus, cursor),
  );
  const [ui, setUi] = useState<RevokeUiState>({ selected: new Set(), confirmId: null, confirmBatch: false });

  async function handleBatchSend(emails: string[], role: string) {
    const res = await batchInviteAction(orgId, emails, role);
    if (res.error || !res.data) {
      toast.error(text(res.error ?? "Couldn't send the invites."));
      return false;
    }
    const { queued, skipped } = res.data;
    if (queued > 0) toast.success(t("Sending {queued}.", { queued: plural(queued, "invite") }));
    if (skipped.length > 0) {
      const reasons = skipped.map((s) => `${s.email} (${SKIPPED_REASON_LABEL[s.reason] ?? s.reason})`).join(", ");
      toast.warning(t("{length} skipped: {reasons}", { length: skipped.length, reasons }));
    }
    router.refresh();
    return true;
  }

  async function handleRevoke(inviteId: string) {
    const before = invites;
    setInvites((prev) => prev.filter((i) => i.id !== inviteId));
    setUi((u) => ({ ...u, confirmId: null }));
    const res = await revokeInviteAction(orgId, inviteId);
    if (res.error) {
      toast.error(text(res.error));
      setInvites(() => before);
      return;
    }
    toast.success(t("Invite revoked"));
  }

  async function handleBatchRevoke() {
    const ids = Array.from(ui.selected);
    const before = invites;
    setInvites((prev) => prev.filter((i) => !ids.includes(i.id)));
    setUi((u) => ({ ...u, selected: new Set(), confirmBatch: false }));
    const res = await batchRevokeAction(orgId, ids);
    if (res.error) {
      toast.error(text(res.error));
      setInvites(() => before);
      return;
    }
    const count = res.data?.revoked ?? ids.length;
    toast.success(t("Revoked {count}", { count: plural(count, "invite") }));
  }

  async function handleBatchResend() {
    const ids = Array.from(ui.selected);
    const res = await batchResendAction(orgId, ids);
    if (res.error) {
      toast.error(text(res.error));
      return;
    }
    const count = res.data?.resent_count ?? ids.length;
    toast.success(t("Resent {count}", { count: plural(count, "invite") }));
    setUi((u) => ({ ...u, selected: new Set() }));
  }

  async function handleResendOne(inviteId: string) {
    const res = await batchResendAction(orgId, [inviteId]);
    if (res.error) {
      toast.error(text(res.error));
      return;
    }
    setInvites((list) =>
      list.map((i) => (i.id === inviteId ? { ...i, email_status: "pending", email_error: null } : i)),
    );
    toast.success(t("Invite email queued"));
  }

  const confirmInvite = ui.confirmId ? invites.find((i) => i.id === ui.confirmId) : undefined;

  return (
    <div className="flex flex-col gap-8 mt-6">
      <InviteSendForm onSend={handleBatchSend} />
      <InviteTable
        currentStatus={currentStatus}
        invites={invites}
        selected={ui.selected}
        onBatchResend={handleBatchResend}
        onBatchRevoke={() => setUi((u) => ({ ...u, confirmBatch: true }))}
        onResend={handleResendOne}
        onRevoke={(inviteId) => setUi((u) => ({ ...u, confirmId: inviteId }))}
        onSelectionChange={(sel) => setUi((u) => ({ ...u, selected: sel }))}
      />
      <InfiniteSentinel hasMore={hasMore} loading={loading} onVisible={fetchNext} />

      <ConfirmDialog
        destructive
        confirmLabel={t("Revoke")}
        description={confirmInvite ? t("This revokes the invite to {email}. They will no longer be able to join with this link.", { email: confirmInvite.email }) : ""}
        open={ui.confirmId !== null}
        title={t("Revoke invite?")}
        onConfirm={() => ui.confirmId && handleRevoke(ui.confirmId)}
        onOpenChange={(open) => !open && setUi((u) => ({ ...u, confirmId: null }))}
      />
      <ConfirmDialog
        destructive
        confirmLabel={t("Revoke ({size})", { size: ui.selected.size })}
        description={t("This revokes {size}. They will no longer be able to join with their links.", { size: plural(ui.selected.size, "invite") })}
        open={ui.confirmBatch}
        title={t("Revoke selected invites?")}
        onConfirm={handleBatchRevoke}
        onOpenChange={(open) => !open && setUi((u) => ({ ...u, confirmBatch: false }))}
      />
    </div>
  );
}
