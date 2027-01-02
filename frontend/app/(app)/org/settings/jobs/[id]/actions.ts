"use server";

import { revalidatePath } from "next/cache";
import { cancelJob, retryJob, pauseJob, orgJobsPath, type JobsFilter } from "@/lib/jobs/server";
import { apiActionJobsPage, JOBS_PAGE_SIZE } from "@/lib/jobs/jobs-page";
import type { Job } from "@/lib/jobs/types";
import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import ROUTES from "@/lib/routes";
import type { ActionResult } from "@/lib/server/api";

export async function loadMoreOrgJobsAction(
  orgID: string,
  filter: Pick<JobsFilter, "status" | "handler">,
  cursor: string,
): Promise<ActionResult<Page<Job>>> {
  return apiActionJobsPage(orgJobsPath(orgID, { ...filter, after: cursor, limit: JOBS_PAGE_SIZE }));
}

export async function cancelJobAction(
  orgID: string,
  jobID: string,
): Promise<ActionResult> {
  const result = await cancelJob(orgID, jobID);
  revalidatePath(ROUTES.ORG_SETTINGS_JOBS, "layout");
  return result;
}

export async function retryJobAction(
  orgID: string,
  jobID: string,
): Promise<ActionResult> {
  const result = await retryJob(orgID, jobID);
  revalidatePath(ROUTES.ORG_SETTINGS_JOBS, "layout");
  return result;
}

export async function pauseJobAction(
  orgID: string,
  jobID: string,
  paused: boolean,
): Promise<ActionResult> {
  const result = await pauseJob(orgID, jobID, paused);
  revalidatePath(ROUTES.ORG_SETTINGS_JOBS, "layout");
  return result;
}
