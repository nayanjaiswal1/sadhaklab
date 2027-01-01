import Link from "next/link";
import { Shapes } from "lucide-react";
import { BoardGroup } from "@/components/learning/board-group";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { FEATURES } from "@/lib/features";
import ROUTES from "@/lib/routes";
import { getMyBoards } from "@/lib/server/design";
import { requireAccess } from "@/lib/server/features";
import { requireAnyPermission } from "@/lib/server/permissions";
import { EmptyState } from "@nayanjaiswal1/kit/ui/empty-state";

export const metadata = { title: "My boards" };

export default async function MyBoardsPage({ searchParams }: { searchParams: Promise<{ cursor?: string }> }) {
  await requireAccess(FEATURES.SYSTEM_DESIGN);
  await requireAnyPermission([PERMISSIONS.CONTENT.SYSTEM_DESIGN]);
  const { cursor } = await searchParams;
  const { items, next_cursor } = await getMyBoards(cursor);

  return (
    <div className="flex flex-col gap-4">
      <h2>My boards</h2>
      {items.length === 0 ? (
        <EmptyState icon={<Shapes />} title={cursor ? "No more boards" : "No boards yet"}>
          Open a system design question in a course and draw on its whiteboard. Every board you draw is listed here.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((question) => <BoardGroup key={question.module_id} question={question} />)}
        </ul>
      )}
      <nav aria-label="Pages" className="flex items-center justify-between text-sm">
        {cursor ? <Link className="text-primary hover:underline" href={ROUTES.LEARNING_BOARDS}>Newest</Link> : <span />}
        {next_cursor && <Link className="text-primary hover:underline" href={`${ROUTES.LEARNING_BOARDS}?cursor=${encodeURIComponent(next_cursor)}`}>Older</Link>}
      </nav>
    </div>
  );
}
