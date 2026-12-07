import { cx } from "./cx";

/** Blok placeholder dengan kilau halus. Dekoratif → disembunyikan dari pembaca layar. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx("skeleton rounded-control", className)} />;
}

/** Kerangka satu kartu (gambar + 3 baris teks) untuk grid yang sedang dimuat. */
export function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-white" role="status" aria-label="Memuat">
      <Skeleton className="aspect-[16/10] w-full rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
      </div>
    </div>
  );
}

export function GridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}
