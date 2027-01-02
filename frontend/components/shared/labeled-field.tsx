import type { ReactNode } from "react";
import { Label } from "@nayanjaiswal1/kit/ui/label";
import { cn } from "@/lib/utils";

interface LabeledFieldProps {
  label: string;
  htmlFor: string;
  className?: string;
  children: ReactNode;
}

export function LabeledField({ label, htmlFor, className, children }: LabeledFieldProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}
