import type { ReactNode } from "react";

import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { Reveal } from "@/components/landing/landing-motion";

export interface FeatureShowcaseItem {
  label: string;
  description: string;
  lead?: boolean;
  plan?: string;
}

interface LandingFeaturesProps {
  title: string;
  subtitle: string;
  items: FeatureShowcaseItem[];
  id?: string;
  visual?: ReactNode;
}

export function LandingFeatures({ title, subtitle, items, id = "features", visual }: LandingFeaturesProps) {
  const lead = items.filter((item) => item.lead);
  const rest = items.filter((item) => !item.lead);
  return (
    <section aria-labelledby={`${id}-heading`} className="scroll-mt-16 px-4 py-10 sm:px-6 sm:py-14" id={id}>
      <div className="mx-auto max-w-6xl">
        <Reveal className="max-w-3xl">
          <h2 className="text-balance text-2xl font-extrabold tracking-tight sm:text-3xl" id={`${id}-heading`}>
            {title}
          </h2>
          <p className="mt-3 max-w-xl text-pretty text-base text-muted-foreground">{subtitle}</p>
        </Reveal>

        {visual && <div className="mt-8">{visual}</div>}

        {lead.length > 0 && (
          <ul className="mt-8 grid gap-8 md:grid-cols-3">
            {lead.map(({ label, description }) => (
              <li className="border-t-2 border-primary pt-4" key={label}>
                <h3 className="text-xl font-bold tracking-tight">{label}</h3>
                <p className="mt-2 text-pretty text-lg text-muted-foreground">{description}</p>
              </li>
            ))}
          </ul>
        )}

        <ul className="mt-8 grid border-t border-border md:grid-cols-2 md:gap-x-10">
          {rest.map(({ label, description, plan }) => (
            <li className="border-b border-border py-4" key={label}>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{label}</h3>
                {plan && <Badge variant="outline">{plan}</Badge>}
              </div>
              <p className="mt-1 text-pretty text-sm text-muted-foreground">{description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
