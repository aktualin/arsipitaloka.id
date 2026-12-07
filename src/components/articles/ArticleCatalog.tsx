import { prisma } from "@/lib/prisma";
import { INFINITE_PAGE_SIZE } from "@/lib/pagination";
import InfiniteList from "@/components/InfiniteList";
import PageHero from "@/components/layout/PageHero";
import { EmptyState } from "@/components/ui/EmptyState";
import { loadMoreArticles } from "@/components/infinite/load-more-content";
import ArticleCard from "./ArticleCard";

export type ArticleType = "berita-terkini" | "blog" | "umkm";
export const ARTICLE_TYPES: readonly ArticleType[] = ["berita-terkini", "blog", "umkm"];

/** Query artikel tayang per kanal — dipakai render awal & infinite scroll. */
export function findArticles(type: ArticleType, skip: number, take: number) {
  return prisma.article.findMany({
    where: { type, published: true },
    orderBy: [{ order: "asc" }, { publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }],
    skip,
    take,
    select: {
      id: true,
      slug: true,
      title: true,
      excerpt: true,
      coverUrl: true,
      type: true,
      publishedAt: true,
    },
  });
}

/**
 * Katalog artikel (Berita Terkini / Blog / UMKM).
 *
 * Artikel BUKAN produk: tidak ada harga, keranjang, atau checkout — hanya
 * dibaca. 5 artikel pertama dirender server, sisanya dimuat per 5 saat
 * di-scroll (`InfiniteList`).
 */
export default async function ArticleCatalog({
  type,
  heading,
}: {
  type: ArticleType;
  heading: string;
  /** @deprecated tidak dipakai lagi (infinite scroll). */
  basePath?: string;
  page?: string;
  per?: string;
}) {
  const [total, articles] = await Promise.all([
    prisma.article.count({ where: { type, published: true } }),
    findArticles(type, 0, INFINITE_PAGE_SIZE),
  ]);

  return (
    <>
      <PageHero
        tone="light"
        eyebrow="Kanal"
        title={heading}
        description={`${total} artikel.`}
      />
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {articles.length === 0 ? (
        <EmptyState title="Belum ada artikel pada kanal ini." />
      ) : (
        <div className="mt-6">
          <InfiniteList
            className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
            initialCount={articles.length}
            total={total}
            loadMore={loadMoreArticles.bind(null, type)}
            label="artikel"
          >
            {articles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </InfiniteList>
        </div>
      )}
      </div>
    </>
  );
}
