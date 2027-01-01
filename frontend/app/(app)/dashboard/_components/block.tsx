import { DashboardSectionHeader } from "./section-header";

interface BlockProps {
  id: string;
  title: string;
  link?: React.ComponentProps<typeof DashboardSectionHeader>["link"];
  children: React.ReactNode;
}

export function Block({ id, title, link, children }: BlockProps) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2 border-t border-border pt-4">
      <DashboardSectionHeader id={id} link={link} size="subsection" title={title} />
      {children}
    </section>
  );
}
