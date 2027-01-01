import type { ExcalidrawElementSkeleton } from "@excalidraw/excalidraw/data/transform";
import type { DesignNodeKind } from "@/lib/design";
import type { Box } from "@/lib/courses/design-diagram";
import { DESIGN_ICONS, DESIGN_ICON_SIZE, type DesignIcon, type DesignIconName } from "@/lib/courses/design-icons";

export const INK = "#1e1e1e";
export const FAILURE = { stroke: "#e03131", fill: "#ffc9c9" };
export const KIND_COLORS: Record<DesignNodeKind, { stroke: string; fill: string }> = {
  client: { stroke: "#1971c2", fill: "#a5d8ff" },
  service: { stroke: "#2f9e44", fill: "#b2f2bb" },
  gateway: { stroke: "#e8590c", fill: "#ffd8a8" },
  database: { stroke: "#9c36b5", fill: "#eebefa" },
  cache: { stroke: "#f08c00", fill: "#ffec99" },
  queue: { stroke: "#0c8599", fill: "#99e9f2" },
  external: { stroke: "#495057", fill: "#e9ecef" },
};

const ICON = 36;
const ICON_TOP = 12;

interface ComponentShape extends Box {
  id: string;
  text: string;
  icon: DesignIconName;
  color: { stroke: string; fill: string };
}

function polyline(flat: number[], left: number, top: number, look: { strokeColor: string; backgroundColor: string; strokeWidth: number }, groupIds: string[]): ExcalidrawElementSkeleton {
  const scale = ICON / DESIGN_ICON_SIZE;
  const points: [number, number][] = [];
  for (let i = 0; i < flat.length; i += 2) points.push([(flat[i] - flat[0]) * scale, (flat[i + 1] - flat[1]) * scale]);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return {
    type: "line",
    x: left + flat[0] * scale,
    y: top + flat[1] * scale,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
    points: points as never,
    fillStyle: "solid",
    roughness: 0,
    groupIds,
    customData: { icon: true },
    ...look,
  };
}

export function componentShape({ id, x, y, w, h, text, icon, color }: ComponentShape): ExcalidrawElementSkeleton[] {
  const groupIds = [`${id}-group`];
  const shape: DesignIcon = DESIGN_ICONS[icon];
  const left = x + (w - ICON) / 2;
  const top = y + ICON_TOP;
  return [
    {
      type: "rectangle",
      id,
      x,
      y,
      width: w,
      height: h,
      strokeColor: color.stroke,
      backgroundColor: color.fill,
      fillStyle: "solid",
      strokeWidth: 2,
      roughness: 0,
      roundness: { type: 3 },
      groupIds,
      label: { text, fontSize: 16, strokeColor: INK, verticalAlign: "bottom", groupIds },
    },
    ...("fill" in shape
      ? [polyline(shape.fill, left, top, { strokeColor: "transparent", backgroundColor: shape.color, strokeWidth: 1 }, groupIds)]
      : shape.strokes.map((s) => polyline(s, left, top, { strokeColor: color.stroke, backgroundColor: "transparent", strokeWidth: 2 }, groupIds))),
  ];
}
