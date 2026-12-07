import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import SosmedCard from "@/components/social/SosmedCard";
import { findSocialPosts } from "@/components/social/SocialMediaCatalog";
import InfiniteList from "@/components/InfiniteList";
import { loadMoreSosmed } from "@/components/infinite/load-more-content";
import { INFINITE_PAGE_SIZE } from "@/lib/pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import PageHero from "@/components/layout/PageHero";
import { GridSkeleton } from "@/components/ui/Skeleton";
import Footer from "@/components/home/Footer";
import SiteHeader from "@/components/layout/SiteHeader";
import PageJsonLd from "@/components/seo/PageJsonLd";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  buildMetadata,
  SITE_NAME,
} from "@/lib/seo";

const SOSMED_DESCRIPTION =
  "Kumpulan video media sosial Arsip Pitaloka di TikTok, YouTube, dan Instagram — cuplikan kegiatan dan konten yang terhubung ke e-book serta dokumentasi.";

export const metadata: Metadata = buildMetadata({
  title: "Media Sosial",
  description: SOSMED_DESCRIPTION,
  path: "/social",
  keywords: [
    "media sosial Pitaloka",
    "TikTok Pitaloka",
    "YouTube Pitaloka",
    "video Pitaloka",
  ],
});

/** Data terstruktur halaman: kumpulan video + breadcrumb. */
const SOSMED_JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Media Sosial",
    description: SOSMED_DESCRIPTION,
    url: absoluteUrl("/social"),
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: absoluteUrl("/"),
    },
  },
  breadcrumbJsonLd([
    { name: "Beranda", path: "/" },
    { name: "Media Sosial", path: "/social" },
  ]),
];

async function SosmedList() {
  await connection();

  const [total, posts] = await Promise.all([
    prisma.socialMedia.count({ where: { published: true } }),
    findSocialPosts(undefined, 0, INFINITE_PAGE_SIZE),
  ]);

  if (total === 0) {
    return <EmptyState title="Belum ada postingan media sosial." />;
  }

  return (
    <InfiniteList
      className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
      initialCount={posts.length}
      total={total}
      loadMore={loadMoreSosmed}
      label="postingan"
    >
      {posts.map((p) => (
        <SosmedCard key={p.id} row={p} />
      ))}
    </InfiniteList>
  );
}

export default function SosmedPage() {
  return (
    <>
      <SiteHeader />
      <PageJsonLd data={SOSMED_JSON_LD} />
      <PageHero
        tone="light"
        eyebrow="Media Sosial"
        title="Media Sosial"
        description={SOSMED_DESCRIPTION}
      />
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Suspense fallback={<GridSkeleton />}>
          <SosmedList />
        </Suspense>
      </div>
      <Footer />
    </>
  );
}
