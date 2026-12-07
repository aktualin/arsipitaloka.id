import Image from "next/image";
import Link from "next/link";
import { cacheTag } from "next/cache";
import { ArrowRight, BookOpen, Newspaper, Megaphone } from "lucide-react";
import SearchBar from "@/components/search/SearchBar";
import { getSettings } from "@/lib/site-settings";
import { publicUrl } from "@/lib/storage/public-url";

/**
 * Hero beranda — HTML sungguhan (bukan render PDF).
 *
 * Latar maroon-dark dengan sorotan lembut, teks di kiri, dan satu foto
 * perpustakaan di kanan (potongan tanpa teks dari foto desain, disimpan di
 * Supabase Storage). Judul/subjudul/foto bisa diubah dari
 * `/admin/profile` → "Halaman Utama".
 *
 * `"use cache"` — datanya hanya `SiteSetting`, jadi beranda tetap statis.
 */
const QUICK_LINKS = [
  { href: "/books", label: "Katalog Buku", icon: BookOpen },
  { href: "/news-and-views", label: "Berita & Video", icon: Newspaper },
  { href: "/petitions", label: "Petisi", icon: Megaphone },
];

function heroImage(setting: string): string | null {
  if (setting.trim()) return setting.trim();
  try {
    return publicUrl("site/hero-reading.jpg");
  } catch {
    return null; // Storage belum dikonfigurasi → hero tanpa foto.
  }
}

export default async function Hero() {
  "use cache";
  cacheTag("content");
  const settings = await getSettings();
  const image = heroImage(settings["home.hero.image"] ?? "");

  return (
    <section className="relative isolate overflow-hidden bg-maroon-dark text-white">
      {/* Sorotan lembut — hanya gradien dari warna maroon yang sama. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60% 80% at 85% 20%, color-mix(in srgb, var(--color-maroon) 70%, transparent) 0%, transparent 60%), radial-gradient(40% 50% at 0% 100%, color-mix(in srgb, var(--color-maroon) 55%, transparent) 0%, transparent 70%)",
        }}
      />

      <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
        <div className="lg:col-span-7">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-sm font-medium text-white/90 backdrop-blur-sm">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-white" />
            {settings["home.hero.eyebrow"]}
          </p>

          <h1 className="font-heading mt-6 text-balance text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            {settings["home.hero.title"]}
          </h1>

          <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/80">
            {settings["home.hero.subtitle"]}
          </p>

          <div className="mt-8 max-w-xl">
            <SearchBar
              size="lg"
              placeholder="Cari judul atau penulis buku…"
              className="w-full"
            />
          </div>

          <ul className="mt-7 flex flex-wrap gap-2.5">
            {QUICK_LINKS.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="group inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:border-white/50 hover:bg-white/20"
                >
                  <Icon size={16} aria-hidden />
                  {label}
                  <ArrowRight
                    size={14}
                    aria-hidden
                    className="-ml-0.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {image ? (
          <div className="relative hidden lg:col-span-5 lg:block">
            <div className="relative aspect-[4/5] overflow-hidden rounded-panel shadow-pop ring-1 ring-white/15">
              <Image
                src={image}
                alt="Pembaca di perpustakaan dengan jendela kaca menghadap taman"
                fill
                priority
                sizes="(min-width: 1024px) 40vw, 0px"
                className="object-cover object-[50%_72%]"
              />
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-maroon-dark/50 via-transparent to-transparent"
              />
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
