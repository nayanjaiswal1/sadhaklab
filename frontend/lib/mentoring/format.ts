export function formatResponseTime(minutes: number | null): string | null {
  if (minutes === null) return null;
  if (minutes < 60) return `${Math.round(minutes)}m`;
  return `${(minutes / 60).toFixed(1)}h`;
}

export function formatMentorHeadline(role: string | null, years: number | null): string | null {
  const yearsLabel = years !== null ? `${years} yr${years === 1 ? "" : "s"} experience` : null;
  return [role, yearsLabel].filter(Boolean).join(" · ") || null;
}

export function formatDuration(hours: number | null): string | null {
  if (hours === null) return null;
  return `${hours.toFixed(hours < 10 ? 1 : 0)}h`;
}
