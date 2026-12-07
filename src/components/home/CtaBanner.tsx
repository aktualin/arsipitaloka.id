import Image from "next/image";
import { cacheTag } from "next/cache";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import Reveal from "@/components/ui/Reveal";
import { getSettings } from "@/lib/site-settings";
import { publicUrl } from "@/lib/storage/public-url";

/**
 * Banner ajakan membaca biografi — HTML sungguhan (bukan render PDF).
 *
 * Panel maroon-dark berisi teks di kiri dan foto di kanan yang menyatu lewat
 * gradien. Teks/tombol/foto dikelola dari `/admin/profile` → "Halaman Utama".
 */
function ctaImage(setting: string): string | null {
  if (setting.trim()) return setting.trim();
  try {
    return publicUrl("site/cta-portrait.jpg");
  } catch {
    return null;
  }
}

export default async function CtaBanner() {
  "use cache";
  cacheTag("content");
  const settings = await getSettings();
  const image = ctaImage(settings["home.cta.image"] ?? "");

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <Reveal>
        <div className="relative isolate grid overflow-hidden rounded-panel bg-maroon-dark text-white shadow-pop md:grid-cols-2">
          <div className="relative z-10 flex flex-col justify-center px-6 py-12 sm:px-10 md:py-16 lg:px-14">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/70">
              {settings["home.cta.eyebrow"]}
            </p>
            <h2 className="font-heading mt-3 text-balance text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">
              {settings["home.cta.title"]}
            </h2>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-white/80 sm:text-lg">
              {settings["home.cta.body"]}
            </p>
            <div className="mt-8">
              <ButtonLink
                href="/about"
                size="lg"
                className="bg-white !text-maroon-dark hover:!bg-maroon-100"
              >
                {settings["home.cta.button"]}
                <ArrowRight size={18} aria-hidden />
              </ButtonLink>
            </div>
          </div>

          {image ? (
            <div className="relative min-h-72 md:min-h-full">
              <Image
                src={image}
                alt="Rieke Diah Pitaloka"
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-cover object-[60%_25%]"
              />
              {/* Gradien menyatukan foto dengan panel teks. */}
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-maroon-dark via-maroon-dark/20 to-transparent md:bg-gradient-to-r md:from-maroon-dark md:via-maroon-dark/10"
              />
            </div>
          ) : null}
        </div>
      </Reveal>
    </section>
  );
}
