import Footer from "@/components/home/Footer";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteNav from "@/components/layout/SiteNav";
import { buildMetadata } from "@/lib/seo";

/**
 * Metadata fallback untuk seluruh segmen `/books/**`.
 *
 * Halaman anak (`/books`, `/books/[tab]`, detail buku, kategori) selalu
 * menimpanya dengan metadata spesifik. Nilai di sini memastikan route baru
 * atau halaman 404 di dalam segmen ini tetap punya metadata SEO lengkap.
 */
export const metadata = buildMetadata({
  title: "Katalog Buku",
  description:
    "Katalog buku dan e-book karya Rieke Diah Pitaloka di Arsip Pitaloka — jelajahi semua kanal, kategori, dan judul.",
  path: "/books",
});

/**
 * Layout area katalog `/books/**`.
 *
 * Navbar situs dibuat sebagai HTML (`SiteNav` untuk desktop, `SiteHeader`
 * untuk mobile) — bukan bagian dari gambar hero, supaya logo Pitaloka tetap
 * tajam dan tautannya bisa difokus. Karena itu gambar hero katalog
 * (`books-hero-body.jpg`) sudah dipotong tanpa band navbar.
 *
 * Layout ini juga menyediakan `Footer` yang konsisten untuk SEMUA route
 * `/books`.
 */
export default function BukuLayout({ children }: LayoutProps<"/books">) {
  return (
    <>
      <SiteHeader />
      <SiteNav />
      {children}
      <Footer />
    </>
  );
}
