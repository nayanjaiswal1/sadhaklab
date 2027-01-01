import type { ReactNode } from "react";

export function LandingSceneGrid({ children }: { children: ReactNode }) {
  return (
    <div className="px-4 py-2 sm:px-6">
      <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-2">{children}</div>
    </div>
  );
}
