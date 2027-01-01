import { CalendarClock, TerminalSquare, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { getI18n } from "@/lib/server/i18n";

const HIGHLIGHTS = [
  {
    icon: TerminalSquare,
    title: "Practice in-browser",
    description: "Write, run, and get instant feedback without leaving the page.",
  },
  {
    icon: CalendarClock,
    title: "Review before you forget",
    description: "Flashcards and mistakes come back on a schedule.",
  },
  {
    icon: ShieldCheck,
    title: "Your organization's data stays separate",
    description: "Every organization works in its own space.",
  },
] as const;

export async function AuthBrandPanel() {
  const { t, text } = await getI18n();
  return (
    <aside className="relative hidden flex-col overflow-hidden border-e border-sidebar-border bg-sidebar p-12 lg:flex">
      <span aria-hidden className="pointer-events-none absolute -bottom-16 -end-16 opacity-10">
        <BrandMark iconClassName="h-80 w-80" showName={false} />
      </span>

      <BrandMark className="relative" />

      <div className="relative my-auto flex max-w-md flex-col gap-8">
        <h2 className="page-title text-balance">{t("Forge knowledge that lasts.")}</h2>
        <ul className="flex list-none flex-col gap-5">
          {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
            <li className="flex items-start gap-3" key={title}>
              <span className="flex-center h-9 w-9 shrink-0 rounded-md bg-primary/10 text-primary">
                <Icon aria-hidden className="h-5 w-5" />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="font-semibold text-foreground">{text(title)}</span>
                <span className="text-sm text-muted-foreground">{text(description)}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
