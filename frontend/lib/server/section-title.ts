import "server-only";
import { getCurrentOrgBranding } from "@/lib/orgs/server";

export async function sectionTitle(name: string, suffix = ""): Promise<{ default: string; template: string }> {
  const brand = (await getCurrentOrgBranding()).name || "MindForge";
  return { default: name, template: `%s${suffix} | ${brand}` };
}
