import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import { formatIdr } from "./market-utils";
import OwnedBookActions from "@/components/books/OwnedBookActions";
import OwnedBadge from "@/components/books/OwnedBadge";
import { BOOK_TAB_SLUG } from "@/lib/site-tabs";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export type MarketplaceBook = {
  id: string;
  slug: string;
  title: string;
  author: string;
  coverUrl: string | null;
  language: string;
  pages: number;
  readCount: number;
  rating: string | number;
  priceUsd: string | number;
  isNew: boolean;
  isFree: boolean;
  /** File e-book tersedia? (kalau ya, kartu yang sudah dimiliki bisa "Baca") */
  hasFile?: boolean;
  /** Slug tab bukunya — link detail `/books/<tab>/<slug-buku>`. */
  tabSlug?: string | null;
};

/**
 * Kartu produk bergaya marketplace (padat, rasio 1:1).
 *
 * Struktur meniru pola toko marketplace: gambar di atas, baris "nama
 * penerbit" + rating + jumlah dibaca, judul (2 baris), lalu harga.
 * Warna tetap mengikuti tema Pitaloka (maroon), bukan warna marketplace lain.
 */
export default function ProductCard({ book }: { book: MarketplaceBook }) {
  const href = `/books/${book.tabSlug || BOOK_TAB_SLUG}/${book.slug}`;

  return (
    <Card as="article" interactive className="group">
      <Link
        href={href}
        className="relative block aspect-square overflow-hidden bg-bookcover"
        aria-label={book.title}
      >
        {book.coverUrl ? (
          <Image
            src={book.coverUrl}
            alt=""
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center font-heading text-lg text-white/45">
            Pitaloka
          </span>
        )}

        <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
          <OwnedBadge bookId={book.id} />
          {book.isNew ? <Badge tone="dark">Baru</Badge> : null}
          {book.isFree ? <Badge tone="success">Gratis</Badge> : null}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="flex items-center gap-1.5 text-xs text-ink-mute">
          <span className="min-w-0 truncate">{book.author}</span>
          <span aria-hidden>·</span>
          <span className="flex shrink-0 items-center gap-0.5 text-ink-soft">
            <Star size={12} aria-hidden className="fill-yellow-400 text-yellow-400" />
            <span aria-label={`Rating ${String(book.rating)}`}>{String(book.rating)}</span>
          </span>
        </p>

        <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-ink">
          <Link href={href} className="hover:text-maroon">
            {book.title}
          </Link>
        </h3>

        <div className="mt-auto pt-3">
          <p className="text-base font-bold text-maroon">
            {book.isFree ? "Gratis" : formatIdr(book.priceUsd)}
          </p>
          <p className="text-xs text-ink-mute">
            {book.language} · {book.pages} halaman
          </p>
          {/* Baris aksi: tinggi tombol seragam (h-9) dan menempel di dasar
              kartu. Buku yang sudah dimiliki tidak menampilkan Beli/Keranjang
              (lihat OwnedBookActions). */}
          <div className="mt-2 flex items-stretch gap-1.5">
            <OwnedBookActions
              bookId={book.id}
              isFree={book.isFree}
              hasFile={book.hasFile}
              variant="market"
            />
          </div>
        </div>
      </div>
    </Card>
  );
}
