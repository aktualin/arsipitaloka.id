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
  const endpoint = process.env.SUPABASE_S3_ENDPOINT?.trim();
  if (!endpoint) return null;
  try {
    const ref = new URL(endpoint).hostname.split(".")[0];
    return ref ? `${ref}.supabase.co` : null;
  } catch {
    return null;
  }
}

const supabaseHost = supabaseImageHost();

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
      ...(supabaseHost
        ? [{ protocol: "https" as const, hostname: supabaseHost }]
        : []),
    ],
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
