import Link from "next/link";
import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { cx } from "./cx";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const BASE =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium " +
  "transition-[background-color,color,border-color,box-shadow,transform] duration-150 " +
  "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 select-none";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-maroon-dark text-white shadow-card hover:bg-maroon hover:shadow-card-hover",
  secondary:
    "border border-line bg-white text-ink hover:border-maroon/40 hover:bg-maroon-50 hover:text-maroon",
  ghost: "text-ink-soft hover:bg-maroon-50 hover:text-maroon",
  danger: "bg-red-700 text-white hover:bg-red-800",
};

// Tinggi tetap (aturan kartu: `h-9`) dan target tap ≥ 44px untuk `lg`.
const SIZES: Record<Size, string> = {
  sm: "h-9 px-4 text-xs",
  md: "h-10 px-5 text-sm",
  lg: "h-12 px-7 text-base",
};

export function buttonClass(
  variant: Variant = "primary",
  size: Size = "md",
  className?: string,
) {
  return cx(BASE, VARIANTS[variant], SIZES[size], className);
}

type CommonProps = { variant?: Variant; size?: Size; className?: string; children: ReactNode };

/**
 * Tombol. `loading` menampilkan spinner dan menonaktifkan klik.
 *
 * Isi (teks + ikon) langsung menjadi anak flex — JANGAN dibungkus `<span>`:
 * preflight Tailwind membuat `svg` bersifat `display:block`, sehingga ikon di
 * dalam span inline akan pindah ke baris baru.
 */
export function Button({
  variant,
  size,
  className,
  loading,
  children,
  disabled,
  ...rest
}: CommonProps & { loading?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
    >
      {loading ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

/** Tautan bergaya tombol (memakai `next/link`). */
export function ButtonLink({
  variant,
  size,
  className,
  children,
  ...rest
}: CommonProps & ComponentProps<typeof Link>) {
  return (
    <Link {...rest} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}
