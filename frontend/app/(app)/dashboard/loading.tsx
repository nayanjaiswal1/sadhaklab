import { Skeleton } from "@nayanjaiswal1/kit/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="page-container flex flex-col gap-4">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-9 w-72 max-w-full" />
      <Skeleton className="h-24" />
      <Skeleton className="h-48" />
    </div>
  );
}
