import { Skeleton } from "@nayanjaiswal1/kit/ui/skeleton";

export default function BoardsLoading() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-6 w-32" />
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton className="h-32 w-full rounded-lg" key={i} />
      ))}
    </div>
  );
}
