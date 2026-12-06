import Image from "next/image";
import Link from "next/link";

/**
 * Chrome minimal untuk halaman petisi.
 *
 * Halaman petisi diminta "putih tanpa navbar": tidak ada `SiteNav`,
 * `SiteHeader`, maupun footer maroon. Yang tersisa hanya bar tipis berisi
 * logo (jalan keluar ke beranda, dan penanda bahwa halaman ini milik situs
 * ini) dan satu baris footer.
 */

export function PetitionMiniHeader() {
  return (
    <header className="border-b border-neutral-200 bg-white">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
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
            className="h-6 w-auto"
          />
        </Link>
        <Link
          href="/petitions"
          className="flex min-h-9 items-center text-sm font-medium text-neutral-600 transition hover:text-maroon"
        >
          Semua petisi
        </Link>
      </div>
    </header>
  );
}

export function PetitionMiniFooter({ copyright }: { copyright?: string }) {
  return (
    <footer className="mt-12 border-t border-neutral-200 bg-white">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-neutral-500 sm:px-6">
        <p>{copyright || "© Arsip Pitaloka"}</p>
        <Link href="/petitions" className="transition hover:text-maroon">
          Lihat petisi lainnya
        </Link>
      </div>
    </footer>
  );
}
