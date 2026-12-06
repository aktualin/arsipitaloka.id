import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import SosmedCard from "@/components/social/SosmedCard";
import { findSocialPosts } from "@/components/social/SocialMediaCatalog";
import InfiniteList from "@/components/InfiniteList";
import { loadMoreSosmed } from "@/components/infinite/load-more-content";
import { INFINITE_PAGE_SIZE } from "@/lib/pagination";
import PageLoader from "@/components/PageLoader";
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
  path: "/sosmed",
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
    url: absoluteUrl("/sosmed"),
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: absoluteUrl("/"),
    },
  },
  breadcrumbJsonLd([
    { name: "Beranda", path: "/" },
    { name: "Media Sosial", path: "/sosmed" },
  ]),
];

async function SosmedList() {
  await connection();

  const [total, posts] = await Promise.all([
    prisma.socialMedia.count({ where: { published: true } }),
    findSocialPosts(undefined, 0, INFINITE_PAGE_SIZE),
  ]);

  if (total === 0) {
    return <p className="py-20 text-center text-neutral-500">Belum ada postingan media sosial.</p>;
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

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <h1 className="mb-6 font-heading text-2xl font-bold text-black sm:mb-8 sm:text-3xl">Media Sosial</h1>
      <Suspense fallback={<PageLoader />}>
        <SosmedList />
      </Suspense>
    </div>
    </>
  );
}
