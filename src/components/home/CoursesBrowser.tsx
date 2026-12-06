"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { FileText } from "lucide-react";
import BookCard, { type BookCardData } from "@/components/books/BookCard";
import OwnedBooksProvider from "@/components/books/OwnedBooksProvider";
import ArticleCard, { type ArticleCardData } from "@/components/articles/ArticleCard";
import SocialEmbedPlayer from "@/components/social/SocialEmbedPlayer";
import InfiniteList from "@/components/InfiniteList";
import { INFINITE_PAGE_SIZE } from "@/lib/pagination";
import type { SocialPostData } from "@/components/social/types";

export type CourseTab = { id: string; label: string; slug: string };

/** Data satu item dokumentasi untuk kartu di beranda. */
export type DocItemData = {
  id: string;
  slug: string;
  title: string;
  photoUrl: string | null;
  /** ISO string (eventDate diserialisasi di server). */
  eventDate: string;
};

/**
 * Union bertag: tiap tab bisa berisi buku, video, dokumentasi, atau artikel.
 * Jenis item ditentukan oleh jenis tab di server (lihat FeaturedCourses).
 */
export type TabItem =
  | { kind: "book"; book: BookCardData }
  | { kind: "social"; social: SocialPostData }
  | { kind: "doc"; doc: DocItemData }
  | { kind: "article"; article: ArticleCardData };

type TabKind = "book" | "social" | "doc" | "article";

/** Jenis konten tiap tab diturunkan dari slug-nya. */
function tabKind(slug: string): TabKind {
  if (slug === "youtube" || slug === "tiktok") return "social";
  if (slug === "dokumentasi") return "doc";
  if (slug === "berita-terkini" || slug === "blog" || slug === "umkm")
    return "article";
  return "book";
}

/** Tujuan tombol "View More" sesuai jenis tab. */
function viewMoreHref(slug: string, kind: TabKind): string {
  if (kind === "social") return `/books/${slug}`;
  if (kind === "doc") return "/news-and-views";
  return `/books/${slug}`;
}

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Kartu ringkas untuk item dokumentasi. */
function DocCard({ doc }: { doc: DocItemData }) {
  return (
    <Link
      href={`/documentation/${doc.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-neutral-100 bg-white transition hover:border-neutral-300"
    >
      <div className="relative flex h-40 items-center justify-center bg-[#3d2b2e]">
        {doc.photoUrl ? (
          <Image
            src={doc.photoUrl}
            alt={doc.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover"
          />
        ) : (
          <FileText size={32} className="text-white/70" />
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs text-neutral-500">
          {(() => {
            try {
              return DATE_FMT.format(new Date(doc.eventDate));
            } catch {
              return "";
            }
          })()}
        </p>
        <h3 className="mt-1 line-clamp-2 font-semibold text-black group-hover:underline">
          {doc.title}
        </h3>
        <span className="mt-auto flex h-9 items-center justify-center rounded-full border border-neutral-300 px-4 text-xs font-medium text-neutral-700">
          Lihat dokumentasi
        </span>
      </div>
    </Link>
  );
}

/**
 * Baris tab konten + daftar item di beranda. Tabnya bisa diklik: isi yang
 * ditampilkan mengikuti tab yang dipilih. Tiap tab menampilkan 5 item, lalu
 * 5 lagi setiap kali di-scroll (dari data yang sudah dikirim server — beranda
 * tetap statis/ter-cache). Daftar lengkap ada di tombol "View More".
 * Kelola tabnya di admin → Tab Konten.
 */
export default function CoursesBrowser({
  tabs,
  itemsByTab,
  eyebrow,
  title,
  buttonLabel,
}: {
  tabs: CourseTab[];
  itemsByTab: Record<string, TabItem[]>;
  eyebrow: string;
  title: string;
  buttonLabel: string;
}) {
  const [activeSlug, setActiveSlug] = useState(tabs[0]?.slug ?? "");

  const active = tabs.find((tab) => tab.slug === activeSlug);
  const kind = tabKind(activeSlug);
  const items = useMemo(
    () => itemsByTab[activeSlug] ?? [],
    [itemsByTab, activeSlug],
  );

  const initial = items.slice(0, INFINITE_PAGE_SIZE);

  // Muat-berikutnya lokal: potong data tab yang sudah ada per 5 item.
  const loadMore = useCallback(
    async (offset: number) => {
      const chunk = items.slice(offset, offset + INFINITE_PAGE_SIZE);
      return {
        count: chunk.length,
        items: chunk.map((item) => <TabItemCard key={itemKey(item)} item={item} />),
      };
    },
    [items],
  );

  function selectTab(slug: string) {
    setActiveSlug(slug);
  }

  const emptyText =
    kind === "social"
      ? "Belum ada video di tab ini"
      : kind === "doc"
        ? "Belum ada dokumentasi"
        : `Belum ada buku di tab ${active?.label ?? "ini"}`;

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-16 md:px-6 lg:pb-20">
      <div className="mb-4 flex items-center justify-between gap-4 sm:mb-6">
        <div>
          <p className="text-xs font-medium text-maroon sm:text-sm">{eyebrow}</p>
          <h2 className="font-heading mt-1 text-xl font-bold text-black sm:text-2xl md:text-3xl">
            {title}
          </h2>
        </div>
        <Link
          href={active ? viewMoreHref(active.slug, kind) : "/books"}
          className="shrink-0 rounded-full bg-maroon-dark px-4 py-2 text-sm font-medium text-white sm:px-5 sm:py-2"
        >
          {buttonLabel}
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap gap-2 sm:mb-8 sm:gap-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => selectTab(tab.slug)}
            aria-pressed={tab.slug === activeSlug}
            className={`rounded-full px-5 py-2 text-sm font-medium transition ${
              tab.slug === activeSlug
                ? "bg-maroon-dark text-white"
                : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center">
          <p className="font-medium text-black">{emptyText}</p>
          <p className="mt-1 text-sm text-neutral-500">
            Tambahkan kontennya di admin, lalu pilih tab ini.
          </p>
        </div>
      ) : (
        <OwnedBooksProvider>
          <InfiniteList
            key={activeSlug}
            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
            initialCount={initial.length}
            total={items.length}
            loadMore={loadMore}
            label={kind === "social" ? "video" : kind === "book" ? "buku" : "item"}
          >
            {initial.map((item) => (
              <TabItemCard key={itemKey(item)} item={item} />
            ))}
          </InfiniteList>
        </OwnedBooksProvider>
      )}
    </section>
  );
}

function itemKey(item: TabItem): string {
  if (item.kind === "book") return `b-${item.book.id}`;
  if (item.kind === "doc") return `d-${item.doc.id}`;
  if (item.kind === "article") return `a-${item.article.id}`;
  return `s-${item.social.id}`;
}

/** Satu kartu di grid tab beranda, sesuai jenis item. */
function TabItemCard({ item }: { item: TabItem }): ReactNode {
  if (item.kind === "book") return <BookCard book={item.book} />;
  if (item.kind === "doc") return <DocCard doc={item.doc} />;
  if (item.kind === "article") return <ArticleCard article={item.article} />;
  const post = item.social;
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-neutral-100 bg-white p-3">
      <SocialEmbedPlayer
        platform={post.platform}
        videoId={post.videoId}
        embedUrl={post.embedUrl}
        title={post.title}
        author={post.author}
        poster={post.coverUrl}
        defer
        showOverlay={false}
      />
      <h3 className="mt-2 line-clamp-2 px-1 text-sm font-semibold leading-snug text-black">
        {post.title}
      </h3>
      {post.author && !/^https?:\/\//i.test(post.author) ? (
        <p className="mt-1 px-1 text-xs text-neutral-500">oleh {post.author}</p>
      ) : null}
    </div>
  );
}
