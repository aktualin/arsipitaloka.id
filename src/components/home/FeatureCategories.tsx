import Link from "next/link";
import { cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/site-settings";
import CatalogIcon from "@/components/icons/CatalogIcon";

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
    <section className="mx-auto w-full max-w-6xl px-6 py-16 md:px-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-maroon">
            {settings["home.categories.eyebrow"]}
          </p>
          <h2 className="font-heading mt-1 text-2xl font-bold text-black md:text-3xl">
            {settings["home.categories.title"]}
          </h2>
        </div>
        <Link
          href="/books"
          className="rounded-full bg-maroon-dark px-5 py-2 text-sm font-medium text-white"
        >
          {settings["home.categories.button"]}
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-7">
        {cards.map((card) => {
          if (card.kind === "petition") {
            return (
              <Link
                key="petisi"
                href={PETITION_CARD.href}
                className="flex flex-col items-center justify-center gap-3 rounded-xl bg-neutral-50 py-8 transition hover:bg-neutral-100"
              >
                <CatalogIcon
                  name={PETITION_CARD.icon}
                  size={28}
                  className="text-maroon-dark"
                  strokeWidth={1.5}
                />
                <span className="text-sm font-medium text-black">
                  {PETITION_CARD.label}
                </span>
              </Link>
            );
          }

          const category = card.category;
          if (category.highlight) {
            return (
              <Link
                key={category.id}
                href={`/books/category/${category.slug}`}
                className="flex flex-col items-center justify-center gap-2 rounded-xl bg-maroon-dark py-6 text-center transition hover:opacity-90 sm:py-8"
              >
                <span className="text-[11px] font-black leading-tight text-yellow-400 sm:text-lg">
                  #VIRAL
                  <br />
                  FOR
                  <br />
                  JUSTICE
                </span>
                <span className="text-xs font-medium text-white sm:text-sm">
                  {category.name}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={category.id}
              href={`/books/category/${category.slug}`}
              className="flex flex-col items-center justify-center gap-3 rounded-xl bg-neutral-50 py-8 transition hover:bg-neutral-100"
            >
              {category.icon ? (
                <CatalogIcon
                  name={category.icon}
                  size={28}
                  className="text-maroon-dark"
                  strokeWidth={1.5}
                />
              ) : (
                <span className="h-7 w-7 rounded-full bg-neutral-200" />
              )}
              <span className="text-sm font-medium text-black">
                {category.name}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
