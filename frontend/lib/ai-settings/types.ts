export type AiScope = "site" | "org" | "user";

export const AI_PROVIDER_KINDS = [
  { value: "gemini", label: "Google Gemini", example: "gemini-3.5-flash-lite", pricing: "https://ai.google.dev/gemini-api/docs/pricing" },
  { value: "anthropic", label: "Anthropic Claude", example: "claude-sonnet-5-6", pricing: "https://platform.claude.com/docs/en/about-claude/pricing" },
  { value: "openrouter", label: "OpenRouter (many providers)", example: "openai/gpt-oss-120b", pricing: "https://openrouter.ai/models" },
] as const;

export const AI_PROVIDER_KIND_VALUES = AI_PROVIDER_KINDS.map((k) => k.value);

export const AI_PRICE_MAX_USD = 10_000;

export const AI_NO_MODEL = "none";

export interface AiModel {
  id: string;
  model: string;
  input_usd_per_mtok: number;
  output_usd_per_mtok: number;
}

export interface AiProvider {
  id: string;
  kind: string;
  name: string;
  key_last4: string;
  models: AiModel[];
}

export interface AiTask {
  key: string;
  label: string;
  hint: string;
  model_id: string | null;
  backup_model_id: string | null;
  calls: number;
  failures: number;
  cost_micros: number;
}

export interface AiSettings {
  providers: AiProvider[];
  tasks: AiTask[];
  fallback: { model: string; available: boolean } | null;
  usage_days: number;
}

export interface AiProbe {
  ok: boolean;
  message: string;
  latency_ms: number;
}

export interface AiModelInput {
  model: string;
  input_usd_per_mtok: number;
  output_usd_per_mtok: number;
}

export interface AiProviderInput extends AiModelInput {
  kind: string;
  name: string;
  api_key: string;
}

export interface AiTaskAssignment {
  task: string;
  model_id: string;
  backup_model_id: string | null;
}

export function providerKind(kind: string) {
  return AI_PROVIDER_KINDS.find((k) => k.value === kind);
}

export function modelOptions(providers: AiProvider[]): { value: string; label: string }[] {
  return providers.flatMap((p) => p.models.map((m) => ({ value: m.id, label: `${m.model} · ${p.name}` })));
}
