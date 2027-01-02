import { apiGet, apiGetPage } from "@/lib/server/api"
import { fetchAllPages, type Page } from "@nayanjaiswal1/kit/lib/pagination"

export type HighlightSourceType = "wiki_page" | "lesson" | "problem"

export interface Highlight {
  id: string
  user_id: string
  source_type: HighlightSourceType
  source_id: string
  selected_text: string
  text_hash: string
  position_start: number | null
  position_end: number | null
  context_snippet: string | null
  source_url: string | null
  source_orphaned: boolean
  saved_for_revision: boolean
  note?: string
  explanation?: Explanation
  created_at: string
  updated_at: string
}

interface Explanation {
  id: string
  text_hash: string
  selected_text: string
  source_type: string
  explanation: string
  diagram?: string
  model_used: string
  serve_count: number
  from_cache: boolean
  created_at: string
  updated_at: string
}

export interface ExplainResponse {
  highlight_id: string
  explanation: Explanation | null
}

interface AnalyticsEntry {
  text_hash: string
  selected_text: string
  source_type: string
  serve_count: number
  model_used: string
  last_served_at: string
}

interface AnalyticsGroup {
  key: string
  entry_count: number
  total_served: number
  top_text: string
}

export async function getHighlightsForSource(
  sourceType: HighlightSourceType,
  sourceId: string,
): Promise<Highlight[]> {
  return fetchAllPages(
    apiGet<Page<Highlight>>,
    `/api/highlights?source_type=${encodeURIComponent(sourceType)}&source_id=${encodeURIComponent(sourceId)}`,
  )
}

export async function getSavedHighlights(cursor?: string): Promise<Page<Highlight>> {
  return apiGetPage<Highlight>("/api/highlights?saved_only=true", cursor)
}

export async function getHighlightAnalytics(): Promise<AnalyticsEntry[]> {
  return apiGet<AnalyticsEntry[]>("/api/admin/highlights/analytics?limit=100")
}

export async function getHighlightGroups(by: "source_type" | "model_used"): Promise<AnalyticsGroup[]> {
  return apiGet<AnalyticsGroup[]>(`/api/admin/highlights/analytics/groups?by=${by}`)
}
