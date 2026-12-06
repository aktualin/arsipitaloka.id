import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

/**
 * robots.txt — mengizinkan mesin pencari mengindeks halaman publik, tapi
 * menutup area privat (admin, akun pembeli, keranjang) dan halaman auth.
 *
 * `Disallow` di sini deterrent, bukan keamanan: aturan sesungguhnya
 * ada di `src/proxy.ts` (JWT) dan guard server.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/admin/",
          "/account",
          "/cart",
          "/api/",
          "/login",
          "/register",
          "/forgot-password",
          "/search",
          // Halaman beraksi (wajib login); /petitions dan /petitions/<slug>
          // sengaja TETAP boleh diindeks.
          "/petitions/new",
        ],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
