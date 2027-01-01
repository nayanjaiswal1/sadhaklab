import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { Reveal } from "@/components/landing/landing-motion";
import { cn } from "@/lib/utils";

export type SceneTone = "light" | "ink";
export type SceneLayout = "split" | "wide" | "half";

const TONE: Record<SceneTone, { panel: string; text: string; body: string; chip: string; caption: string }> = {
  light: {
    panel: "border border-border bg-card",
    text: "text-foreground",
    body: "text-muted-foreground",
    chip: "bg-primary/10 text-primary",
    caption: "text-muted-foreground",
  },
  ink: {
    panel: "bg-fanout-ink",
    text: "dark text-foreground",
    body: "text-muted-foreground",
    chip: "bg-primary/15 text-primary",
    caption: "text-terminal-muted-foreground",
  },
};

interface LandingSceneProps {
  id: string;
  headline: string;
  body: string;
  bullets?: readonly string[];
  link?: { label: string; href: string };
  plan?: string;
  tone: SceneTone;
  layout?: SceneLayout;
  reverse?: boolean;
  children: ReactNode;
}

export function LandingScene({ id, headline, body, bullets, link, plan, tone, layout = "split", reverse, children }: LandingSceneProps) {
  const t = TONE[tone];
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className={cn(
        "grid min-w-0 scroll-mt-16 gap-6 overflow-hidden rounded-2xl px-5 py-7 sm:px-8 sm:py-9",
        layout !== "half" && "lg:col-span-2",
        layout === "split" ? "items-center lg:grid-cols-2 lg:gap-10" : "content-between",
        t.panel,
      )}
      id={id}
    >
        <Reveal className={cn("min-w-0", t.text)}>
          {plan && <Badge className="mb-3" variant="outline">{plan}</Badge>}
          <h2 className={cn("text-balance text-xl font-extrabold leading-tight tracking-tight", layout === "half" ? "sm:text-2xl" : "sm:text-3xl")} id={`${id}-heading`}>
            {headline}
          </h2>
          <p className={cn("mt-3 max-w-2xl text-pretty text-sm sm:text-base", t.body)}>{body}</p>
          {bullets && <ul className="mt-4 flex flex-col gap-2">
            {bullets.map((bullet) => (
              <li className="flex items-start gap-3 text-sm font-medium" key={bullet}>
                <span className={cn("mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full", t.chip)}>
                  <Check aria-hidden className="h-3.5 w-3.5" />
                </span>
                {bullet}
              </li>
            ))}
          </ul>}
          {link && (
            <Link className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href={link.href}>
              {link.label} <ArrowRight aria-hidden className="h-3.5 w-3.5" />
            </Link>
          )}
        </Reveal>
        <Reveal className={cn("min-w-0", reverse && "lg:order-first")} delay={0.1}>
          {children}
          <p className={cn("mt-3 text-center text-xs", t.caption)}>Sample data</p>
        </Reveal>
    </section>
  );
}
