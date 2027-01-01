"use client";

import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { JournalMarkdown } from "@/components/journal/journal-markdown";

interface DesignFeedbackPanelProps {
  feedback: string | undefined;
  isPending: boolean;
  disabled: boolean;
  onRequest: () => void;
}

export function DesignFeedbackPanel({ feedback, isPending, disabled, onRequest }: DesignFeedbackPanelProps) {
  return (
    <div className="flex flex-col gap-3">
      {!feedback && (
        <p className="text-sm text-muted-foreground">The AI reads the labels and notes on your board and tells you what is strong, what is missing and what to add next.</p>
      )}
      <Button className="w-full" disabled={disabled || isPending} onClick={onRequest}>
        {isPending ? <Loader2 aria-hidden className="me-2 h-4 w-4 animate-spin" /> : <Sparkles aria-hidden className="me-2 h-4 w-4" />}
        {isPending ? "Reviewing your board…" : feedback ? "Get feedback again" : "Get feedback"}
      </Button>
      {feedback && (
        <div className="ai-surface rounded-lg p-4">
          <span className="ai-badge mb-2 inline-flex items-center gap-1">
            <Sparkles aria-hidden className="h-3 w-3" />AI feedback
          </span>
          <JournalMarkdown content={feedback} />
        </div>
      )}
    </div>
  );
}
