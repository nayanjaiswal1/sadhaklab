"use client";

import { formatDate } from "@/lib/tickets/format";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@nayanjaiswal1/kit/ui/dropdown-menu";
import { apiFetch } from "@/lib/client/api";
import { subscribeLiveEvents } from "@/lib/client/live-events";
import { cn } from "@/lib/utils";
import type { I18n } from "@/lib/i18n/translate";
import { useInitialUnread } from "@/lib/notifications/initial-unread";
import type { ListView, Notification, UnreadCountView } from "@/lib/notifications/types";
import { useI18n } from "@/lib/i18n/context";

const POLL_INTERVAL_MS = 60_000;

let sharedUnreadCount: number | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let stopLiveEvents: (() => void) | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((l) => l());
}

function setSharedUnreadCount(count: number) {
  sharedUnreadCount = count;
  notifyListeners();
}

let inFlightPoll: Promise<void> | null = null;

function pollUnreadCount(): Promise<void> {
  if (document.visibilityState !== "visible") return Promise.resolve();
  inFlightPoll ??= apiFetch<UnreadCountView>("/notifications/unread-count")
    .then((res) => {
      if (res) setSharedUnreadCount(res.unread_count);
    })
    .finally(() => {
      inFlightPoll = null;
    });
  return inFlightPoll;
}

function handleVisibilityChange() {
  if (document.visibilityState === "visible") void pollUnreadCount();
}

function subscribeUnreadCount(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    void pollUnreadCount();
    pollTimer = setInterval(() => void pollUnreadCount(), POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    stopLiveEvents = subscribeLiveEvents((event) => {
      if (event.kind === "notifications" || event.kind === "sync") void pollUnreadCount();
    });
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = null;
      stopLiveEvents?.();
      stopLiveEvents = null;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }
  };
}

function relativeTime(iso: string, { t, intlLocale }: I18n): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return t("just now");
  if (mins < 60) return t("{count}m ago", { count: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t("{count}h ago", { count: hours });
  const days = Math.floor(hours / 24);
  if (days < 30) return t("{count}d ago", { count: days });
  return formatDate(iso, intlLocale);
}

interface ListState {
  status: "idle" | "loading" | "loaded" | "error";
  items: Notification[];
}

export function NotificationBell() {
  const i18n = useI18n();
  const { t } = i18n;
  const router = useRouter();
  const initialUnread = useInitialUnread();
  const unreadCount = React.useSyncExternalStore(subscribeUnreadCount, () => sharedUnreadCount ?? initialUnread, () => initialUnread);
  const [list, setList] = React.useState<ListState>({ status: "idle", items: [] });

  async function handleOpenChange(open: boolean) {
    if (!open || list.status === "loading" || list.status === "loaded") return;
    setList((s) => ({ ...s, status: "loading" }));
    const res = await apiFetch<ListView>("/notifications");
    // A failed request must not read as "all caught up"; reopening the menu retries.
    setList(res ? { status: "loaded", items: res.notifications ?? [] } : { status: "error", items: [] });
  }

  function handleSelect(n: Notification) {
    if (!n.read_at) {
      setSharedUnreadCount(Math.max(0, unreadCount - 1));
      setList((s) => ({
        ...s,
        items: s.items.map((item) =>
          item.id === n.id ? { ...item, read_at: new Date().toISOString() } : item,
        ),
      }));
      void apiFetch(`/notifications/${n.id}/read`, { method: "POST" });
    }
    if (n.link_url) router.push(n.link_url);
  }

  function handleMarkAllRead() {
    setSharedUnreadCount(0);
    setList((s) => ({
      ...s,
      items: s.items.map((item) => ({ ...item, read_at: item.read_at ?? new Date().toISOString() })),
    }));
    void apiFetch("/notifications/read-all", { method: "POST" });
  }

  async function handleDelete(n: Notification) {
    const before = list.items;
    const wasUnread = !n.read_at;
    if (wasUnread) setSharedUnreadCount(Math.max(0, unreadCount - 1));
    setList((s) => ({ ...s, items: s.items.filter((item) => item.id !== n.id) }));
    const res = await apiFetch<{ message: string }>(`/notifications/${n.id}`, { method: "DELETE" });
    if (res) return;
    if (wasUnread) setSharedUnreadCount((sharedUnreadCount ?? 0) + 1);
    setList((s) => ({ ...s, items: before }));
    toast.error(t("Could not delete the notification."));
  }

  function handleClearAll() {
    setSharedUnreadCount(0);
    setList((s) => ({ ...s, items: [] }));
    void apiFetch("/notifications", { method: "DELETE" });
  }

  return (
    <DropdownMenu onOpenChange={(open) => void handleOpenChange(open)}>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={unreadCount > 0 ? t("Notifications, {count} unread", { count: unreadCount }) : t("Notifications")}
          className="relative touch-target"
          size="icon"
          variant="ghost"
        >
          <Bell aria-hidden className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute end-0.5 top-0.5 z-raised flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold leading-none text-primary-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-96 max-w-[calc(100vw-1rem)]" sideOffset={8}>
        <div className="flex-between px-2 py-1.5">
          <DropdownMenuLabel className="p-0 text-sm font-normal">{t("Notifications")}</DropdownMenuLabel>
          <div className="flex items-center gap-3">
            {unreadCount > 0 && (
              <Button className="text-xs font-medium text-primary hover:underline"
                type="button"
                variant="unstyled"
                onClick={handleMarkAllRead}
              >
                {t("Mark all read")}
              </Button>
            )}
            {list.items.length > 0 && (
              <Button className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                type="button"
                variant="unstyled"
                onClick={handleClearAll}
              >
                {t("Clear all")}
              </Button>
            )}
          </div>
        </div>
        <DropdownMenuSeparator />
        <div className="focus-inset max-h-112 divide-y divide-border overflow-y-auto">
          {list.status === "loading" && (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">{t("Loading…")}</p>
          )}
          {list.status === "error" && (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground" role="alert">{t("Couldn't load notifications. Close and open to retry.")}</p>
          )}
          {list.status === "loaded" && list.items.length === 0 && (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">{t("You're all caught up.")}</p>
          )}
          {list.items.map((n) => (
            <div className="group relative" key={n.id}>
              <DropdownMenuItem
                className="flex w-full items-start gap-2.5 whitespace-normal py-2.5 ps-3 rounded-none pe-11"
                onSelect={() => handleSelect(n)}
              >
                <span aria-hidden className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", !n.read_at && "bg-primary")} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 break-words">
                  {!n.read_at && <span className="sr-only">{t("Unread")}</span>}
                  <span className={cn("line-clamp-2 text-sm text-foreground", !n.read_at && "font-semibold")}>{n.title}</span>
                  {n.body && <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>}
                  <span className="text-xs text-muted-foreground">{relativeTime(n.created_at, i18n)}</span>
                </span>
              </DropdownMenuItem>
              {/* Hidden until the row is hovered or focused; touch screens have no hover, so it stays. */}
              <DropdownMenuItem
                aria-label={t("Delete notification: {title}", { title: n.title })}
                className="absolute end-1.5 top-1.5 h-8 w-8 justify-center p-0 text-muted-foreground [@media(hover:hover)]:opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
                onSelect={(e) => {
                  e.preventDefault();
                  void handleDelete(n);
                }}
              >
                <X aria-hidden className="h-4 w-4" />
              </DropdownMenuItem>
            </div>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
