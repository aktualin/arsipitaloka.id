import Image from "next/image";
import Link from "next/link";
import { FileText, CalendarDays } from "lucide-react";
import { Card } from "@/components/ui/Card";
import type { Article } from "../../../prisma/generated/prisma/client";

/** Data minimum untuk kartu artikel. */
export type ArticleCardData = Pick<
  Article,
  "id" | "slug" | "title" | "excerpt" | "coverUrl" | "type" | "publishedAt"
>;

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

/** Kartu artikel (berita / blog / UMKM) — tanpa harga, tanpa keranjang. */
export default function ArticleCard({ article }: { article: ArticleCardData }) {
  const href = `/articles/${article.slug}`;

  return (
    <Card as="article" interactive className="group">
      <Link
        href={href}
        className="relative block aspect-[16/10] overflow-hidden bg-maroon-50"
        aria-label={article.title}
      >
        {article.coverUrl ? (
          <Image
            src={article.coverUrl}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-maroon/30">
            <FileText size={40} />
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        {article.publishedAt ? (
          <p className="flex items-center gap-1.5 text-xs font-medium text-ink-mute">
            <CalendarDays size={13} aria-hidden />
            <time dateTime={article.publishedAt.toISOString()}>
              {DATE_FMT.format(article.publishedAt)}
            </time>
          </p>
        ) : null}

        <h3 className="mt-1.5 line-clamp-2 text-base font-semibold leading-snug text-ink">
          <Link href={href} className="hover:text-maroon">
            {article.title}
          </Link>
        </h3>

        {article.excerpt ? (
          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">
            {article.excerpt}
          </p>
        ) : null}

        <Link
          href={href}
          className="mt-auto inline-flex h-9 items-center pt-4 text-sm font-medium text-maroon"
        >
          Baca selengkapnya
          <span aria-hidden className="ml-1 transition-transform duration-200 group-hover:translate-x-1">→</span>
        </Link>
      </div>
    </Card>
  );
}
