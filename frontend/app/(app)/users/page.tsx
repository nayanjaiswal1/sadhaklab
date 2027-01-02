import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation"
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { getMyPermissions, permissionDenied } from "@/lib/server/permissions"
import { apiGet } from "@/lib/server/api"
import { getAllOrgMembers, getOrgInvites } from "@/lib/orgs/server";
import Link from "next/link";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import type { Member, OrgRole } from "@/lib/orgs/types";
import { PERMISSIONS } from "@/lib/auth/permission-codes"
import { USER_SORT_OPTIONS } from "@/lib/constants"
import ROUTES from "@/lib/routes"
import { UserFilters } from "@/app/(app)/users/user-filters"
import { ListSearch } from "@/components/shared/list-search"
import { UserTable, type MergedUser, type RoleOption, type UserSummary } from "@/app/(app)/users/user-table"
import { AddPeoplePanel } from "@/app/(app)/users/add-people-panel";
import { InviteList } from "@/app/(app)/users/invite-list";
import { getCurrentOrgId } from "@/lib/server/claims";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";

const USERS_PAGE_SIZE = 100

function mergeUsers(members: Member[], users: UserSummary[]): MergedUser[] {
  const memberByUserId = new Map(members.map((m) => [m.user_id, m]))
  const seen = new Set<string>()

  const fromUsers = users.map((u): MergedUser => {
    const member = memberByUserId.get(u.id)
    seen.add(u.id)
    return {
      id: u.id,
      memberId: u.member_id,
      name: u.name,
      email: u.email,
      avatarUrl: u.avatar_url,
      orgRole: member?.role ?? null,
      title: u.title,
      roleNames: u.role_names,
      status: u.status,
      accountStatus: u.account_status,
      joinedAt: member?.joined_at ?? u.joined_at,
      manageable: u.manageable,
    }
  })

  const fromMembersOnly = members
    .filter((m) => !seen.has(m.user_id))
    .map((m): MergedUser => ({
      id: m.user_id,
      memberId: m.id,
      name: m.name,
      email: m.email,
      avatarUrl: m.avatar_url,
      orgRole: m.role,
      title: m.title,
      roleNames: [],
      status: m.status,
      accountStatus: null,
      joinedAt: m.joined_at,
      manageable: false,
    }))

  return [...fromUsers, ...fromMembersOnly]
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Users") };
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; page?: string; status?: string; role?: string; sort?: string }>
}) {
  const { t } = await getI18n();
  const myPerms = await getMyPermissions()
  const canViewMembers = myPerms.includes(PERMISSIONS.ADMIN.VIEW_MEMBERS)
  const canManageMembers = myPerms.includes(PERMISSIONS.ADMIN.MANAGE_MEMBERS)
  if (!canViewMembers && !canManageMembers) permissionDenied()

  const orgId = await getCurrentOrgId()
  if (!orgId) redirect(ROUTES.ORG_SELECT)

  const { search, page, status, role, sort } = await searchParams
  const pageNumber = Math.max(1, Math.trunc(Number(page)) || 1)
  const query = search?.trim() ?? ""
  const sortOption = USER_SORT_OPTIONS.find((o) => o.value === sort)?.value ?? USER_SORT_OPTIONS[0].value
  const listFilters: Record<string, string> = {
    ...(query ? { search: query } : {}),
    ...(status && status !== "all" ? { status } : {}),
    ...(role && role !== "all" ? { role } : {}),
  }
  const qs = `&${new URLSearchParams({
    ...listFilters,
    sort: sortOption.replace(/^-/, ""),
    dir: sortOption.startsWith("-") ? "desc" : "asc",
  })}`

  const [usersData, orgData] = await Promise.all([
    canViewMembers
      ? Promise.all([
          apiGet<{ users: UserSummary[]; total: number; grantable_org_roles: OrgRole[] }>(`/api/admin/rbac/users?limit=${USERS_PAGE_SIZE}&offset=${(pageNumber - 1) * USERS_PAGE_SIZE}${qs}`),
          apiGet<{ roles: RoleOption[] }>(`/api/admin/rbac/roles?limit=100&active=true`),
        ])
      : null,
    canManageMembers ? Promise.all([getAllOrgMembers(orgId), getOrgInvites(orgId)]) : null,
  ])

  const users = usersData?.[0].users ?? []
  const grantableOrgRoles = usersData?.[0].grantable_org_roles ?? []
  const roles = usersData?.[1].roles ?? []
  const members = orgData?.[0] ?? []
  const total = usersData?.[0].total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE))
  const pageHref = (n: number) =>
    `?${new URLSearchParams({ ...listFilters, ...(sort ? { sort: sortOption } : {}), page: String(n) })}`
  const invitePage = orgData?.[1]
  const pendingCount = invitePage
    ? invitePage.invites.filter((inv) => inv.accepted_at === null && inv.revoked_at === null).length
    : 0
  const mergedUsers = mergeUsers(members, users).slice(0, usersData ? users.length : undefined)

  return (
    <div className="page-container">
      <PageHeader title={t("Users")} description={t("Everyone in your organization and the roles they have.")}>
        {canManageMembers && <AddPeoplePanel orgId={orgId} />}
      </PageHeader>

      {canManageMembers && pendingCount > 0 && (
        <section className="my-6 card-base">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="subsection-title text-foreground">{t("Pending invites")}</h2>
            <Badge variant="secondary">{pendingCount}</Badge>
          </div>
          <InviteList invites={invitePage?.invites ?? []} orgId={orgId} />
        </section>
      )}

      {(canViewMembers || canManageMembers) && (
        <div>
          <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap [&>:first-child]:col-span-2">
            <ListSearch label={t("Search by name or email")} param="search" />
            <UserFilters roleOptions={roles} />
          </div>

          <section className="mt-6">
            {mergedUsers.length === 0 ? (
              <div className="empty-state">
                <p className="text-muted-foreground">{t("No users found.")}</p>
              </div>
            ) : (
              <UserTable grantableOrgRoles={grantableOrgRoles} orgId={orgId} total={total || mergedUsers.length} users={mergedUsers} />
            )}
            {pageCount > 1 && (
              <nav aria-label={t("Pages")} className="flex items-center justify-center gap-3 pt-4">
                {pageNumber > 1 && (
                  <Button asChild variant="outline">
                    <Link href={pageHref(pageNumber - 1)}>{t("Previous")}</Link>
                  </Button>
                )}
                <p className="text-sm text-muted-foreground">
                  {t("Page {pageNumber} of {pageCount} · {total} users", { pageNumber, pageCount, total })}
                </p>
                {pageNumber < pageCount && (
                  <Button asChild variant="outline">
                    <Link href={pageHref(pageNumber + 1)}>{t("Next")}</Link>
                  </Button>
                )}
              </nav>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
