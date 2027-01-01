import Link from "next/link";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import type { DesignQuestionBoards } from "@/lib/design";
import ROUTES from "@/lib/routes";

const formatDay = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export function BoardGroup({ question }: { question: DesignQuestionBoards }) {
  return (
    <li className="card-base flex flex-col gap-3 p-4">
      <div className="min-w-0">
        <h3 className="break-words">{question.question}</h3>
        <p className="text-xs text-muted-foreground">{question.course_title}</p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {question.boards.map((board) => (
          <li key={board.id}>
            <Link
              className="touch-target flex w-full items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm transition-colors duration-fast hover:bg-muted"
              href={`${ROUTES.courseLearnModule(question.course_slug, question.module_id)}?board=${board.id}`}
            >
              <span className="min-w-0">
                <span className="block font-medium">Attempt {board.attempt_number}</span>
                <span className="block text-xs text-muted-foreground">
                  {board.shape_count === 0 ? "Empty" : `${board.shape_count} ${board.shape_count === 1 ? "shape" : "shapes"}`} · {formatDay(board.updated_at)}
                </span>
              </span>
              {board.has_feedback && <Badge variant="outline">Feedback</Badge>}
            </Link>
          </li>
        ))}
      </ul>
    </li>
  );
}
