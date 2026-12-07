import type { Metadata } from "next";
import Hero from "@/components/home/Hero";
import FeatureCategories from "@/components/home/FeatureCategories";
import FeaturedCourses from "@/components/home/FeaturedCourses";
import ViralForJustice from "@/components/home/ViralForJustice";
import DocumentationSection from "@/components/home/DocumentationSection";
import CtaBanner from "@/components/home/CtaBanner";
import Footer from "@/components/home/Footer";
import SiteHeader from "@/components/layout/SiteHeader";
import PageJsonLd from "@/components/seo/PageJsonLd";
import { absoluteUrl, buildMetadata, SITE_NAME } from "@/lib/seo";
import { SITE_TABS } from "@/lib/site-tabs";

const HOME_DESCRIPTION =
  "Arsip Pitaloka adalah pustaka digital karya Rieke Diah Pitaloka: e-book, berita terkini, blog, UMKM, video YouTube & TikTok, serta dokumentasi dalam satu genggaman.";

export const metadata: Metadata = buildMetadata({
  title: "Arsip, Dokumentasi & E-Book",
  description: HOME_DESCRIPTION,
  path: "/",
  keywords: [
    "Arsip Pitaloka",
    "Rieke Diah Pitaloka",
    "e-book Pitaloka",
    "arsip digital",
    "dokumentasi",
    "berita terkini",
    "UMKM",
  ],
});

/**
 * Data terstruktur beranda: halaman kumpulan (`CollectionPage`) dengan
 * `ItemList` berisi kanal konten yang tersedia.
 *
 * Daftar kanal diambil dari `SITE_TABS` (sumber kebenaran kanal konten),
 * jadi JSON-LD selalu sinkron dengan navigasi situs.
 */
const HOME_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "Arsip, Dokumentasi & E-Book",
  description: HOME_DESCRIPTION,
  url: absoluteUrl("/"),
  isPartOf: {
    "@type": "WebSite",
    name: SITE_NAME,
    url: absoluteUrl("/"),
  },
  mainEntity: {
    "@type": "ItemList",
    name: "Kanal Konten Arsip Pitaloka",
    numberOfItems: SITE_TABS.length,
    itemListElement: SITE_TABS.map((tab, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: tab.label,
      url: absoluteUrl(`/books/${tab.slug}`),
    })),
  },
};

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <PageJsonLd data={HOME_JSON_LD} />
      <Hero />

      <FeatureCategories />

      {/* Katalog bertab: permukaan hangat tipis memisahkannya dari kategori. */}
      <div className="bg-surface">
        <FeaturedCourses />
      </div>

      <ViralForJustice />
      <DocumentationSection />

      <CtaBanner />

      {/* Footer penuh lebar. */}
      <Footer />
    </div>
  );
}
