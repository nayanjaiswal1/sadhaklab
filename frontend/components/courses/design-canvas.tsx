"use client";

import "@excalidraw/excalidraw/index.css";
import dynamic from "next/dynamic";
import { useRef } from "react";
import { useTheme } from "next-themes";
import { Skeleton } from "@nayanjaiswal1/kit/ui/skeleton";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { DesignScene } from "@/lib/design";

const Excalidraw = dynamic(
  async () => {
    const [{ Excalidraw: Comp }, { SYSTEM_DESIGN_LIBRARY }] = await Promise.all([
      import("@excalidraw/excalidraw"),
      import("@/lib/design-library"),
    ]);
    return function BoundExcalidraw(props: React.ComponentProps<typeof Comp>) {
      const { initialData } = props;
      if (initialData === undefined || initialData === null || typeof initialData === "function") {
        return <Comp {...props} initialData={{ libraryItems: SYSTEM_DESIGN_LIBRARY }} />;
      }
      if (initialData instanceof Promise) {
        return <Comp {...props} initialData={initialData.then((data) => ({ ...data, libraryItems: SYSTEM_DESIGN_LIBRARY }))} />;
      }
      return <Comp {...props} initialData={{ ...initialData, libraryItems: SYSTEM_DESIGN_LIBRARY }} />;
    };
  },
  { ssr: false, loading: () => <Skeleton className="h-full w-full" /> },
);

interface DesignCanvasProps {
  initialScene: DesignScene;
  onSceneChange: (scene: DesignScene) => void;
  onReady: (api: ExcalidrawImperativeAPI) => void;
}

const drawingKey = (elements: DesignScene["elements"]) => elements.map((e) => `${e.id}:${e.version}`).join();

export function DesignCanvas({ initialScene, onSceneChange, onReady }: DesignCanvasProps) {
  const { resolvedTheme } = useTheme();
  const lastKey = useRef<string | null>(null);

  const handleChange: React.ComponentProps<typeof Excalidraw>["onChange"] = (elements, appState, files) => {
    const key = drawingKey(elements);
    lastKey.current ??= drawingKey(initialScene.elements);
    if (key === lastKey.current) return;
    lastKey.current = key;
    onSceneChange({
      elements,
      appState: { viewBackgroundColor: appState.viewBackgroundColor, zoom: appState.zoom, scrollX: appState.scrollX, scrollY: appState.scrollY },
      files,
    });
  };

  return (
    <div className="h-full w-full [&_.excalidraw]:h-full">
      <Excalidraw
        excalidrawAPI={onReady}
        initialData={{ elements: initialScene.elements, appState: initialScene.appState, files: initialScene.files, scrollToContent: true }}
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        onChange={handleChange}
      />
    </div>
  );
}
