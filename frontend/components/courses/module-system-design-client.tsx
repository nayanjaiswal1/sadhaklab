"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { createPortal } from "react-dom";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { Maximize2, Minimize2 } from "lucide-react";
import { BrandLoader } from "@/components/shared/brand-loader";
import { toast } from "sonner";
import type { Segment } from "@/lib/courses/markdown";
import type { DesignAttempt, DesignAttemptSummary, DesignChatMessage } from "@/lib/design";
import { drawDesignAction, getDesignAttemptAction, getDesignFeedbackAction, saveDesignSceneAction, startDesignAction } from "@/lib/design-actions";
import type { DesignComponent } from "@/lib/courses/design-components";
import { DesignSceneSaver } from "@/lib/courses/design-saver";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@nayanjaiswal1/kit/ui/resizable";
import { DesignAttemptSelector } from "@/components/courses/design-attempt-selector";
import { DesignCanvas } from "@/components/courses/design-canvas";
import { DesignChatPanel } from "@/components/courses/design-chat-panel";
import { DesignComponentSearch } from "@/components/courses/design-component-search";
import { DesignDrawButton } from "@/components/courses/design-draw-button";
import { DesignFeedbackPanel } from "@/components/courses/design-feedback-panel";
import { DesignGuidancePanel } from "@/components/courses/design-guidance-panel";
import { DESIGN_SIDE_TABS, DesignSideTabs } from "@/components/courses/design-side-tabs";

interface ModuleSystemDesignClientProps {
  moduleId: string;
  title: string;
  guidanceSegments: Segment[];
  initialAttempts: DesignAttemptSummary[];
  initialSelected: DesignAttempt | null;
  initialChat: DesignChatMessage[];
}

export function ModuleSystemDesignClient({
  moduleId,
  title,
  guidanceSegments,
  initialAttempts,
  initialSelected,
  initialChat,
}: ModuleSystemDesignClientProps) {
  const [tab, setTab] = useQueryState("panel", parseAsStringLiteral(DESIGN_SIDE_TABS.map((t) => t.value)).withDefault("guidance"));
  const [board, setBoard] = useQueryState("board");
  const [attempts, setAttempts] = useState(initialAttempts);
  const [selected, setSelected] = useState(initialSelected);
  const [isSwitching, startSwitching] = useTransition();
  const [isDrawing, startDrawing] = useTransition();
  const [isReviewing, startReviewing] = useTransition();
  const [isOpen, setIsOpen] = useState(false);
  const canvasApi = useRef<ExcalidrawImperativeAPI | null>(null);
  const openedFromLink = useRef(false);
  const [saver] = useState(
    () =>
      new DesignSceneSaver(
        (attemptId, scene) => saveDesignSceneAction(moduleId, attemptId, scene),
        (message) => toast.error(`Your board isn't saved: ${message}`),
      ),
  );

  useEffect(() => {
    const stop = saver.flushWhenHidden();
    return () => {
      stop();
      void saver.flush();
    };
  }, [saver]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const loadAttempt = (attemptId: string) => {
    startSwitching(async () => {
      if (!(await saver.flush())) return;
      const result = await getDesignAttemptAction(moduleId, attemptId);
      if (result.error || !result.data) {
        toast.error(result.error ?? "Failed to load that attempt.");
        return;
      }
      setSelected(result.data);
      setIsOpen(true);
    });
  };

  const selectAttempt = (attemptId: string) => {
    if (attemptId !== selected?.id) loadAttempt(attemptId);
  };

  useEffect(() => {
    if (!board || openedFromLink.current) return;
    openedFromLink.current = true;
    loadAttempt(board);
  });

  const drawOnBoard = (prompt: string) => {
    if (!selected) return;
    startDrawing(async () => {
      if (!(await saver.flush())) return;
      const result = await drawDesignAction(moduleId, selected.id, prompt);
      if (result.error || !result.data) {
        toast.error(result.error ?? "The AI couldn't draw that. Try again.");
        return;
      }
      const { drawDiagram } = await import("@/lib/courses/design-draw");
      if (canvasApi.current) await drawDiagram(canvasApi.current, result.data);
    });
  };

  const addComponent = async (component: DesignComponent) => {
    const { placeComponent } = await import("@/lib/design-library");
    if (canvasApi.current) placeComponent(canvasApi.current, component);
  };

  const requestFeedback = () => {
    if (!selected) return;
    startReviewing(async () => {
      if (!(await saver.flush())) return;
      const result = await getDesignFeedbackAction(moduleId, selected.id);
      const review = result.data;
      if (result.error || !review) {
        toast.error(result.error ?? "Failed to generate feedback.");
        return;
      }
      setSelected((now) => (now?.id === selected.id ? { ...now, ...review } : now));
    });
  };

  const startFirstAttempt = () => {
    startSwitching(async () => {
      const result = await startDesignAction(moduleId);
      if (result.error || !result.data) {
        toast.error(result.error ?? "Failed to open the whiteboard.");
        return;
      }
      setAttempts(result.data.attempts);
      setSelected(result.data.selected);
      setIsOpen(true);
    });
  };

  const openBoard = () => {
    if (selected) loadAttempt(selected.id);
    else startFirstAttempt();
  };

  const closeBoard = async () => {
    if (!(await saver.flush())) return;
    setIsOpen(false);
    void setBoard(null);
  };

  const handleCreated = (summary: DesignAttemptSummary) => {
    setAttempts((prev) => [...prev, summary]);
    selectAttempt(summary.id);
  };

  if (!isOpen || !selected) {
    return (
      <div className="card-base flex flex-col gap-4">
        <div className="flex justify-end">
          <Button className="shrink-0" disabled={isSwitching} size="sm" onClick={openBoard}>
            <Maximize2 aria-hidden className="h-3.5 w-3.5" />Open whiteboard
          </Button>
        </div>
        <DesignGuidancePanel segments={guidanceSegments} />
      </div>
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-modal safe-inset bg-background p-4">
      <ResizablePanelGroup orientation="horizontal">
        <ResizablePanel
          className="flex flex-col gap-3 overflow-hidden rounded-lg border border-border bg-card p-4"
          defaultSize="26%"
          id="design-guidance"
          maxSize="45%"
          minSize="20%"
        >
          <h2 className="section-title">{title}</h2>
          <DesignSideTabs tab={tab} onSelect={(next) => void setTab(next)} />
          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
            {tab === "guidance" && <DesignGuidancePanel segments={guidanceSegments} />}
            {tab === "chat" && <DesignChatPanel initialMessages={initialChat} moduleId={moduleId} />}
            {tab === "feedback" && (
              <DesignFeedbackPanel disabled={isDrawing || isSwitching} feedback={selected.feedback} isPending={isReviewing} onRequest={requestFeedback} />
            )}
          </div>
        </ResizablePanel>

        <ResizableHandle withHandle className="mx-2" orientation="horizontal" />

        <ResizablePanel defaultSize="74%" id="design-canvas" minSize="40%">
          <section className="flex h-full min-h-0 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
              <DesignAttemptSelector
                attempts={attempts}
                disabled={isDrawing || isSwitching}
                moduleId={moduleId}
                selectedAttemptId={selected.id}
                onCreated={handleCreated}
                onSelect={selectAttempt}
              />
              <div className="flex items-center gap-2">
                <DesignComponentSearch disabled={isDrawing || isSwitching} onPick={(c) => void addComponent(c)} />
                <DesignDrawButton isDrawing={isDrawing} onDraw={drawOnBoard} />
                <Button
                  aria-label="Close whiteboard"
                  className="touch-target text-muted-foreground"
                  disabled={isDrawing}
                  size="icon"
                  variant="ghost"
                  onClick={() => void closeBoard()}
                >
                  <Minimize2 aria-hidden className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-border">
              {isSwitching && (
                <div className="absolute inset-0 z-overlay flex items-center justify-center bg-background/70">
                  <BrandLoader size="md" className="py-0" />
                </div>
              )}
              <DesignCanvas
                initialScene={selected.scene}
                key={selected.id}
                onReady={(api) => { canvasApi.current = api; }}
                onSceneChange={(scene) => saver.queue(selected.id, scene)}
              />
            </div>
          </section>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>,
    document.body,
  );
}
