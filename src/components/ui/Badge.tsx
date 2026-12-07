import type { ReactNode } from "react";
import { cx } from "./cx";

type Tone = "neutral" | "maroon" | "success" | "warning" | "danger" | "info" | "dark";

const TONES: Record<Tone, string> = {
  neutral: "bg-maroon-50 text-ink-soft",
  maroon: "bg-maroon-100 text-maroon",
  success: "bg-green-100 text-green-800",
  warning: "bg-amber-100 text-amber-900",
  danger: "bg-red-100 text-red-800",
  info: "bg-blue-100 text-blue-800",
  // Di atas gambar/sampul: kaca gelap yang tetap terbaca.
  dark: "bg-maroon-dark/75 text-white backdrop-blur-sm",
};

/** Lencana kecil seragam: satu bentuk, satu skala teks. */
export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium leading-5",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
