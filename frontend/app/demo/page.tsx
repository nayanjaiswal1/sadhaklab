import type { Metadata } from "next";
import Link from "next/link";

import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { pageMeta } from "@/lib/seo";
import ROUTES from "@/lib/routes";

export const metadata: Metadata = pageMeta("Live demo", "Explore MindForge with realistic mock data. No account needed.");

export default function DemoPage() {
  return (
    <main className="flex min-h-dvh flex-col">
      <header className="flex items-center px-6 py-5 sm:px-8">
        <Link aria-label="Home" className="flex min-h-11 items-center hover:no-underline" href={ROUTES.HOME}>
          <BrandMark />
        </Link>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center px-4 py-16 sm:px-6">
        <div className="flex w-full max-w-xl flex-col items-center gap-8 text-center">
          <div className="flex flex-col gap-3">
            <h1>See MindForge in action</h1>
            <p className="mx-auto max-w-md text-muted-foreground">
              Click through the real dashboard layout and work through a course, fix a broken app in a debug lab, take a quiz and track a problem list. No account needed, and nothing is saved.
            </p>
          </div>

          <Button asChild size="lg">
            <Link href={ROUTES.DEMO_TOUR}>
              Open the demo
            </Link>
          </Button>

          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link className="font-medium" href={ROUTES.LOGIN}>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
