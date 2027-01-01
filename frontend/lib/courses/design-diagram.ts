import type { DesignDiagram, DesignDiagramEdge, DesignDiagramNode } from "@/lib/design";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

type Point = [number, number];
type PlacedNode = DesignDiagramNode & Box;
type PlacedEdge = DesignDiagramEdge & { points: Point[] };

export interface DiagramLayout {
  title: { x: number; y: number };
  nodes: PlacedNode[];
  edges: PlacedEdge[];
  notes: { text: string; x: number; y: number }[];
}

const NODE_W = 200;
const ICON_H = 48;
const COL_GAP = 180;
const ROW_GAP = 60;
const LANE = 44;
const LINE_CHARS = 18;
const LINE_H = 20;
const NOTE_W = 320;
const NOTE_CHARS = 36;
const GUTTER = 30;
const TITLE_H = 60;
const BOARD_GAP = 120;

const lines = (text: string) => (text ? Math.ceil(text.length / LINE_CHARS) : 0);
const nodeHeight = (n: DesignDiagramNode) => Math.max(80, (lines(n.label) + lines(n.detail)) * LINE_H + ICON_H + 24);

function wrap(text: string, width: number): string {
  const rows = [""];
  for (const word of text.split(" ")) {
    const row = rows[rows.length - 1];
    if (row && row.length + word.length >= width) rows.push(word);
    else rows[rows.length - 1] = row ? `${row} ${word}` : word;
  }
  return rows.join("\n");
}

function columns(nodes: DesignDiagramNode[], edges: DesignDiagramEdge[]): Map<string, number> {
  const ids = new Set(nodes.map((n) => n.id));
  const next = new Map<string, string[]>(nodes.map((n) => [n.id, []]));
  for (const e of edges) if (ids.has(e.from) && ids.has(e.to)) next.get(e.from)?.push(e.to);

  const state = new Map<string, "open" | "done">();
  const order: string[] = [];
  const forward = new Map<string, string[]>();
  const visit = (id: string) => {
    state.set(id, "open");
    const kept: string[] = [];
    for (const to of next.get(id) ?? []) {
      if (state.get(to) === "open") continue;
      kept.push(to);
      if (!state.has(to)) visit(to);
    }
    forward.set(id, kept);
    state.set(id, "done");
    order.unshift(id);
  };
  for (const n of nodes) if (!state.has(n.id)) visit(n.id);

  const column = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  for (const id of order) for (const to of forward.get(id) ?? []) column.set(to, Math.max(column.get(to) ?? 0, (column.get(id) ?? 0) + 1));
  return column;
}

function straight(a: Box, b: Box): Point[] {
  const ax = a.x + a.w / 2;
  const ay = a.y + a.h / 2;
  const bx = b.x + b.w / 2;
  const by = b.y + b.h / 2;
  if (a.x + a.w < b.x) return [[a.x + a.w, ay], [b.x, by]];
  if (b.x + b.w < a.x) return [[a.x, ay], [b.x + b.w, by]];
  return ay < by ? [[ax, a.y + a.h], [bx, b.y]] : [[ax, a.y], [bx, b.y + b.h]];
}

export function layoutDiagram(diagram: DesignDiagram, board: Map<string, Box>): DiagramLayout {
  const column = columns(diagram.nodes, diagram.edges);
  const byColumn = new Map<number, DesignDiagramNode[]>();
  for (const n of diagram.nodes) byColumn.set(column.get(n.id) ?? 0, [...(byColumn.get(column.get(n.id) ?? 0) ?? []), n]);
  const heightOf = (col: DesignDiagramNode[]) => col.reduce((sum, n) => sum + nodeHeight(n) + ROW_GAP, -ROW_GAP);
  const tallest = Math.max(0, ...[...byColumn.values()].map(heightOf));

  const existing = [...board.values()];
  const joined = diagram.edges.flatMap((e) => [board.get(e.from) ?? [], board.get(e.to) ?? []].flat());
  const under = joined.length > 0 ? joined : existing;
  const left = under.length > 0 ? Math.min(...under.map((b) => b.x)) : 0;
  const start = existing.length > 0 ? Math.max(...existing.map((b) => b.y + b.h)) + BOARD_GAP : 0;

  const rowOf = new Map([...byColumn.values()].flatMap((col) => col.map((n, row): [string, number] => [n.id, row])));
  const route = (e: DesignDiagramEdge): "straight" | "above" | "below" => {
    if (!column.has(e.from) || !column.has(e.to)) return "straight";
    const span = (column.get(e.to) ?? 0) - (column.get(e.from) ?? 0);
    if (span === 1 || (span === 0 && Math.abs((rowOf.get(e.from) ?? 0) - (rowOf.get(e.to) ?? 0)) === 1)) return "straight";
    return span < 0 || rowOf.get(e.to) === 0 ? "above" : "below";
  };
  const top = start + (diagram.title ? TITLE_H : 0) + diagram.edges.filter((e) => route(e) === "above").length * LANE;

  const placed = new Map<string, PlacedNode>();
  for (const [col, nodes] of byColumn) {
    let y = top + (tallest - heightOf(nodes)) / 2;
    nodes.forEach((n) => {
      const h = nodeHeight(n);
      placed.set(n.id, { ...n, x: left + col * (NODE_W + COL_GAP), y, w: NODE_W, h });
      y += h + ROW_GAP;
    });
  }

  let above = 0;
  let below = 0;
  const bottom = top + tallest;
  const edges = diagram.edges.flatMap((e): PlacedEdge[] => {
    const a = placed.get(e.from);
    const b = placed.get(e.to);
    const from = a ?? board.get(e.from);
    const to = b ?? board.get(e.to);
    if (!from || !to) return [];
    if (!a || !b) return [{ ...e, points: straight(from, to) }];
    const way = route(e);
    if (way === "straight") return [{ ...e, points: straight(a, b) }];
    const up = way === "above";
    const lane = up ? top - LANE * ++above : bottom + LANE * ++below;
    const atEdge = (n: PlacedNode) => {
      const row = rowOf.get(n.id) ?? 0;
      return row === (up ? 0 : (byColumn.get(column.get(n.id) ?? 0)?.length ?? 1) - 1);
    };
    const ax = a.x + a.w * 0.65;
    const bx = b.x + b.w * 0.35;
    const leave: Point[] = atEdge(a)
      ? [[ax, up ? a.y : a.y + a.h], [ax, lane]]
      : [[a.x + a.w, a.y + a.h / 2], [a.x + a.w + GUTTER, a.y + a.h / 2], [a.x + a.w + GUTTER, lane]];
    const arrive: Point[] = atEdge(b)
      ? [[bx, lane], [bx, up ? b.y : b.y + b.h]]
      : [[b.x - GUTTER, lane], [b.x - GUTTER, b.y + b.h / 2], [b.x, b.y + b.h / 2]];
    return [{ ...e, points: [...leave, ...arrive] }];
  });

  const noteY = bottom + below * LANE + ROW_GAP;
  return {
    title: { x: left, y: start },
    nodes: diagram.nodes.flatMap((n) => placed.get(n.id) ?? []),
    edges,
    notes: diagram.notes.map((text, i) => ({ text: wrap(text, NOTE_CHARS), x: left + i * (NOTE_W + 40), y: noteY })),
  };
}
