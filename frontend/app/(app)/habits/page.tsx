import { requireAnyPermission } from "@/lib/server/permissions";
import { ACCESS } from "@/lib/auth/permission-codes";
import { HabitBoard } from "@/components/habits/habit-board";
import { viewerTimeZone } from "@/lib/server/auth";
import { getHabitMonth } from "@/lib/server/habits";

export const metadata = { title: "Habit tracker" };

interface HabitsPageProps {
  searchParams: Promise<{ month?: string }>;
}

export default async function HabitsPage({ searchParams }: HabitsPageProps) {
  await requireAnyPermission([...ACCESS.PRACTICE]);
  const { month: monthParam } = await searchParams;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: await viewerTimeZone() });
  const month = monthParam ?? today.slice(0, 7);
  const view = await getHabitMonth(month);

  return (
    <div className="page-container">
      <HabitBoard initialCompletions={view.completions} initialHabits={view.habits} key={month} month={month} today={today} />
    </div>
  );
}
