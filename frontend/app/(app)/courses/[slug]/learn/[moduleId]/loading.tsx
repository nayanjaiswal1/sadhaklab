import { Skeleton } from "@nayanjaiswal1/kit/ui/skeleton";

export default function LessonLoading() {
  return (
    <output aria-label="Loading lesson" className="mx-auto flex max-w-7xl flex-col gap-8 py-6 lg:py-8 xl:flex-row xl:items-start xl:gap-0">
      <div className="mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col gap-4">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-6 w-1/4" />
        <Skeleton className="h-4" />
        <Skeleton className="h-4" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-40" />
        <Skeleton className="h-4" />
        <Skeleton className="h-4 w-4/6" />
      </div>
      <div className="hidden w-80 shrink-0 flex-col gap-6 px-6 xl:flex">
        <Skeleton className="h-12" />
        <Skeleton className="h-11" />
        <Skeleton className="h-40" />
      </div>
    </output>
  );
}
