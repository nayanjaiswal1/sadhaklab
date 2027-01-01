import type { Metadata } from "next";

import { DashboardFilters } from "@/components/workspace/dashboard/dashboard-filters";
import { DashboardHealthBadge } from "@/components/workspace/dashboard/dashboard-health-badge";
import { DeliverySection } from "@/components/workspace/dashboard/delivery-section";
import { NeedsAttentionList } from "@/components/workspace/dashboard/needs-attention-list";
import { PlanTree } from "@/components/workspace/dashboard/plan-tree";
import { QualitySection } from "@/components/workspace/dashboard/quality-section";
import { CSVExportButtons } from "@/components/workspace/dashboard/csv-export-buttons";
import { ReleaseMetricsSection } from "@/components/workspace/dashboard/release-metrics-section";
import { WorkspaceGitlabSection } from "@/components/workspace/gitlab/workspace-gitlab-section";
import { TeamSection } from "@/components/workspace/dashboard/team-section";
import { WeeklySummaryCard } from "@/components/workspace/dashboard/weekly-summary-card";
import { getWorkspaceDashboard } from "@/lib/workspace/phase4-server";
import { getWorkspace, listWorkspaceMembers, listWorkspaceTracks } from "@/lib/workspace/server";
import { PROJECT_STATUS_LABEL } from "@/lib/workspace/roles";

export const metadata: Metadata = {
  title: "Dashboard",
};

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string; to?: string; track?: string; user?: string }>;
}

function Collapsed({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="border-t border-border pt-4">
      <summary className="subsection-title cursor-pointer py-1">{title}</summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

export default async function WorkspaceDashboardPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const sp = await searchParams;

  const [workspace, tracks, members, dashboard] = await Promise.all([
    getWorkspace(id),
    listWorkspaceTracks(id),
    listWorkspaceMembers(id),
    getWorkspaceDashboard(id, { from: sp.from, to: sp.to, track: sp.track, user: sp.user }),
  ]);

  const isManagerPlus = workspace.my_role === "owner" || workspace.my_role === "manager" || workspace.is_overseer;
  const isTrackLead = workspace.led_track_ids.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-5">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-sm text-muted-foreground">{workspace.title}</span>
          <div className="flex flex-wrap items-center gap-3">
          <h1 className="page-title">Dashboard</h1>
          <DashboardHealthBadge health={dashboard.header.health} />
          <span className="text-sm text-muted-foreground">{PROJECT_STATUS_LABEL[dashboard.header.status]}</span>
          </div>
        </div>
        <DashboardFilters
          members={members}
          showTrackFilter={isManagerPlus}
          showUserFilter={isManagerPlus || isTrackLead}
          tracks={tracks}
        />
      </header>

      <NeedsAttentionList needsAttention={dashboard.needs_attention} workspaceId={id} />

      <DeliverySection delivery={dashboard.delivery} />

      {isManagerPlus && <WeeklySummaryCard initial={dashboard.ai_summary} workspaceId={id} />}

      {dashboard.release && <ReleaseMetricsSection release={dashboard.release} />}

      <Collapsed title="People">
        <TeamSection people={dashboard.people} tracks={dashboard.tracks} />
      </Collapsed>

      <Collapsed title="Quality">
        <QualitySection quality={dashboard.quality} />
      </Collapsed>

      <Collapsed title="Plan">
        <PlanTree nodes={dashboard.plan_tree} workspaceId={id} />
      </Collapsed>

      {workspace.assignment_id && (workspace.gitlab_web_url || workspace.provision_status) && (
        <WorkspaceGitlabSection workspaceId={id} workspaceTitle={workspace.title} />
      )}

      {isManagerPlus && (
        <Collapsed title="Export">
          <CSVExportButtons workspaceId={id} />
        </Collapsed>
      )}
    </div>
  );
}
