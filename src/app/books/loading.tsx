import { GridSkeleton, Skeleton } from "@/components/ui/Skeleton";

/** Kerangka katalog selagi data dimuat (header sudah dari layout `/books`). */
export default function BooksLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-12 w-full max-w-xl rounded-full" />
      <GridSkeleton count={6} />
    </div>
  );
}
