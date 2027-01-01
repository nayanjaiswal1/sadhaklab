"use client";

import { Button } from "@nayanjaiswal1/kit/ui/button";

export function HabitExportButton() {
  return (
    <Button variant="outline" onClick={() => window.print()}>
      Print or save PDF
    </Button>
  );
}
