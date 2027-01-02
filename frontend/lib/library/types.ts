export type LibraryKind = "lab" | "quiz" | "notes";

export type LibraryKindFilter = LibraryKind | "debug" | "all";

export const LIBRARY_KIND_FILTERS: { label: string; value: LibraryKindFilter }[] = [
  { label: "All", value: "all" },
  { label: "Labs", value: "lab" },
  { label: "Debug labs", value: "debug" },
  { label: "Quizzes", value: "quiz" },
  { label: "Notes", value: "notes" },
];

export interface LibraryItem {
  kind: LibraryKind;
  id: string;
  title: string;
  description?: string;
  mode: "reference" | "copy";
  platform: boolean;
  created_at: string;
}

export interface LibraryItemPage {
  items: LibraryItem[];
  next_cursor?: string;
}

export interface LibraryListFilter {
  types?: Exclude<LibraryKindFilter, "all">[];
  q?: string;
  cursor?: string;
}

export interface AttachLibraryItemInput {
  kind: LibraryKind;
  item_id: string;
  position?: number;
  title?: string;
  is_required?: boolean;
}
