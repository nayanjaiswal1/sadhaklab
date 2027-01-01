import { CaptureUpdateAction, convertToExcalidrawElements } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI, LibraryItem } from "@excalidraw/excalidraw/types";
import { DESIGN_COMPONENTS, type DesignComponent } from "@/lib/courses/design-components";
import { componentShape, KIND_COLORS } from "@/lib/courses/design-shapes";

const PRODUCT_FILL = "#ffffff";
const HEIGHT = 84;
const GAP = 40;

const widthFor = (name: string) => Math.max(116, name.length * 9 + 20);

function componentElements({ name, icon, kind, product }: DesignComponent, id: string, x: number, y: number) {
  const color = KIND_COLORS[kind];
  return convertToExcalidrawElements(
    componentShape({ id, x, y, w: widthFor(name), h: HEIGHT, text: name, icon, color: product ? { ...color, fill: PRODUCT_FILL } : color }),
  );
}

export const SYSTEM_DESIGN_LIBRARY: LibraryItem[] = DESIGN_COMPONENTS.map((component, i) => {
  const id = `system-design-${component.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return { id, status: "published", name: component.name, created: Date.now() - i, elements: componentElements(component, id, 0, 0) };
});

export function placeComponent(api: ExcalidrawImperativeAPI, component: DesignComponent): void {
  const w = widthFor(component.name);
  const { scrollX, scrollY, width, height, zoom } = api.getAppState();
  let x = width / 2 / zoom.value - scrollX - w / 2;
  const y = height / 2 / zoom.value - scrollY - HEIGHT / 2;
  const taken = api.getSceneElements();
  while (taken.some((e) => e.x < x + w && e.x + e.width > x && e.y < y + HEIGHT && e.y + e.height > y)) x += w + GAP;
  const added = componentElements(component, crypto.randomUUID(), x, y);
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), ...added],
    appState: { selectedElementIds: Object.fromEntries(added.map((e) => [e.id, true as const])) },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}
