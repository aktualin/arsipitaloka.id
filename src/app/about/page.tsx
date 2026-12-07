import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import Footer from "@/components/home/Footer";
import AboutCta from "@/components/about/AboutCta";
import AboutStats from "@/components/about/AboutStats";
import PageHero from "@/components/layout/PageHero";
import { ButtonLink } from "@/components/ui/Button";
import Reveal from "@/components/ui/Reveal";
import { publicUrl } from "@/lib/storage/public-url";
import SiteHeader from "@/components/layout/SiteHeader";
import PageJsonLd from "@/components/seo/PageJsonLd";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  buildMetadata,
  SITE_NAME,
} from "@/lib/seo";

const ABOUT_DESCRIPTION =
  "Tentang Arsip Pitaloka — pustaka digital karya Rieke Diah Pitaloka yang menghimpun arsip, dokumentasi, dan e-book dalam satu tempat.";

export const metadata: Metadata = buildMetadata({
  title: "About",
  description: ABOUT_DESCRIPTION,
  path: "/about",
  image: "/images/about-hero.jpg",
  keywords: [
    "tentang Pitaloka",
    "Rieke Diah Pitaloka",
    "biografi Rieke Diah Pitaloka",
    "Arsip Pitaloka",
  ],
});

/** Data terstruktur halaman: profil situs + breadcrumb. */
const ABOUT_JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: "About — Arsip Pitaloka",
    description: ABOUT_DESCRIPTION,
    url: absoluteUrl("/about"),
    mainEntity: {
      "@type": "Organization",
      name: SITE_NAME,
      url: absoluteUrl("/"),
      logo: absoluteUrl("/images/logo-pitaloka.png"),
    },
  },
  breadcrumbJsonLd([
    { name: "Beranda", path: "/" },
    { name: "About", path: "/about" },
  ]),
];

/** Poin-poin di samping judul hero (teks & tujuan mengikuti desain). */
const HIGHLIGHTS = [
  { label: "Kumpulan Buku Original", href: "/books" },
  { label: "Biografi Rieke Diah Pitaloka", href: "/books/category/biografi" },
  { label: "Media For Justice", href: "/news-and-views" },
  { label: "Bersatu Kita Bisa", href: "#cta" },
];

function portraitUrl(): string | null {
  try {
    return publicUrl("site/cta-portrait.jpg");
  } catch {
    return null; // Storage belum dikonfigurasi → profil tanpa foto.
  }
}

/**
 * Halaman `/about` — HTML sungguhan. Satu navbar (`SiteHeader`); tidak ada
 * lagi hero PDF yang menanam navbar di gambar.
 */
export default function AboutPage() {
  const portrait = portraitUrl();

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <PageJsonLd data={ABOUT_JSON_LD} />

      <PageHero
        title={
          <>
            Arsip, Dokumentasi &amp; E-Book
            <br />
            By PITALOKA
          </>
        }
        description="Sebuah wadah digital untuk Buku Langkah"
        aside={
          <ul className="space-y-2">
            {HIGHLIGHTS.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  className="group flex min-h-12 items-center gap-3 rounded-control border border-white/15 bg-white/5 px-4 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:border-white/40 hover:bg-white/15"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-maroon-dark">
                    <Check size={14} strokeWidth={3} aria-hidden />
                  </span>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        }
      />

      <AboutStats />

      {/* Profil */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
        <Reveal>
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            {portrait ? (
              <div className="relative aspect-[4/3] overflow-hidden rounded-panel shadow-pop lg:aspect-[4/5]">
                <Image
                  src={portrait}
                  alt="Rieke Diah Pitaloka"
                  fill
                  sizes="(min-width: 1024px) 45vw, 100vw"
                  className="object-cover object-[60%_25%]"
                />
              </div>
            ) : null}

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-maroon">Profil</p>
              <h2 className="font-heading mt-2 text-3xl font-bold leading-tight text-ink sm:text-4xl">
                Rieke Diah &ldquo;PITALOKA&rdquo;
              </h2>
              <p className="mt-5 text-base leading-relaxed text-ink-soft">
                Rieke Diah Pitaloka adalah seorang aktris, penulis, dan politikus
                Indonesia yang dikenal luas oleh publik melalui perannya di layar
                kaca sebelum akhirnya memusatkan kariernya secara penuh di parlemen.
              </p>
              <hr className="my-6 border-line" />
              <p className="text-base leading-relaxed text-ink-soft">
                Arsip Pitaloka menghimpun karya, dokumentasi, dan jejak gerakannya
                dalam satu pustaka digital: buku original, biografi, serta media
                for justice yang bisa dijelajahi kapan saja.
              </p>
              <div className="mt-8">
                <ButtonLink href="/books/category/biografi" size="lg">
                  Know Us More &gt;
                </ButtonLink>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <AboutCta />
      <Footer />
    </div>
  );
}
