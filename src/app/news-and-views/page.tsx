import type { Metadata } from "next";
import PageHero from "@/components/layout/PageHero";
import SearchBar from "@/components/search/SearchBar";
import YoutubeBand from "@/components/news/YoutubeBand";
import ViralForJustice from "@/components/home/ViralForJustice";
import DocumentationSection from "@/components/home/DocumentationSection";
import Footer from "@/components/home/Footer";
import SiteHeader from "@/components/layout/SiteHeader";
import PageJsonLd from "@/components/seo/PageJsonLd";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  buildMetadata,
  SITE_NAME,
} from "@/lib/seo";

const NEWS_DESCRIPTION =
  "News & Views Pitaloka: berita terkini, artikel blog, UMKM, video YouTube & TikTok, serta dokumentasi kegiatan — “What's Trending, What's True”.";

export const metadata: Metadata = buildMetadata({
  title: "News & Views",
  description: NEWS_DESCRIPTION,
  path: "/news-and-views",
  image: "/images/news-hero.jpg",
  keywords: [
    "berita terkini",
    "news and views",
    "artikel Pitaloka",
    "video YouTube Pitaloka",
    "TikTok Pitaloka",
  ],
});

/** Data terstruktur halaman: kumpulan konten + breadcrumb. */
const NEWS_JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "News & Views",
    description: NEWS_DESCRIPTION,
    url: absoluteUrl("/news-and-views"),
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: absoluteUrl("/"),
    },
  },
  breadcrumbJsonLd([
    { name: "Beranda", path: "/" },
    { name: "News & Views", path: "/news-and-views" },
  ]),
];

/**
 * Halaman News & Views.
 *
 * Kepala halaman = `PageHero` HTML (bukan lagi render PDF yang menanam
 * navbar di gambar). Navigasi hanya `SiteHeader`. Teks hero mengikuti desain:
 * "What's Trending, What's True." + subjudul.
 *
 * Badan halaman memakai data nyata: dokumentasi, video YouTube, dan video
 * TikTok (#ViralForJustice).
 */
export default function NewsAndViewsPage({
  searchParams,
}: {
  searchParams: Promise<{
    ytPage?: string;
    ytPer?: string;
  }>;
}) {
  return (
    <>
      <SiteHeader />
      <PageJsonLd data={NEWS_JSON_LD} />
      <PageHero
        eyebrow="Pitaloka"
        title={
          <>
            What&rsquo;s Trending,
            <br />
            What&rsquo;s True.
          </>
        }
        description="Jelajahi ilmu tanpa batas dalam satu genggaman saja."
        actions={
          <div className="w-full max-w-xl">
            <SearchBar size="lg" placeholder="Cari buku di Pitaloka…" />
          </div>
        }
      />

      <DocumentationSection />

      <YoutubeBand searchParams={searchParams} />

      <ViralForJustice />

      <Footer />
    </>
  );
}
