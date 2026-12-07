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
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/Section";
import { EmptyState } from "@/components/ui/EmptyState";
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
      className="card-lift group flex h-full flex-col overflow-hidden rounded-card border border-line bg-white shadow-card"
    >
      <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-bookcover">
        {doc.photoUrl ? (
          <Image
            src={doc.photoUrl}
            alt={doc.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <FileText size={32} className="text-white/70" />
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-medium text-ink-mute">
          {(() => {
            try {
              return DATE_FMT.format(new Date(doc.eventDate));
            } catch {
              return "";
            }
          })()}
        </p>
        <h3 className="mt-1 line-clamp-2 font-semibold leading-snug text-ink group-hover:text-maroon">
          {doc.title}
        </h3>
        <span className="mt-auto inline-flex h-9 items-center pt-4 text-sm font-medium text-maroon">
          Lihat dokumentasi
          <span aria-hidden className="ml-1 transition-transform duration-200 group-hover:translate-x-1">→</span>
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
    <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <SectionHeading
        eyebrow={eyebrow}
        title={title}
        action={
          <ButtonLink
            href={active ? viewMoreHref(active.slug, kind) : "/books"}
            variant="secondary"
            size="md"
          >
            {buttonLabel}
          </ButtonLink>
        }
      />

      {/* Tab: bisa digulir ke samping di HP; penanda aktif jelas tanpa bergantung warna saja. */}
      <div
        role="group"
        aria-label="Pilih kanal konten"
        className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((tab) => {
          const isActive = tab.slug === activeSlug;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectTab(tab.slug)}
              aria-pressed={isActive}
              className={`inline-flex h-11 shrink-0 items-center rounded-full border px-5 text-sm font-medium transition-[background-color,color,border-color,box-shadow] duration-150 active:scale-[0.97] ${
                isActive
                  ? "border-maroon-dark bg-maroon-dark text-white shadow-card"
                  : "border-line bg-white text-ink-soft hover:border-maroon/40 hover:text-maroon"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title={emptyText}
          description="Tambahkan kontennya di admin, lalu pilih tab ini."
        />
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
    <div className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-white p-3">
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
      <h3 className="mt-2 line-clamp-2 px-1 text-sm font-semibold leading-snug text-ink">
        {post.title}
      </h3>
      {post.author && !/^https?:\/\//i.test(post.author) ? (
        <p className="mt-1 px-1 text-xs text-ink-mute">oleh {post.author}</p>
      ) : null}
    </div>
  );
}
