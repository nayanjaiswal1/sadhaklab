"use client";

import Link from "next/link";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { BrandMark } from "@/components/shared/brand-mark";
import { AUDIENCE_TABS, LandingAudienceTabs } from "@/components/landing/landing-audience-tabs";
import { LandingMenu } from "@/components/landing/landing-menu";
import { useI18n } from "@/lib/i18n/context";
import ROUTES from "@/lib/routes";
import { cn } from "@/lib/utils";

interface NavLink {
  label: string;
  href: string;
}

interface LandingHeaderProps {
  audience?: "individual" | "org";
  navLinks: readonly NavLink[];
  signedIn?: boolean;
}

export function LandingHeader({ audience, navLinks, signedIn = false }: LandingHeaderProps) {
  const { t, text } = useI18n();
  return (
    <header className="sticky top-0 z-raised border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="page-container grid h-14 grid-cols-[auto_1fr_auto] items-center gap-4">
        <Link aria-label={t("MindForge home")} className="flex min-h-11 items-center" href={ROUTES.HOME}>
          <BrandMark nameClassName="sr-only sm:not-sr-only" />
        </Link>

        <nav aria-label={t("Main")} className={cn("hidden items-center justify-center gap-1", audience ? "lg:flex" : "md:flex")}>
          {navLinks.map(({ label, href }) => (
            <Link
              className="rounded-full px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors duration-fast hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href={href}
              key={href}
            >
              {text(label)}
            </Link>
          ))}
        </nav>

        <div className="col-start-3 flex items-center justify-end gap-1 sm:gap-2 lg:col-start-auto">
          {audience && <LandingAudienceTabs audience={audience} className="hidden md:grid" />}
          {signedIn ? (
            <Button asChild variant="outline">
              <Link href={ROUTES.DASHBOARD}>{t("Back to dashboard")}</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href={ROUTES.LOGIN}>{t("Sign in")}</Link>
              </Button>
              <Button asChild>
                <Link href={ROUTES.REGISTER}>{t("Start free")}</Link>
              </Button>
            </>
          )}
          <LandingMenu
            audienceLinks={audience && AUDIENCE_TABS}
            className={audience ? "lg:hidden" : "md:hidden"}
            links={navLinks}
          />
        </div>
      </div>
    </header>
  );
}
