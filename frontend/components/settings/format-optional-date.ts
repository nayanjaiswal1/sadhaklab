import type { Translate } from "@/lib/i18n/translate";

export function formatOptionalDate(iso: string | null | undefined, { t, formatDate }: Pick<Translate, "t" | "formatDate">): string {
  if (!iso) return t("Never");
  return formatDate(iso);
}
