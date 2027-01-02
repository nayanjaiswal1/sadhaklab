"use client";

import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

interface ThreadMessage {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at?: string | null;
}

interface TicketThreadProps {
  messages: ThreadMessage[];
  currentUserId?: string;
}

export function TicketThread({ messages, currentUserId }: TicketThreadProps) {
  const { formatDateTime } = useI18n();
  if (messages.length === 0) {
    return <p className="text-sm text-muted-foreground">No messages yet.</p>;
  }

  return (
    <ol aria-label="Messages" className="flex flex-col gap-3">
      {messages.map((msg) => {
        const isMine = msg.sender_id === currentUserId;
        return (
          <li className={cn("flex", isMine ? "justify-end" : "justify-start")} key={msg.id}>
            <div
              className={cn(
                "chat-bubble rounded-lg px-3 py-2 text-sm",
                isMine ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
              )}
            >
              <p className="whitespace-pre-wrap text-inherit">{msg.body}</p>
              <p className={cn("mt-1 text-xs", isMine ? "text-primary-foreground/70" : "text-muted-foreground")}>
                {formatDateTime(msg.created_at, { dateStyle: "medium", timeStyle: "short" })}
                {isMine && msg.read_at ? " · Seen" : ""}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
