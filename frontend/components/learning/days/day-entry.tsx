"use client";

import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { JournalMarkdown } from "@/components/journal/journal-markdown";

interface DayEntryProps {
  title: string;
  text: string;
  badge?: ReactNode;
  children?: ReactNode;
}

export function DayEntry({ title, text, badge, children }: DayEntryProps) {
  const [open, setOpen] = useState(false);
  return (
    <li className="min-w-0">
      <details className="group/entry rounded-md open:bg-muted/50" onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors duration-fast ease-smooth hover:bg-muted [&::-webkit-details-marker]:hidden">
          <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform duration-fast group-open/entry:rotate-90 motion-reduce:transition-none" />
          <span className="min-w-0 flex-1 break-words">{title}</span>
          {badge}
        </summary>
        {open ? (
          <div className="flex min-w-0 max-w-3xl flex-col gap-3 break-words px-3 pb-4 ps-9 pt-2 text-sm">
            {text ? <JournalMarkdown content={text} /> : <p className="text-muted-foreground">No answer saved yet.</p>}
            {children}
          </div>
        ) : null}
      </details>
    </li>
  );
}
