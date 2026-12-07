import Link from "next/link";
import Image from "next/image";
import { Badge } from "@/components/ui/Badge";
import { CalendarDays, ChevronRight } from "lucide-react";
import { sanitizeRichText, RICH_TEXT_CLASS } from "@/lib/sanitize-html";
import ShareButtons from "@/components/books/ShareButtons";
import RelatedSocialMedia from "@/components/relations/RelatedSocialMedia";
import RelatedContentSidebar from "@/components/relations/RelatedContentSidebar";
import { getArticleRelations } from "@/lib/relations";
import { getLatestContent } from "@/lib/latest-content";
import { siteTabLabel } from "@/lib/site-tabs";
import type { Article } from "../../../prisma/generated/prisma/client";

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "long",
  year: "numeric",
});

/** Peta tipe artikel → slug kanal untuk breadcrumb. */
const TYPE_TAB: Record<string, string> = {
  "berita-terkini": "berita-terkini",
  blog: "blog",
  umkm: "umkm",
};

/** Halaman baca artikel (berita/blog/UMKM) — bebas baca, tanpa harga. */
export default async function ArticleDetailView({ article }: { article: Article }) {
  const [{ socialMedia }, latest] = await Promise.all([
    getArticleRelations(article.id),
    getLatestContent({ excludeKind: "artikel", excludeId: article.id }),
  ]);
  const tabSlug = TYPE_TAB[article.type] ?? "berita-terkini";
  const articlePath = `/articles/${article.slug}`;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article className="min-w-0">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-ink-mute">
            <Link href="/news-and-views" className="rounded hover:text-maroon hover:underline">
              News &amp; Views
            </Link>
            <ChevronRight size={14} aria-hidden />
            <Link href={`/books/${tabSlug}`} className="rounded hover:text-maroon hover:underline">
              {siteTabLabel(tabSlug)}
            </Link>
          </nav>

          {/* Badge kanal */}
          <div className="mt-5">
            <Badge tone="maroon">{siteTabLabel(tabSlug)}</Badge>
          </div>

          <h1 className="font-heading mt-3 text-balance text-3xl font-bold leading-tight text-ink md:text-5xl">
            {article.title}
          </h1>

          {article.publishedAt ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-ink-mute">
              <CalendarDays size={16} className="text-maroon" />
              {DATE_FMT.format(article.publishedAt)}
            </p>
          ) : null}

          {article.coverUrl ? (
            <div className="relative mt-6 aspect-[16/9] w-full overflow-hidden rounded-panel bg-maroon-50 shadow-card">
              <Image
                src={article.coverUrl}
                alt={article.title}
                fill
                sizes="(max-width: 1024px) 100vw, 760px"
                className="object-cover"
                priority
              />
            </div>
          ) : null}

          {article.excerpt ? (
            <p className="mt-6 border-l-4 border-maroon/30 pl-4 text-lg leading-relaxed text-ink-soft">
              {article.excerpt}
            </p>
          ) : null}

          {article.body ? (
            <div
              className={`mt-8 max-w-[68ch] text-base leading-8 text-ink sm:text-lg sm:leading-8 ${RICH_TEXT_CLASS}`}
              dangerouslySetInnerHTML={{ __html: sanitizeRichText(article.body) }}
            />
          ) : null}

          <div className="mt-8 border-t border-line pt-6">
            <ShareButtons url={articlePath} title={article.title} />
          </div>

          <RelatedSocialMedia posts={socialMedia} heading="Video terkait" />
        </article>

        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <RelatedContentSidebar items={latest} />
        </aside>
      </div>
    </div>
  );
}
