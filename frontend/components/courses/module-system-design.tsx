import { Boxes } from "lucide-react";
import { getModuleDesign } from "@/lib/server/design";
import { renderModuleMarkdown } from "@/lib/courses/markdown";
import { DesignBoardUnavailable } from "@/components/courses/design-board-unavailable";
import { ModuleNotes } from "@/components/courses/module-notes";
import { ModuleSystemDesignClient } from "@/components/courses/module-system-design-client";

interface ModuleSystemDesignProps {
  moduleId: string;
  title: string;
  contentBody: string | null;
  disableCodeRun?: boolean;
  disableKnowledgeCheck?: boolean;
}

export async function ModuleSystemDesign({ moduleId, title, contentBody, disableCodeRun = false, disableKnowledgeCheck = false }: ModuleSystemDesignProps) {
  const design = await getModuleDesign(moduleId);
  const guidanceSegments = contentBody ? renderModuleMarkdown(contentBody).segments : [];

  if (!design) {
    if (guidanceSegments.length === 0) {
      return (
        <div className="empty-state flex-col gap-2 py-16">
          <Boxes aria-hidden className="h-12 w-12 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">This design question is not available yet.</p>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-6">
        <DesignBoardUnavailable />
        <ModuleNotes disableCodeRun={disableCodeRun} disableKnowledgeCheck={disableKnowledgeCheck} moduleId={moduleId} segments={guidanceSegments} />
      </div>
    );
  }

  return (
    <ModuleSystemDesignClient
      guidanceSegments={guidanceSegments}
      initialAttempts={design.attempts}
      initialChat={design.chat}
      initialSelected={design.selected}
      moduleId={moduleId}
      title={title}
    />
  );
}
