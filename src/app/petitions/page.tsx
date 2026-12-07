import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { PenLine } from "lucide-react";
import SiteHeader from "@/components/layout/SiteHeader";
import PageHero from "@/components/layout/PageHero";
import { ButtonLink } from "@/components/ui/Button";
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
  path: "/petitions",
  keywords: ["petisi", "petisi online", "tanda tangan petisi", "petisi warga"],
});

const JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Petisi",
    description: DESCRIPTION,
    url: absoluteUrl("/petitions"),
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: absoluteUrl("/"),
    },
  },
  breadcrumbJsonLd([
    { name: "Beranda", path: "/" },
    { name: "Petisi", path: "/petitions" },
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
 * `/petitions` — daftar petisi yang sudah tayang.
 *
 * Shell (satu navbar `SiteHeader`, judul, footer) dirender sinkron di luar `<Suspense>` supaya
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
    <>
      <PageHero
        tone="light"
        eyebrow={eyebrow}
        title={title}
        description={subtitle}
        actions={
          <ButtonLink href="/petitions/new" size="lg">
            <PenLine size={18} aria-hidden />
            Mulai petisi
          </ButtonLink>
        }
      />
      <main className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <PetitionCatalog topic={sp.topic} q={sp.q} sort={sp.sort} />
      </main>
    </>
  );
}
