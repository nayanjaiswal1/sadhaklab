"use client";

import { useState } from "react";
import { Loader2, WandSparkles } from "lucide-react";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Label } from "@nayanjaiswal1/kit/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@nayanjaiswal1/kit/ui/popover";
import { Textarea } from "@nayanjaiswal1/kit/ui/textarea";
import { DESIGN_DRAW_PROMPT_MAX } from "@/lib/design";

interface DesignDrawButtonProps {
  isDrawing: boolean;
  onDraw: (prompt: string) => void;
}

export function DesignDrawButton({ isDrawing, onDraw }: DesignDrawButtonProps) {
  const [open, setOpen] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("prompt");
    const prompt = typeof value === "string" ? value.trim() : "";
    if (!prompt) return;
    setOpen(false);
    onDraw(prompt);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button disabled={isDrawing} variant="outline">
          {isDrawing ? <Loader2 aria-hidden className="me-2 h-4 w-4 animate-spin" /> : <WandSparkles aria-hidden className="me-2 h-4 w-4 text-ai" />}
          {isDrawing ? "Drawing…" : "Draw with AI"}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
          <Label htmlFor="design-draw-prompt">What should the AI draw?</Label>
          <Textarea
            required
            className="resize-none"
            id="design-draw-prompt"
            maxLength={DESIGN_DRAW_PROMPT_MAX}
            name="prompt"
            placeholder="Draw the main parts, or: add a retry path after the worker"
            rows={3}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <p className="text-xs text-muted-foreground">It is added below your drawing. Undo removes it.</p>
          <Button size="sm" type="submit">Draw</Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
