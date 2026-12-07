import type { NextConfig } from "next";

/**
 * Hostname publik Supabase Storage, diturunkan dari `SUPABASE_S3_ENDPOINT`
 * (`https://<ref>.storage.supabase.co/storage/v1/s3` → `<ref>.supabase.co`).
 *
 * Dipakai `next/image` untuk sampul petisi. Kalau host ini tidak terdaftar,
 * `<Image>` MELEMPAR error runtime (bukan warning) begitu ada petisi
 * bersampul — dan itu bisa lolos seluruh build.
 */
function supabaseImageHost(): string | null {
  // Coba dua sumber: endpoint S3 (server) lalu URL publik proyek. Di Vercel,
  // variabel yang tidak ada saat BUILD membuat host tidak terdaftar dan semua
  // gambar ditolak (INVALID_IMAGE_OPTIMIZE_REQUEST).
  for (const raw of [process.env.SUPABASE_S3_ENDPOINT, process.env.NEXT_PUBLIC_SUPABASE_URL]) {
    const value = raw?.trim();
    if (!value) continue;
    try {
      const ref = new URL(value).hostname.split(".")[0];
      if (ref) return `${ref}.supabase.co`;
    } catch {
      /* coba sumber berikutnya */
    }
  }
  return null;
}

const supabaseHost = supabaseImageHost();

const isProd = process.env.NODE_ENV === "production";

/**
 * Content-Security-Policy.
 *
 * Kompromi yang disengaja: `script-src` masih memuat `'unsafe-inline'`
 * karena Next.js App Router menyisipkan skrip inline (payload RSC, bootstrap)
 * dan halaman dibuat statis/ter-cache (`cacheComponents`), jadi nonce per
 * permintaan tidak tersedia. Yang tetap DITEGAKKAN: skrip hanya dari origin
 * sendiri (injeksi `<script src=https://evil>` diblokir), tanpa plugin
 * (`object-src`), tanpa `<base>` palsu, form hanya ke origin sendiri, dan
 * situs tidak bisa di-frame (anti-clickjacking). Pertahanan XSS utama tetap
 * sanitizer rich-text (`src/lib/sanitize-html.ts`) + React auto-escape.
 * Langkah lanjut: hash/SRI atau nonce lewat proxy → hapus `'unsafe-inline'`.
 *
 * Sumber eksternal yang diizinkan hanya yang benar-benar dipakai: embed
 * YouTube/TikTok (iframe), gambar Supabase Storage, thumbnail YouTube.
 * Midtrans memakai redirect biasa, jadi tidak perlu ada di sini.
 */
function contentSecurityPolicy(): string {
  const supabase = `https://${supabaseHost ?? "*.supabase.co"}`;
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(isProd ? [] : ["'unsafe-eval'"])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": [
      "'self'",
      "data:",
      "blob:",
      supabase,
      "https://i.ytimg.com",
      "https://img.youtube.com",
      "https://assets.negara.co.id",
    ],
    "font-src": ["'self'", "data:"],
    "media-src": ["'self'", supabase],
    "frame-src": [
      "https://www.youtube.com",
      "https://www.youtube-nocookie.com",
      "https://www.tiktok.com",
    ],
    "connect-src": [
      "'self'",
      supabase,
      ...(supabaseHost ? [`wss://${supabaseHost}`] : []),
      ...(isProd ? [] : ["ws://localhost:*", "http://localhost:*"]),
    ],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const parts = Object.entries(directives).map(
    ([name, values]) => `${name} ${values.filter(Boolean).join(" ")}`,
  );
  if (isProd) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Resource-Policy", value: "same-site" },
  // HSTS hanya bermakna lewat HTTPS; di dev (http) diabaikan browser.
  ...(isProd
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

/**
 * URL lama (bahasa Indonesia) → URL baru (bahasa Inggris), 308 permanen.
 *
 * 308 (bukan 301) menjaga method + body, jadi `POST /api/petisi/<slug>/sign`
 * dari klien lama tetap sampai. Query string ikut terbawa otomatis.
 * Urutan penting: aturan yang lebih spesifik harus di atas yang umum
 * (`/buku/kategori` sebelum `/buku/:path*`).
 *
 * Jangan dihapus: tautan lama ada di email yang sudah terkirim, indeks mesin
 * pencari, dan bookmark pengguna.
 */
const LEGACY_REDIRECTS: [string, string][] = [
  ["/buku/kategori/:slug", "/books/category/:slug"],
  ["/buku", "/books"],
  ["/buku/:path*", "/books/:path*"],
  ["/artikel/:path*", "/articles/:path*"],
  ["/dokumentasi/:path*", "/documentation/:path*"],
  ["/sosmed", "/social"],
  ["/sosmed/:path*", "/social/:path*"],
  ["/cari", "/search"],
  ["/keranjang", "/cart"],
  ["/kontak", "/contact"],
  ["/petisi/buat", "/petitions/new"],
  ["/petisi", "/petitions"],
  ["/petisi/:path*", "/petitions/:path*"],
  ["/akun/petisi", "/account/petitions"],
  ["/akun/profil", "/account/profile"],
  ["/akun", "/account"],
  ["/akun/:path*", "/account/:path*"],
  ["/admin/akun", "/admin/account"],
  ["/admin/petisi", "/admin/petitions"],
  ["/admin/petisi/:path*", "/admin/petitions/:path*"],
  ["/api/petisi", "/api/petitions"],
  ["/api/petisi/:path*", "/api/petitions/:path*"],
];

const nextConfig: NextConfig = {
  /* config options here */
  //_distDir bisa diganti lewat env supaya server uji (mock gateway) tidak
  // bentrok dengan dev server utama.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
    // Upload PDF e-book (maks 500 MB) lewat route di bawah matcher proxy.ts.
    // Default 10 MB membuat body ter-truncate → FormData gagal di-parse.
    proxyClientMaxBodySize: 512 * 1024 * 1024, // 512 MB
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  images: {
    remotePatterns: [
      // Thumbnail YouTube (disimpan dari field YouTube di admin).
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "img.youtube.com" },
      // Banner CTA (aset negara.co.id).
      { protocol: "https", hostname: "assets.negara.co.id" },
      // Sampul petisi (Supabase Storage, bucket publik).
      // Tanpa env saat build → jatuh ke wildcard, dibatasi ke path objek publik
      // supaya optimizer tidak dipakai sebagai proxy gambar sembarang.
      {
        protocol: "https" as const,
        hostname: supabaseHost ?? "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  async redirects() {
    return LEGACY_REDIRECTS.map(([source, destination]) => ({
      source,
      destination,
      permanent: true,
    }));
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
