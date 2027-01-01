"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, Wrench } from "lucide-react";

import { cn } from "@/lib/utils";

const GROUP = { hidden: {}, show: { transition: { delayChildren: 0.2, staggerChildren: 0.9 } } } as const;
const BUBBLE = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.25 } } } as const;

export function ConnectorMock() {
  const reduce = useReducedMotion();
  return (
    <div
      aria-hidden
      className="mx-auto w-full max-w-xl overflow-hidden rounded-xl border border-terminal-border bg-terminal text-start shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-terminal-border bg-terminal-chrome px-4 py-2.5 text-xs text-terminal-muted-foreground">
        <span className="font-semibold text-terminal-foreground">Claude</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-fanout-olive" />
          MindForge connected
        </span>
      </div>
      <motion.div
        className="flex flex-col gap-3 p-4 text-sm"
        initial="hidden"
        variants={reduce ? undefined : GROUP}
        viewport={{ once: true, margin: "-60px" }}
        whileInView="show"
      >
        <Bubble className="self-end bg-card text-card-foreground">
          Add a flashcard: what does an index trade away to make reads faster?
        </Bubble>
        <Bubble className="self-start">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-terminal-border px-3 py-1 font-mono text-xs text-terminal-muted-foreground">
            <Wrench aria-hidden className="h-3 w-3" />
            create_flashcard
          </span>
        </Bubble>
        <Bubble className="max-w-sm self-start border border-terminal-border">
          Done. Write speed and storage: every insert also has to update the index.
        </Bubble>
        <Bubble className="self-start">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ai/10 px-3 py-1 text-xs font-medium text-ai">
            <CheckCircle2 aria-hidden className="h-3.5 w-3.5" />
            Card saved · due tomorrow
          </span>
        </Bubble>
      </motion.div>
    </div>
  );
}

function Bubble({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <motion.div className={cn("rounded-xl px-4 py-2.5 text-terminal-foreground", className)} variants={BUBBLE}>
      {children}
    </motion.div>
  );
}
