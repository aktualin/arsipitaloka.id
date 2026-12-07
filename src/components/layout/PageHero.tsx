import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";

/**
 * Kepala halaman untuk semua halaman dalam (bukan beranda).
 *
 * HTML sungguhan — menggantikan hero hasil render PDF yang menanam navbar di
 * dalam gambar (sumber "navbar ganda"). Navigasi hanya satu: `SiteHeader`.
 *
 * - `tone="dark"`  → latar maroon-dark dengan sorotan lembut (seperti hero
 *   beranda). Untuk halaman "editorial": About, News & Views, kanal.
 * - `tone="light"` → latar terang bernuansa maroon tipis. Untuk halaman
 *   fungsional (katalog, petisi, kontak) supaya konten tetap fokus.
 *
 * `as="h1"` secara bawaan; kalau halaman sudah punya `<h1>` lain, kirim
 * `as="h2"`.
 */
export default function PageHero({
  eyebrow,
  title,
  description,
  actions,
  aside,
  tone = "dark",
  as: Heading = "h1",
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  /** Tombol/tautan di bawah deskripsi. */
  actions?: ReactNode;
  /** Slot kanan (daftar poin, statistik, dll.) — turun ke bawah di HP. */
  aside?: ReactNode;
  tone?: "dark" | "light";
  as?: "h1" | "h2";
  className?: string;
}) {
  const dark = tone === "dark";

  return (
    <section
      className={cx(
        "relative isolate overflow-hidden",
        dark ? "bg-maroon-dark text-white" : "border-b border-line bg-surface text-ink",
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background: dark
            ? "radial-gradient(55% 90% at 90% 0%, color-mix(in srgb, var(--color-maroon) 70%, transparent) 0%, transparent 62%), radial-gradient(40% 60% at 0% 100%, color-mix(in srgb, var(--color-maroon) 50%, transparent) 0%, transparent 70%)"
            : "radial-gradient(50% 120% at 100% 0%, color-mix(in srgb, var(--color-maroon) 9%, transparent) 0%, transparent 65%)",
        }}
      />

      <div
        className={cx(
          "mx-auto grid w-full max-w-7xl gap-8 px-4 sm:px-6 lg:px-8",
          dark ? "py-14 sm:py-16 lg:py-20" : "py-10 sm:py-12",
          aside ? "lg:grid-cols-12 lg:items-end" : null,
        )}
      >
        <div className={aside ? "lg:col-span-8" : "max-w-3xl"}>
          {eyebrow ? (
            <p
              className={cx(
                "text-xs font-semibold uppercase tracking-wider",
                dark ? "text-white/70" : "text-maroon",
              )}
            >
              {eyebrow}
            </p>
          ) : null}
          <Heading
            className={cx(
              "font-heading mt-2 text-balance font-extrabold leading-[1.08] tracking-tight",
              dark ? "text-4xl sm:text-5xl lg:text-6xl" : "text-3xl sm:text-4xl",
            )}
          >
            {title}
          </Heading>
          {description ? (
            <p
              className={cx(
                "mt-4 max-w-2xl text-base leading-relaxed sm:text-lg",
                dark ? "text-white/80" : "text-ink-soft",
              )}
            >
              {description}
            </p>
          ) : null}
          {actions ? <div className="mt-7 flex flex-wrap items-center gap-3">{actions}</div> : null}
        </div>

        {aside ? <div className="lg:col-span-4">{aside}</div> : null}
      </div>
    </section>
  );
}
