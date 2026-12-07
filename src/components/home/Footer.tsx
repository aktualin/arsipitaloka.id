import Image from "next/image";
import Link from "next/link";
import { cacheTag } from "next/cache";
import SearchBar from "@/components/search/SearchBar";
import NewsletterForm from "@/components/home/NewsletterForm";
import { getSettings } from "@/lib/site-settings";
import { getSiteTabs } from "@/lib/site-tabs";

function toList(value: string): string[] {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default async function Footer() {
  "use cache";
  cacheTag("content");
  const [settings, tabs] = await Promise.all([getSettings(), Promise.resolve(getSiteTabs())]);

  // Tautan "Browse" diarahkan ke tab katalog yang namanya cocok.
  const slugByLabel = new Map(
    tabs.map((tab) => [tab.label.toLowerCase().replace(/[^a-z0-9]/g, ""), tab.slug]),
  );

  /**
   * Tujuan yang BUKAN tab `/books/<slug>`.
   *
   * Tanpa ini, label yang tidak cocok dengan `SITE_TABS` dirender sebagai
   * teks biasa (bukan tautan) — itu yang akan terjadi pada "Petisi", karena
   * petisi punya URL sendiri dan sengaja tidak dimasukkan ke `SITE_TABS`.
   */
  const extraHrefByLabel = new Map<string, string>([
    ["petisi", "/petitions"],
  ]);

  /** Tautan kolom Platform yang punya halaman nyata (selebihnya teks biasa). */
  const platformHrefByLabel = new Map<string, string>([
    ["about", "/about"],
    ["tentangkami", "/about"],
    ["kontak", "/contact"],
    ["contact", "/contact"],
    ["petisi", "/petitions"],
  ]);

  const browseLinks = toList(settings["footer.browse.links"]);
  const platformLinks = toList(settings["footer.platform.links"]);

  const logo = settings["company.logoUrl"] || "/images/logo-pitaloka.png";

  return (
    <footer className="bg-maroon-dark text-white">
      <div className="mx-auto w-full max-w-7xl px-4 pb-6 pt-14 sm:px-6 lg:px-8 lg:pt-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-12 md:gap-x-8">
          {/* Merek + pencarian */}
          <div className="col-span-2 md:col-span-4">
            <Link href="/" aria-label="Pitaloka — Beranda" className="inline-block">
              <Image
                src={logo}
                alt="Pitaloka"
                width={600}
                height={220}
                className="h-14 w-auto"
                unoptimized={logo.startsWith("data:")}
              />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">
              {settings["company.description"]}
            </p>
            <div className="mt-6 w-full max-w-xs">
              <p className="mb-2 text-sm font-semibold text-white">Cari Buku</p>
              <SearchBar
                size="md"
                placeholder="Cari judul atau penulis…"
                withSuggestions
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <p className="text-sm font-semibold text-white">{settings["footer.browse.title"]}</p>
            <ul className="mt-4 space-y-1 text-sm text-white/70">
              {browseLinks.map((l) => {
                const key = l.toLowerCase().replace(/[^a-z0-9]/g, "");
                const slug = slugByLabel.get(key);
                const href = slug ? `/books/${slug}` : extraHrefByLabel.get(key);
                return (
                  <li key={l}>
                    {href ? (
                      <Link
                        href={href}
                        className="flex min-h-11 items-center transition-colors hover:text-white md:min-h-9"
                      >
                        {l}
                      </Link>
                    ) : (
                      <span className="flex min-h-9 items-center text-white/50">{l}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="md:col-span-2">
            <p className="text-sm font-semibold text-white">{settings["footer.platform.title"]}</p>
            <ul className="mt-4 space-y-1 text-sm text-white/70">
              {platformLinks.map((l) => {
                const href = platformHrefByLabel.get(l.toLowerCase().replace(/[^a-z0-9]/g, ""));
                return (
                  <li key={l}>
                    {href ? (
                      <Link
                        href={href}
                        className="flex min-h-11 items-center transition-colors hover:text-white md:min-h-9"
                      >
                        {l}
                      </Link>
                    ) : (
                      <span className="flex min-h-9 items-center text-white/50">{l}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Newsletter */}
          <div className="col-span-2 md:col-span-4">
            <p className="mb-3 text-sm font-semibold text-white">Dapatkan kabar terbaru</p>
            <NewsletterForm
              placeholder={settings["footer.subscribe.placeholder"]}
              buttonLabel={settings["footer.subscribe.button"]}
              consentText={settings["footer.subscribe.text"]}
            />
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/15 pt-6 text-xs text-white/60 md:flex-row">
          <span>{settings["company.copyright"]}</span>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-1">
            <span>{settings["footer.legal.privacy"]}</span>
            <span>{settings["footer.legal.terms"]}</span>
            <span>{settings["footer.legal.cookies"]}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
