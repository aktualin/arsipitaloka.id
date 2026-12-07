import { Home } from "lucide-react";
import Footer from "@/components/home/Footer";
import SiteHeader from "@/components/layout/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";
import { buildMetadata } from "@/lib/seo";

/** Halaman 404 tidak pernah diindeks. */
export const metadata = buildMetadata({
  title: "Halaman Tidak Ditemukan",
  description:
    "Halaman yang Anda cari tidak ditemukan. Kembali ke beranda Arsip Pitaloka.",
  noIndex: true,
});

/**
 * 404 — HTML sungguhan (bukan lagi render PDF dengan navbar tertanam).
 * Satu navbar: `SiteHeader`. Teks mengikuti desain: "Oops!", "404 ERROR",
 * "We can't find the page you're looking for.", "GO TO HOME PAGE".
 */
export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />

      <main className="relative isolate flex flex-1 items-center justify-center overflow-hidden bg-maroon-dark px-4 py-20 text-center text-white sm:py-28">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(55% 70% at 50% 35%, color-mix(in srgb, var(--color-maroon) 80%, transparent) 0%, transparent 70%)",
          }}
        />

        <div className="mx-auto w-full max-w-2xl">
          <p className="font-heading text-3xl font-semibold text-white/90 sm:text-5xl">Oops!</p>

          <h1 className="relative mt-2" aria-label="404 Error">
            <span
              aria-hidden
              className="font-heading block text-[7.5rem] font-black leading-none tracking-tight text-white sm:text-[11rem]"
            >
              404
            </span>
            <span
              aria-hidden
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-6 rounded-md bg-maroon px-4 py-1 font-heading text-lg font-extrabold tracking-[0.2em] text-white shadow-pop ring-4 ring-white sm:text-2xl"
            >
              ERROR
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-md text-lg text-white/85 sm:text-xl">
            We can&rsquo;t find the page you&rsquo;re looking for.
          </p>

          <div className="mt-9 flex justify-center">
            <ButtonLink
              href="/"
              size="lg"
              className="bg-white !text-maroon-dark uppercase tracking-wide hover:!bg-maroon-100"
            >
              <Home size={18} aria-hidden />
              Go to home page
            </ButtonLink>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
