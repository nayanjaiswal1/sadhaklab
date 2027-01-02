export const REFRESH_GRACE_MS = 5000;

export type ActionPhase = "idle" | "working" | "settling" | "released";

export function isActionPending(phase: ActionPhase, transitioning: boolean): boolean {
  return phase === "working" || (phase === "settling" && transitioning);
}

export function guardRefresh(phase: ActionPhase, transitioning: boolean, retry: () => void): (() => void) | undefined {
  if (phase !== "settling" || !transitioning) return undefined;
  const timer = setTimeout(retry, REFRESH_GRACE_MS);
  return () => clearTimeout(timer);
}
