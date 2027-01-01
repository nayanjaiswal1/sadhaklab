import "server-only";

import { apiGet } from "@/lib/server/api";
import type { PlacementSettings, PlacementStatus } from "./types";

export function getPlacement(pathId: string): Promise<PlacementStatus> {
  return apiGet<PlacementStatus>(`/api/paths/${pathId}/placement`);
}

export function getPlacementSettings(): Promise<PlacementSettings> {
  return apiGet<PlacementSettings>("/api/org/placement-settings");
}
