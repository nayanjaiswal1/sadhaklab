"use server";

import { revalidatePath } from "next/cache";
import { adminJobsPath, forceRetryJob, pauseAllOrgJobs, cancelAdminJob, type AdminJobsFilter } from "@/lib/jobs/admin-server";
import { apiActionJobsPage, JOBS_PAGE_SIZE } from "@/lib/jobs/jobs-page";
import type { Job } from "@/lib/jobs/types";
import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import ROUTES from "@/lib/routes";
import { requirePlatformOwner } from "@/lib/server/auth";
import type { ActionResult } from "@/lib/server/api";

export async function loadMoreAdminJobsAction(
  filter: Pick<AdminJobsFilter, "org_id" | "status" | "handler">,
  cursor: string,
): Promise<ActionResult<Page<Job>>> {
  await requirePlatformOwner();
  return apiActionJobsPage(adminJobsPath({ ...filter, after: cursor, limit: JOBS_PAGE_SIZE }));
}

export async function forceRetryJobAction(jobID: string): Promise<ActionResult> {
  await requirePlatformOwner();
  const result = await forceRetryJob(jobID);
  revalidatePath(ROUTES.PLATFORM_JOBS, "layout");
  revalidatePath(ROUTES.PLATFORM_AI_USAGE);
  return result;
}

export async function cancelJobAction(jobID: string): Promise<ActionResult> {
  await requirePlatformOwner();
  const result = await cancelAdminJob(jobID);
  revalidatePath(ROUTES.PLATFORM_JOBS, "layout");
  return result;
}

export async function cancelWaitingOrgJobsAction(orgID: string): Promise<ActionResult> {
  await requirePlatformOwner();
  const { ok, error } = await pauseAllOrgJobs(orgID);
  revalidatePath(ROUTES.PLATFORM_JOBS, "layout");
  return { ok, error };
}
