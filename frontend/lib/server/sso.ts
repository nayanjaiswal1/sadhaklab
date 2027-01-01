import "server-only";

import { apiGetPublic } from "@/lib/server/api";

export async function getSSOAvailable(): Promise<boolean> {
  try {
    const { available } = await apiGetPublic<{ available: boolean }>("/api/public/sso", { revalidate: 60 });
    return available;
  } catch (err) {
    console.error("sso availability check failed", err);
    return true;
  }
}
