"use server";

import ProductCard from "@/components/books/marketplace/ProductCard";
import { findCatalogBooks, type CatalogRawParams } from "@/components/books/catalog-query";
import { INFINITE_PAGE_SIZE, parseOffset } from "@/lib/pagination";
import type { InfiniteChunk } from "@/components/InfiniteList";

const KEYS = ["q", "sort", "bahasa", "hargaMin", "hargaMax", "rating", "gratis"] as const;

/** Muat 5 buku katalog berikutnya (infinite scroll `/books`). */
export async function loadMoreBooks(
  params: { raw: CatalogRawParams; categorySlug: string },
  offset: number,
): Promise<InfiniteChunk> {
  // Hanya kunci filter yang dikenal yang diteruskan.
  const raw: CatalogRawParams = {};
  for (const k of KEYS) {
    const v = params?.raw?.[k];
    if (typeof v === "string") raw[k] = v.slice(0, 200);
  }
  const categorySlug = typeof params?.categorySlug === "string" ? params.categorySlug.slice(0, 100) : "";
  const books = await findCatalogBooks(raw, categorySlug, parseOffset(offset), INFINITE_PAGE_SIZE);
  return { count: books.length, items: books.map((b) => <ProductCard key={b.id} book={b} />) };
}
