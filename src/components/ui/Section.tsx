import type { ReactNode } from "react";
import { cx } from "./cx";

/** Pembungkus lebar konten: satu lebar maksimum, satu gutter (16px di HP). */
export function Container({
  children,
  className,
  size = "xl",
}: {
  children: ReactNode;
  className?: string;
  size?: "md" | "lg" | "xl";
}) {
  const max = { md: "max-w-3xl", lg: "max-w-5xl", xl: "max-w-7xl" }[size];
  return <div className={cx("mx-auto w-full px-4 sm:px-6 lg:px-8", max, className)}>{children}</div>;
}

/** Kepala section: eyebrow kecil + judul + deskripsi + slot aksi di kanan. */
export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("mb-8 flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-wider text-maroon">{eyebrow}</p>
        ) : null}
        <h2 className="font-heading mt-1 text-2xl font-bold text-ink sm:text-3xl">{title}</h2>
        {description ? <p className="mt-2 max-w-2xl text-sm text-ink-soft sm:text-base">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
