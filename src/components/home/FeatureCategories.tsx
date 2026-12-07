import Link from "next/link";
import { cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/site-settings";
import CatalogIcon from "@/components/icons/CatalogIcon";
import Reveal from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/Section";

/**
 * Kartu "Petisi" di grid kategori beranda.
 *
 * Petisi SENGAJA tidak dibuat sebagai baris `Category` di database: tautannya
 * ke `/petitions`, bukan `/books/category/<slug>`, dan membuatnya jadi kategori
 * akan memunculkan kategori buku kosong di katalog serta ikut terhitung di
 * facet. Jadi kartunya disisipkan di sini saja.
 */
const PETITION_CARD = {
  href: "/petitions",
  label: "Petisi",
  icon: "Megaphone",
};

/** Kartu Petisi diletakkan tepat SETELAH kartu kategori ini. */
const PETITION_AFTER_SLUG = "e-book";

export default async function FeatureCategories() {
  "use cache";
  cacheTag("content");
  const [categories, settings] = await Promise.all([
    prisma.category.findMany({ orderBy: { order: "asc" } }),
    getSettings(),
  ]);

  type Card =
    | { kind: "category"; category: (typeof categories)[number] }
    | { kind: "petition"; category?: undefined };

  // Sisipkan kartu Petisi tepat setelah kategori "e-book"; kalau kategori itu
  // tidak ada, kartunya tetap muncul di akhir supaya tidak pernah hilang.
  const cards: Card[] = [];
  for (const category of categories) {
    cards.push({ kind: "category", category });
    if (category.slug === PETITION_AFTER_SLUG) cards.push({ kind: "petition" });
  }
  if (!cards.some((card) => card.kind === "petition")) {
    cards.push({ kind: "petition" });
  }

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <SectionHeading
        eyebrow={settings["home.categories.eyebrow"]}
        title={settings["home.categories.title"]}
        action={
          <ButtonLink href="/books" variant="secondary" size="md">
            {settings["home.categories.button"]}
          </ButtonLink>
        }
      />

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-7">
        {cards.map((card, index) => {
          const delay = Math.min(index * 40, 280);

          if (card.kind === "petition") {
            return (
              <li key="petisi">
                <Reveal delay={delay} className="h-full">
                  <Link
                    href={PETITION_CARD.href}
                    className="card-lift group flex h-full min-h-32 flex-col items-center justify-center gap-3 rounded-card border border-line bg-white px-3 py-6 shadow-card"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-maroon-100 text-maroon transition-colors duration-200 group-hover:bg-maroon group-hover:text-white">
                      <CatalogIcon name={PETITION_CARD.icon} size={22} strokeWidth={1.75} />
                    </span>
                    <span className="text-center text-sm font-semibold text-ink">{PETITION_CARD.label}</span>
                  </Link>
                </Reveal>
              </li>
            );
          }

          const category = card.category;
          if (category.highlight) {
            return (
              <li key={category.id}>
                <Reveal delay={delay} className="h-full">
                  <Link
                    href={`/books/category/${category.slug}`}
                    className="card-lift flex h-full min-h-32 flex-col items-center justify-center gap-2 rounded-card bg-maroon-dark px-3 py-6 text-center shadow-card"
                  >
                    <span className="text-xs font-black leading-tight text-yellow-400 sm:text-base">
                      #VIRAL
                      <br />
                      FOR
                      <br />
                      JUSTICE
                    </span>
                    <span className="text-sm font-semibold text-white">{category.name}</span>
                  </Link>
                </Reveal>
              </li>
            );
          }

          return (
            <li key={category.id}>
              <Reveal delay={delay} className="h-full">
                <Link
                  href={`/books/category/${category.slug}`}
                  className="card-lift group flex h-full min-h-32 flex-col items-center justify-center gap-3 rounded-card border border-line bg-white px-3 py-6 shadow-card"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-maroon-100 text-maroon transition-colors duration-200 group-hover:bg-maroon group-hover:text-white">
                    {category.icon ? (
                      <CatalogIcon name={category.icon} size={22} strokeWidth={1.75} />
                    ) : (
                      <span aria-hidden className="h-5 w-5 rounded-full bg-maroon/30" />
                    )}
                  </span>
                  <span className="text-center text-sm font-semibold text-ink">{category.name}</span>
                </Link>
              </Reveal>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
