import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { PenLine } from "lucide-react";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteNav from "@/components/layout/SiteNav";
import Footer from "@/components/home/Footer";
import PageLoader from "@/components/PageLoader";
import PetitionCatalog from "@/components/petition/PetitionCatalog";
import PageJsonLd from "@/components/seo/PageJsonLd";
import { getPetitionPolicy } from "@/lib/petition-settings";
import { getSettingsSafe } from "@/lib/site-settings";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  buildMetadata,
  SITE_NAME,
} from "@/lib/seo";

const DESCRIPTION =
  "Mulai petisi, kumpulkan tanda tangan, dan dorong perubahan yang kamu pedulikan. Daftar petisi warga di Arsip Pitaloka.";

export const metadata: Metadata = buildMetadata({
  title: "Petisi",
  description: DESCRIPTION,
  // Canonical tanpa query string: filter topik/urutan/paginasi bukan URL
  // terpisah (aturan SEO proyek).
  path: "/petisi",
  keywords: ["petisi", "petisi online", "tanda tangan petisi", "petisi warga"],
});

const JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Petisi",
    description: DESCRIPTION,
    url: absoluteUrl("/petisi"),
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: absoluteUrl("/"),
    },
  },
  breadcrumbJsonLd([
    { name: "Beranda", path: "/" },
    { name: "Petisi", path: "/petisi" },
  ]),
];

type SearchParams = {
  topic?: string;
  q?: string;
  sort?: string;
  page?: string;
  per?: string;
};

/**
 * `/petisi` — daftar petisi yang sudah tayang.
 *
 * Shell (navbar, judul, footer) dirender sinkron di luar `<Suspense>` supaya
 * tetap bisa di-prerender dengan `cacheComponents`; isi daftarnya membaca
 * `searchParams` jadi harus di dalam boundary + `await connection()`.
 */
export default function PetitionListPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <>
      <SiteHeader />
      <SiteNav />
      <PageJsonLd data={JSON_LD} />

      <Suspense fallback={<PageLoader minHeight="60vh" />}>
        <PetitionListContent searchParams={searchParams} />
      </Suspense>

      <Footer />
    </>
  );
}

async function PetitionListContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();

  const policy = await getPetitionPolicy();
  // Fitur dimatikan dari /admin/profile → jangan render halaman sama sekali.
  if (!policy.enabled) redirect("/");

  const sp = await searchParams;
  const settings = await getSettingsSafe();

  const eyebrow = settings["petisi.list.eyebrow"]?.trim() || "Suarakan";
  const title =
    settings["petisi.list.title"]?.trim() || "Perubahan dimulai di sini";
  const subtitle = settings["petisi.list.subtitle"]?.trim() || DESCRIPTION;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 md:px-8">
      <header className="border-b border-neutral-200 pb-6">
        <p className="text-sm font-medium text-maroon">{eyebrow}</p>
        <h1 className="font-heading mt-1 text-2xl font-bold text-black md:text-4xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-600 md:text-base">
          {subtitle}
        </p>
        <Link
          href="/petisi/buat"
          className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-maroon-dark px-6 text-sm font-medium text-white transition hover:bg-maroon active:scale-95"
        >
          <PenLine size={16} />
          <span className="truncate">Mulai petisi</span>
        </Link>
      </header>

      <div className="mt-6">
        <PetitionCatalog
          topic={sp.topic}
          q={sp.q}
          sort={sp.sort}
          page={sp.page}
          per={sp.per}
        />
      </div>
    </main>
  );
}
