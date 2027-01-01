import { CaptureUpdateAction, convertToExcalidrawElements } from "@excalidraw/excalidraw";
import type { ExcalidrawElementSkeleton } from "@excalidraw/excalidraw/data/transform";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { DesignDiagram } from "@/lib/design";
import { iconForNode } from "@/lib/courses/design-components";
import { layoutDiagram, type Box } from "@/lib/courses/design-diagram";
import { componentShape, FAILURE, INK, KIND_COLORS } from "@/lib/courses/design-shapes";

const PER_STEP = 3;
const STEP_MS = 90;

function skeletons(diagram: DesignDiagram, board: Map<string, Box>): ExcalidrawElementSkeleton[] {
  const { title, nodes, edges, notes } = layoutDiagram(diagram, board);
  const drawn = new Set(nodes.map((n) => n.id));
  return [
    ...(diagram.title ? [{ type: "text" as const, text: diagram.title, fontSize: 28, strokeColor: INK, ...title }] : []),
    ...nodes.flatMap((n) =>
      componentShape({
        ...n,
        text: n.detail ? `${n.label}\n${n.detail}` : n.label,
        icon: iconForNode(n),
        color: n.failure ? FAILURE : KIND_COLORS[n.kind],
      }),
    ),
    ...edges.map((e) => {
      const [[x, y]] = e.points;
      const xs = e.points.map((p) => p[0]);
      const ys = e.points.map((p) => p[1]);
      return {
        type: "arrow" as const,
        x,
        y,
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
        points: e.points.map((p) => [p[0] - x, p[1] - y]) as never,
        strokeColor: e.failure ? FAILURE.stroke : INK,
        strokeStyle: e.failure ? ("dashed" as const) : ("solid" as const),
        strokeWidth: 2,
        ...(drawn.has(e.from) && { start: { id: e.from } }),
        ...(drawn.has(e.to) && { end: { id: e.to } }),
        ...(e.label && { label: { text: e.label, fontSize: 14 } }),
      };
    }),
    ...notes.map((n) => ({ type: "text" as const, text: n.text, x: n.x, y: n.y, fontSize: 16, strokeColor: INK })),
  ];
}

export async function drawDiagram(api: ExcalidrawImperativeAPI, diagram: DesignDiagram): Promise<void> {
  const board = new Map(api.getSceneElements().map((e) => [e.id, { x: e.x, y: e.y, w: e.width, h: e.height }]));
  const elements = convertToExcalidrawElements(skeletons(diagram, board));
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const joined = new Set(diagram.edges.flatMap((e) => [e.from, e.to]));
  api.scrollToContent([...api.getSceneElements().filter((e) => joined.has(e.id)), ...elements], { fitToContent: true, animate: !still });
  const step = still ? elements.length : PER_STEP;
  for (let i = 0; i < elements.length; i += step) {
    api.updateScene({ elements: [...api.getSceneElementsIncludingDeleted(), ...elements.slice(i, i + step)] });
    if (i + step < elements.length) await new Promise((resolve) => setTimeout(resolve, STEP_MS));
  }
  const drawn = new Set(elements.map((e) => e.id));
  const scene = api.getSceneElementsIncludingDeleted();
  api.updateScene({ elements: scene.filter((e) => !drawn.has(e.id)) });
  api.updateScene({ elements: scene, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}
