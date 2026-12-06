import { absoluteUrl, metaDescription, SITE_NAME } from "@/lib/seo";
import { siteUrl } from "@/lib/site-url";
import { plainTextFromHtml } from "@/lib/petition-body";

/**
 * Metadata & structured data petisi.
 *
 * Tidak ada `schema.org/Petition`, jadi dipakai **`Article`** — tipe yang
 * sudah dipahami proyek ini (`articleJsonLd`) dan benar secara deskriptif:
 * tulisan dengan judul, penulis, dan tanggal terbit. Kandidat lain tidak
 * cocok (`Claim`/`ClaimReview` untuk fact-check, `Event` salah semantik,
 * `CreativeWork` terlalu kabur).
 *
 * Jumlah tanda tangan dibawa lewat `interactionStatistic` +
 * `EndorseAction` — properti schema.org yang sah, jadi angkanya punya makna
 * bagi mesin pencari, bukan sekadar teks.
 */

export type PetitionSeoInput = {
  slug: string;
  title: string;
  excerpt: string | null;
  body: string | null;
  coverUrl: string | null;
  decisionMaker: string;
  signatureCount: number;
  goal: number;
  publishedAt: Date | null;
  updatedAt: Date;
  authorName: string;
};

/** Deskripsi meta: ringkasan kalau ada, kalau tidak dari isi petisi. */
export function petitionDescription(petition: {
  excerpt: string | null;
  body: string | null;
  decisionMaker: string;
}): string {
  const source =
    petition.excerpt?.trim() ||
    plainTextFromHtml(petition.body ?? "") ||
    `Petisi kepada ${petition.decisionMaker}.`;
  return metaDescription(source);
}

export function petitionJsonLd(petition: PetitionSeoInput) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: petition.title,
    description: petitionDescription(petition),
    inLanguage: "id-ID",
    ...(petition.publishedAt
      ? { datePublished: petition.publishedAt.toISOString() }
      : {}),
    dateModified: petition.updatedAt.toISOString(),
    author: { "@type": "Person", name: petition.authorName },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: siteUrl(),
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": absoluteUrl(`/petitions/${petition.slug}`),
    },
    ...(petition.coverUrl ? { image: petition.coverUrl } : {}),
    about: petition.decisionMaker,
    interactionStatistic: {
      "@type": "InteractionCounter",
      interactionType: "https://schema.org/EndorseAction",
      userInteractionCount: petition.signatureCount,
    },
  };
}
