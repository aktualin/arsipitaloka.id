import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import OwnedBookActions from "@/components/books/OwnedBookActions";
import { formatIdr } from "@/components/books/marketplace/market-utils";
import { BOOK_TAB_SLUG } from "@/lib/site-tabs";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";

export type BookCardData = {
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
  /** Slug tab bukunya — dipakai untuk link detail `/books/<tab>/<slug>`. */
  tabSlug?: string | null;
};

/**
 * Kartu buku untuk beranda dan katalog (/books).
 * Dipakai di Server Component maupun Client Component.
 */
export default function BookCard({ book }: { book: BookCardData }) {
  // Detail buku hidup di bawah tab e-book: /books/e-book/<slug-buku>
  const href = `/books/${book.tabSlug || BOOK_TAB_SLUG}/${book.slug}`;

  return (
    <Card as="article" interactive className="group">
      <Link
        href={href}
        aria-label={book.title}
        className="relative block aspect-[16/11] overflow-hidden bg-bookcover"
      >
        {book.coverUrl ? (
          <Image
            src={book.coverUrl}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : null}
        {book.isFree || book.isNew ? (
          <span className="absolute left-3 top-3 flex gap-1.5">
            {book.isFree ? <Badge tone="success">Gratis</Badge> : null}
            {book.isNew ? <Badge tone="dark">Baru</Badge> : null}
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="line-clamp-2 font-semibold leading-snug text-ink">
            <Link href={href} className="hover:text-maroon">
              {book.title}
            </Link>
          </h3>
          <span
            className="flex shrink-0 items-center gap-1 text-sm font-medium text-ink"
            aria-label={`Rating ${String(book.rating)}`}
          >
            {String(book.rating)}
            <Star size={14} aria-hidden className="fill-yellow-400 text-yellow-400" />
          </span>
        </div>
        <p className="mt-1 truncate text-sm text-ink-soft">{book.author}</p>
        <p className="mt-2 text-xs text-ink-mute">
          {book.language} · {book.pages} halaman · {book.readCount} dibaca
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <span className="text-base font-semibold text-ink">
            {book.isFree ? "Gratis" : formatIdr(book.priceUsd)}
          </span>
          <Link href={href} className={buttonClass("secondary", "sm")}>
            Lihat Detail
          </Link>
        </div>

        {/* Baris aksi: tinggi tombol seragam (h-9), lebar penuh, menempel di
            dasar kartu. Buku yang sudah dimiliki tidak menampilkan tombol Beli. */}
        <div className="mt-2 flex items-stretch gap-2">
          <OwnedBookActions
            bookId={book.id}
            isFree={book.isFree}
            hasFile={book.hasFile}
            variant="card"
          />
        </div>
      </div>
    </Card>
  );
}
