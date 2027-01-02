"use client";

import { useI18n } from "@/lib/i18n/context";
import { humanizeKey } from "@/lib/humanize";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { InviteForm } from "@/app/(app)/calendar/invite-form";
import type { Attendee, EventInvite, RsvpStatus } from "@/lib/calendar/types";

export const RSVP_BADGE: Record<RsvpStatus, "default" | "secondary" | "destructive"> = {
  pending: "secondary",
  accepted: "default",
  declined: "destructive",
};

export const RSVP_LABEL: Record<RsvpStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  declined: "Declined",
};

interface EventAttendeesProps {
  eventId: string;
  attendees: Attendee[] | null;
  pendingInvites: EventInvite[] | null;
  onInvited: (invite: EventInvite) => void;
}

export function EventAttendees({ eventId, attendees, pendingInvites, onInvited }: EventAttendeesProps) {
  const { t, text } = useI18n();
  return (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">{t("Attendees")}</span>
          {attendees === null ? (
            <div aria-busy className="flex flex-col gap-2">
              <span className="sr-only">{t("Loading attendees…")}</span>
              <span className="skeleton h-4 w-3/4" />
              <span className="skeleton h-4 w-1/2" />
            </div>
          ) : attendees.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("No attendees yet.")}</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {attendees.map((a) => (
                <li className="flex-between gap-2 text-sm" key={a.user_id}>
                  <span className="min-w-0 truncate">{a.name ?? a.email ?? a.user_id}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {a.role === "owner" ? (
                      <Badge variant="outline">{t("Organizer")}</Badge>
                    ) : (
                      <>
                        <Badge variant="outline">{text(humanizeKey(a.role))}</Badge>
                        <Badge variant={RSVP_BADGE[a.rsvp_status]}>{text(RSVP_LABEL[a.rsvp_status])}</Badge>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {pendingInvites && pendingInvites.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {pendingInvites.map((inv) => (
                <li className="flex-between gap-2 text-sm" key={inv.id}>
                  <span className="min-w-0 truncate text-muted-foreground">{inv.email}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <Badge variant="outline">{text(humanizeKey(inv.role))}</Badge>
                    <Badge variant="secondary">{t("Invited")}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <InviteForm eventId={eventId} onInvited={onInvited} />
        </div>
  );
}
