import { expect, test } from "vite-plus/test";
import type { DesignDiagram } from "@/lib/design";
import { layoutDiagram, type Box } from "./design-diagram.ts";

const node = (id: string) => ({ id, label: id, detail: "does something useful here", kind: "service" as const, failure: false });
const edge = (from: string, to: string) => ({ from, to, label: "", failure: false });
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const retryLoop: DesignDiagram = {
  title: "Notifications",
  nodes: ["app", "api", "queue", "worker", "email", "sms", "retry"].map(node),
  edges: [edge("app", "api"), edge("api", "queue"), edge("queue", "worker"), edge("worker", "email"), edge("worker", "sms"), edge("email", "retry"), edge("retry", "queue"), edge("app", "worker"), edge("api", "sms"), edge("sms", "api")],
  notes: ["why ".repeat(30).trim()],
};

test("boxes follow the flow left to right and never overlap, even with a loop", () => {
  const { nodes, edges, title, notes } = layoutDiagram(retryLoop, new Map());
  const at = Object.fromEntries(nodes.map((n) => [n.id, n]));
  expect(at.app.x < at.api.x && at.api.x < at.queue.x && at.queue.x < at.worker.x && at.worker.x < at.email.x).toBe(true);
  expect(at.email.x).toBe(at.sms.x);
  for (const a of nodes) for (const b of nodes) if (a !== b) expect(overlaps(a, b)).toBe(false);
  expect(edges).toHaveLength(retryLoop.edges.length);

  const lane = (from: string, to: string) => edges.find((e) => e.from === from && e.to === to)?.points[1][1] ?? NaN;
  expect(lane("retry", "queue")).toBeLessThan(Math.min(...nodes.map((n) => n.y)));
  expect(lane("retry", "queue")).toBeGreaterThan(title.y);
  expect(notes[0].y).toBeGreaterThan(Math.max(...edges.flatMap((e) => e.points.map((p) => p[1]))));
  expect(notes[0].text).toContain("\n");

  for (const { from, to, points } of edges.filter((e) => e.points.length > 2)) {
    for (const [i, [x, y]] of points.slice(1).entries()) {
      const [px, py] = points[i];
      const leg = { x: Math.min(x, px), y: Math.min(y, py), w: Math.abs(x - px), h: Math.abs(y - py) };
      for (const n of nodes) if (n.id !== from && n.id !== to) expect(overlaps(leg, n), `${from}->${to} crosses ${n.id}`).toBe(false);
    }
  }
});

test("a drawing goes under what is on the board and can connect to it", () => {
  const board = new Map([["el-app", { x: 0, y: 100, w: 160, h: 70 }], ["el-queue", { x: 300, y: 100, w: 160, h: 70 }]]);
  const { nodes, edges } = layoutDiagram({ title: "", nodes: [node("dlq")], edges: [edge("el-queue", "dlq"), edge("gone", "dlq")], notes: [] }, board);
  expect(nodes[0].y).toBeGreaterThan(170);
  expect(nodes[0].x).toBe(300);
  expect(edges).toHaveLength(1);
  expect(edges[0].points[0]).toEqual([380, 170]);
});
