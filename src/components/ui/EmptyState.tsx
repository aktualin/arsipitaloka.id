import type { ReactNode } from "react";
import { cx } from "./cx";

/** Keadaan kosong yang ramah: ikon, judul, penjelasan, dan satu aksi. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "rounded-panel border border-dashed border-line bg-surface px-6 py-14 text-center",
        className,
      )}
    >
      {icon ? (
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-maroon-100 text-maroon">
          {icon}
        </div>
      ) : null}
      <p className="font-heading text-lg font-semibold text-ink">{title}</p>
      {description ? (
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">{description}</p>
      ) : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}
