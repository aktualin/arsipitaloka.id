import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser, getLibrary, summarizeLibrary } from "@/lib/library";
import { INFINITE_PAGE_SIZE } from "@/lib/pagination";
import InfiniteList from "@/components/InfiniteList";
import {
  filterLibrary,
  LIBRARY_FILTERS as FILTERS,
  LibraryCard,
  parseLibraryFilter,
} from "@/components/account/LibraryCard";
import { loadMoreLibrary } from "@/components/account/load-more";
import PageLoader from "@/components/PageLoader";
import { buildPrivateMetadata } from "@/lib/seo";

export const metadata = buildPrivateMetadata({
  title: "Pustaka Saya",
  description:
    "Daftar buku yang Anda miliki dan unduh di Arsip Pitaloka.",
  path: "/account",
});

function rupiah(value: unknown): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

export default function AccountLibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string }>;
}) {
  return (
    <Suspense fallback={<PageLoader />}>
      <AccountLibraryPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AccountLibraryPageContent({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string }>;
}) {
  await connection();

  const user = await requireUser();
  const entries = await getLibrary(user.id);
  const summary = summarizeLibrary(entries);

  const sp = await searchParams;
  const filter = parseLibraryFilter(sp.filter);
  const q = sp.q?.trim() ?? "";

  const filtered = filterLibrary(entries, filter, q);
  const total = filtered.length;
  const visible = filtered.slice(0, INFINITE_PAGE_SIZE);

  return (
    <div className="space-y-5 px-2 sm:px-0">
      <header>
        <h1 className="font-heading text-xl font-bold text-black sm:text-2xl">
          Pustaka Saya
        </h1>
        <p className="text-sm text-neutral-500">
          Semua buku yang Anda miliki — yang sudah dibeli, buku gratis, dan yang
          masih menunggu pembayaran. Tidak ada yang disembunyikan.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-2 sm:gap-3 sm:grid-cols-3 lg:grid-cols-7">
        <Stat label="Total koleksi" value={String(summary.total)} />
        <Stat label="Dibeli" value={String(summary.dibeli)} />
        <Stat label="Gratis" value={String(summary.gratis)} />
        <Stat
          label="Menunggu bayar"
          value={String(summary.menunggu)}
          tone={summary.menunggu > 0 ? "amber" : undefined}
        />
        <Stat
          label="Dibatalkan"
          value={String(summary.dibatalkan)}
          tone={summary.dibatalkan > 0 ? "red" : undefined}
        />
        <Stat label="Total halaman" value={summary.halaman.toLocaleString("id-ID")} />
        <Stat
          label="Total dibayar"
          value={rupiah(summary.totalBayar)}
        />
      </section>

      <nav className="flex flex-wrap items-center gap-2">
        {FILTERS.map((item) => (
          <a
            key={item.key}
            href={`/account?filter=${item.key}${
              q ? `&q=${encodeURIComponent(q)}` : ""
            }`}
            className={`flex min-h-9 items-center rounded-full px-3 py-1.5 text-xs font-medium active:scale-95 sm:min-h-10 sm:px-4 sm:py-1.5 sm:text-sm ${
              filter === item.key
                ? "bg-maroon-dark text-white"
                : "bg-white text-neutral-700 hover:bg-neutral-200"
            }`}
          >
            {item.label}
          </a>
        ))}
      </nav>

      {/* Pencarian judul/penulis — filter dihitung di server lewat `?q=` */}
      <form
        method="get"
        action="/account"
        className="flex flex-wrap items-center gap-3"
      >
        {filter !== "semua" ? (
          <input type="hidden" name="filter" value={filter} />
        ) : null}
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Cari judul atau penulis buku…"
          aria-label="Cari buku di Pustaka Saya"
          className="min-w-0 flex-1 rounded-full border border-neutral-300 bg-white px-4 py-2 text-sm outline-none placeholder:text-neutral-400 focus:border-maroon sm:min-w-64"
        />
        <button
          type="submit"
          className="shrink-0 rounded-full bg-maroon-dark px-5 py-2 text-sm font-medium text-white"
        >
          Cari
        </button>
        {q ? (
          <a href="/account" className="text-sm text-neutral-500 underline">
            Reset
          </a>
        ) : null}
      </form>

      {total === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center sm:p-10">
          <p className="font-medium text-black">
            {entries.length === 0
              ? "Belum ada buku di pustaka Anda"
              : q
                ? "Tidak ada buku yang cocok dengan pencarian"
                : "Tidak ada buku pada filter ini"}
          </p>
          <p className="mt-1 text-sm text-neutral-500">
            {entries.length === 0
              ? "Buku yang Anda beli akan muncul di sini beserta tombol baca dan unduh."
              : q
                ? "Coba kata kunci lain, atau reset pencarian."
                : "Coba pilih filter lain, misalnya Semua."}
          </p>
        </div>
      ) : (
        <InfiniteList
          key={`${filter}|${q}`}
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          initialCount={visible.length}
          total={total}
          loadMore={loadMoreLibrary.bind(null, { filter, q })}
          label="buku"
        >
          {visible.map((entry) => (
            <LibraryCard key={entry.book.id} entry={entry} />
          ))}
        </InfiniteList>
      )}

    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "amber" | "red";
}) {
  const toneClass =
    tone === "amber"
      ? "text-amber-700"
      : tone === "red"
        ? "text-red-700"
        : "text-black";

  return (
    <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className={`font-heading mt-1 text-xl font-bold ${toneClass}`}>{value}</p>
    </div>
  );
}
