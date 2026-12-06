import { prisma } from "@/lib/prisma";
import { buildBookOrderBy, buildBookWhere, parseFilters } from "@/lib/book-search";
import { BOOK_TAB_SLUG } from "@/lib/site-tabs";
import type { MarketplaceBook } from "@/components/books/marketplace/ProductCard";

/** Filter mentah katalog buku (dari URL / server action). */
export type CatalogRawParams = Record<string, string | string[] | undefined>;

/**
 * Satu sumber query katalog buku — dipakai render awal (`CatalogView`) dan
 * infinite scroll (`loadMoreBooks`) supaya WHERE/ORDER BY identik.
 * `categorySlug` diverifikasi lewat relasi kategori, bukan dipercaya.
 */
export function catalogBookQuery(raw: CatalogRawParams, categorySlug: string) {
  const filters = parseFilters(raw);
  const scope = categorySlug ? { category: { slug: categorySlug } } : {};
  const where = buildBookWhere(filters, scope);
  return { filters, scope, where, orderBy: buildBookOrderBy(filters.sort) };
}

export async function findCatalogBooks(
  raw: CatalogRawParams,
  categorySlug: string,
  skip: number,
  take: number,
): Promise<MarketplaceBook[]> {
  const { where, orderBy } = catalogBookQuery(raw, categorySlug);
  const books = await prisma.book.findMany({
    where,
    // `id` sebagai pemecah seri supaya offset stabil antar-muat.
    orderBy: [...orderBy, { id: "asc" }],
    skip,
    take,
    select: {
      id: true,
      slug: true,
      title: true,
      author: true,
      coverUrl: true,
      language: true,
      pages: true,
      readCount: true,
      rating: true,
      priceUsd: true,
      isNew: true,
      isFree: true,
      fileUrl: true,
    },
  });
  return books.map((book) => ({
    id: book.id,
    slug: book.slug,
    title: book.title,
    author: book.author,
    coverUrl: book.coverUrl,
    language: book.language,
    pages: book.pages,
    readCount: book.readCount,
    rating: String(book.rating),
    priceUsd: String(book.priceUsd),
    isNew: book.isNew,
    isFree: book.isFree,
    hasFile: Boolean(book.fileUrl),
    tabSlug: BOOK_TAB_SLUG,
  }));
}
