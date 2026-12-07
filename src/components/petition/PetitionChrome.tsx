import Image from "next/image";
import Link from "next/link";

/**
 * Chrome minimal untuk halaman petisi.
 *
 * Halaman petisi (detail & wizard) diminta "putih, fokus": tidak memasang
 * `SiteHeader` maupun footer maroon — hanya bar tipis berisi logo (jalan
 * keluar ke beranda) dan satu baris footer. Tetap SATU navbar per halaman.
 */

export function PetitionMiniHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          aria-label="Arsip Pitaloka — Beranda"
          className="flex items-center"
        >
          <Image
            src="/images/logo-pitaloka-maroon.png"
            alt="Arsip Pitaloka"
            width={600}
            height={220}
            className="h-9 w-auto"
          />
        </Link>
        <Link
          href="/petitions"
          className="flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-maroon-50 hover:text-maroon"
        >
          Semua petisi
        </Link>
      </div>
    </header>
  );
}

export function PetitionMiniFooter({ copyright }: { copyright?: string }) {
  return (
    <footer className="mt-12 border-t border-line bg-white">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-ink-mute sm:px-6">
        <p>{copyright || "© Arsip Pitaloka"}</p>
        <Link href="/petitions" className="transition hover:text-maroon">
          Lihat petisi lainnya
        </Link>
      </div>
    </footer>
  );
}
