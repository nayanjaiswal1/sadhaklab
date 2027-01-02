import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import { getAdminWhatsNewEntries } from "@/lib/server/whats-new";
import { EntryFormDialog } from "./entry-form-dialog";
import { EntryRow } from "./entry-row";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("What's new") };
}

export default async function PlatformWhatsNewPage() {
  const { t } = await getI18n();
  const entries = await getAdminWhatsNewEntries();

  return (
    <div className="page-container">
      <PageHeader
        description={t("Entries people see under the What's new button, next to notifications. The button shows once an entry is published.")}
        title={t("What's new")}
      >
        <EntryFormDialog />
      </PageHeader>

      {entries.length === 0 ? (
        <p className="empty-state mt-6">{t("No entries yet. Publish one to show the What's new button.")}</p>
      ) : (
        <div className="space-y-4 mt-6">
          {entries.map((entry) => (
            <EntryRow entry={entry} key={entry.id} />
          ))}
        </div>
      )}
    </div>
  );
}
