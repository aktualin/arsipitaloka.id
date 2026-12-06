import ProductCard, { type MarketplaceBook } from "./ProductCard";
import InfiniteList, { type InfiniteChunk } from "@/components/InfiniteList";

const GRID =
  "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5";

/**
 * Grid produk (buku) untuk katalog marketplace.
 *
 * 2 kolom di layar kecil, 5 kolom di layar lebar — kartu padat supaya
 * banyak buku terlihat sekaligus.
 */
export default function ProductGrid({
  books,
  emptyHint = "Coba ubah filter atau pilih kategori lain.",
  infinite,
}: {
  books: MarketplaceBook[];
  emptyHint?: string;
  /** Aktifkan infinite scroll: total hasil + server action muat-berikutnya. */
  infinite?: {
    total: number;
    loadMore: (offset: number) => Promise<InfiniteChunk>;
    resetKey?: string;
  };
}) {
  if (books.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-12 text-center">
        <p className="font-heading text-lg font-semibold text-neutral-800">
          Tidak ada buku yang cocok
        </p>
        <p className="mt-1 text-sm text-neutral-500">{emptyHint}</p>
      </div>
    );
  }

  const cards = books.map((book) => <ProductCard key={book.id} book={book} />);

  if (infinite) {
    return (
      <InfiniteList
        key={infinite.resetKey}
        className={GRID}
        initialCount={books.length}
        total={infinite.total}
        loadMore={infinite.loadMore}
        label="buku"
      >
        {cards}
      </InfiniteList>
    );
  }

  return <div className={GRID}>{cards}</div>;
}
