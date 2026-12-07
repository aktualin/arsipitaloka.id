import Image from "next/image";
import type { ReactNode } from "react";

type Props = {
  image: string;
  alt: string;
  /** @deprecated Koordinat PDF tidak dipakai lagi (layout responsif). */
  imagePercent?: number;
  /** @deprecated lihat `imagePercent`. */
  contentLeft?: number;
  /** @deprecated lihat `imagePercent`. */
  contentRight?: number;
  /** @deprecated lihat `imagePercent`. */
  contentTop?: number;
  children: ReactNode;
  /** Elemen yang ditempel di bagian atas panel, mis. indikator langkah. */
  topSlot?: ReactNode;
};

/**
 * Kerangka halaman auth: foto di kiri (hanya layar besar) dan panel form di
 * kanan, terpusat dan responsif. Tidak lagi dikunci ke koordinat PDF.
 *
 * Satu navbar: `SiteHeader` dipasang oleh halamannya sendiri.
 */
export default function AuthShell({ image, alt, children, topSlot }: Props) {
  return (
    <div className="grid min-h-[calc(100vh-4rem)] w-full bg-white lg:grid-cols-2">
      {/* Foto dekoratif — hanya layar besar. */}
      <div className="relative hidden overflow-hidden bg-bookcover lg:block">
        <Image
          src={image}
          alt={alt}
          fill
          sizes="50vw"
          priority
          className="object-cover"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-maroon-dark/60 via-transparent to-maroon-dark/10"
        />
      </div>

      {/* Panel form */}
      <div className="relative flex items-center justify-center px-4 py-10 sm:px-8 lg:px-12">
        {topSlot}
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
