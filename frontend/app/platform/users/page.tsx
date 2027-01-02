import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import { apiGet } from "@/lib/server/api";
import { getCurrentUser } from "@/lib/server/auth";
import ROUTES from "@/lib/routes";
import { isPlatformOwner } from "@/lib/platform";
import { getPublicPricingTiers } from "@/lib/server/pricing";
import { USER_SEARCH_MIN_CHARS, type PlatformUser } from "@/lib/platform-users";
import { UserSearch } from "./user-search";
import { StaffSection } from "./staff-section";
import { UsersTable } from "./users-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("All users · Platform") };
}

export default async function PlatformUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const { t } = await getI18n();
  const search = (await searchParams).search?.trim() ?? "";
  const searched = search.length >= USER_SEARCH_MIN_CHARS;
  const [viewer, tiers, users] = await Promise.all([
    getCurrentUser(),
    getPublicPricingTiers("individual"),
    searched
      ? apiGet<{ items: PlatformUser[] }>(`/api/admin/users?search=${encodeURIComponent(search)}`).then((r) => r.items)
      : Promise.resolve<PlatformUser[]>([]),
  ]);

  const owner = viewer !== null && isPlatformOwner(viewer);

  return (
    <div className="page-container">
      <PageHeader
        description={t("Find anyone by name or email to change their plan, device limit or staff access. Every change is recorded.")}
        title={t("All users")}
      />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <UserSearch />
        {owner && (
          <Link className="text-sm text-muted-foreground hover:underline" href={ROUTES.PLATFORM_USERS_ERASED}>
            {t("Erased accounts")}
          </Link>
        )}
      </div>
      {searched ? (
        <section className="mt-6">
          <UsersTable ownerId={owner ? (viewer?.id ?? null) : null} tiers={tiers} users={users} />
        </section>
      ) : viewer && owner ? (
        <StaffSection ownerId={viewer.id} />
      ) : (
        <div className="empty-state mt-6">
          <p className="text-muted-foreground">{t("Type at least {USERSEARCHMINCHARS} characters to search.", { USERSEARCHMINCHARS: USER_SEARCH_MIN_CHARS })}</p>
        </div>
      )}
    </div>
  );
}
