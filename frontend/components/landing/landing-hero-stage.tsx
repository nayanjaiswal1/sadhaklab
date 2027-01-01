import type { ReactNode } from "react";

import { LandingCtaButtons } from "@/components/landing/landing-cta-buttons";
import { Reveal } from "@/components/landing/landing-motion";
import { LandingStage } from "@/components/landing/landing-stage";

interface HeroCta {
  label: string;
  href: string;
}

interface LandingHeroStageProps {
  heading: string;
  description: string;
  primaryCta: HeroCta;
  secondaryCta: HeroCta;
  footline: string;
  stage: ReactNode;
  stageNote?: string;
}

export function LandingHeroStage({
  heading,
  description,
  primaryCta,
  secondaryCta,
  footline,
  stage,
  stageNote,
}: LandingHeroStageProps) {
  const sentences = heading.split(/(?<=\.)\s+/);
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden bg-primary/5 pt-12 sm:pt-20">
      <div className="page-container relative">
        <div className="mx-auto max-w-4xl text-center">
          <h1 className="text-balance text-5xl font-extrabold leading-tight tracking-tight sm:text-7xl" id="hero-heading">
            {sentences.map((sentence, index) => (
              <span className={`me-3 inline-block last:me-0 sm:me-5 ${index === sentences.length - 1 ? "text-primary" : ""}`} key={sentence}>
                {sentence}
              </span>
            ))}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg text-muted-foreground sm:text-xl">{description}</p>
          <Reveal delay={0.1}>
            <LandingCtaButtons className="mt-8 sm:justify-center" primaryCta={primaryCta} secondaryCta={secondaryCta} />
          </Reveal>
          <Reveal delay={0.15}>
            <p className="mt-5 text-sm text-muted-foreground">{footline}</p>
          </Reveal>
        </div>

        <div className="mx-auto mt-10 max-w-5xl pb-10 sm:mt-14 sm:pb-16">
          <LandingStage>{stage}</LandingStage>
          {stageNote && <p className="mt-4 text-center text-xs text-muted-foreground">{stageNote}</p>}
        </div>
      </div>
    </section>
  );
}
