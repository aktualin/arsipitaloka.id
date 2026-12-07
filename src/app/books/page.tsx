import { Suspense } from "react";
import { connection } from "next/server";
import CatalogView from "@/components/books/CatalogView";
import PageLoader from "@/components/PageLoader";
import CatalogJsonLd from "@/components/books/marketplace/CatalogJsonLd";
import { listBookItems } from "@/components/books/marketplace/catalog-seo";
import {
  CATALOG_DESCRIPTION,
  catalogKeywords,
} from "@/components/books/marketplace/catalog-meta";
import { buildMetadata } from "@/lib/seo";

/**
 * Metadata statis: katalog semua buku.
 *
 * Canonical selalu `/books` (tanpa query string) supaya halaman dengan
 * filter/paginasi (`?page=`, `?sort=`, `?q=`, …) tetap terindeks ke satu
 * URL utama. Pencarian (`?q=`) ditangani lewat canonical yang sama.
 */
export const metadata = buildMetadata({
  title: "Katalog Buku",
  description: CATALOG_DESCRIPTION,
  path: "/books",
  keywords: catalogKeywords("katalog buku"),
});

type CatalogSearchParams = Record<string, string | string[] | undefined>;

/**
 * `/books` — katalog semua buku.
 *
 * Tab & kategori memakai path (`/books/<tab>`, `/books/category/<slug>`);
 * pencarian, urutan, dan filter lain memakai query string (`?q=`, `?sort=`,
 * `?bahasa=`, `?hargaMin=`, `?hargaMax=`, `?rating=`, `?gratis=1`).
 */
export default function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  return (
    <>
      <Suspense fallback={<PageLoader />}>
        <CatalogContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function CatalogContent({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  await connection();
  const sp = await searchParams;

  // Data terstruktur: CollectionPage + breadcrumb + daftar buku (maks 20).
  const books = await listBookItems();

  return (
    <>
      <CatalogJsonLd
        name="Katalog Buku"
        description={CATALOG_DESCRIPTION}
        path="/books"
        breadcrumbs={[
          { name: "Beranda", path: "/" },
          { name: "Katalog", path: "/books" },
        ]}
        items={books}
      />
      <CatalogView
        page={typeof sp.page === "string" ? sp.page : undefined}
        per={typeof sp.per === "string" ? sp.per : undefined}
        title="E-Books Collections"
        searchParams={sp}
      />
    </>
  );
}
