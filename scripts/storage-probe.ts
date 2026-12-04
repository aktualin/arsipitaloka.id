import "dotenv/config";
import {
  buildObjectKey,
  deleteObject,
  isStorageConfigured,
  putObject,
  storagePublicHost,
} from "@/lib/storage/supabase-s3";

/**
 * Cek koneksi & tanda tangan SigV4 ke Supabase Storage.
 *
 * Mengunggah satu PNG 1×1 ke prefix `_probe/`, membacanya kembali lewat URL
 * publik, membandingkan byte-nya, lalu menghapusnya. Dipakai untuk
 * memastikan `SUPABASE_S3_*` benar sebelum menyalahkan kode aplikasi.
 *
 * Jalankan: npm run probe:storage
 */

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==",
  "base64",
);

function log(step: string, ok: boolean, detail = "") {
  console.log(`${ok ? "✓" : "✗"} ${step}${detail ? ` — ${detail}` : ""}`);
  if (!ok) process.exitCode = 1;
}

async function main() {
  console.log("=== Probe Supabase Storage ===\n");

  if (!isStorageConfigured()) {
    log("Konfigurasi SUPABASE_S3_*", false, "belum lengkap di .env");
    return;
  }
  log("Konfigurasi SUPABASE_S3_*", true, `host publik ${storagePublicHost()}`);

  const key = buildObjectKey({ prefix: "_probe", userId: "probe", ext: "png" });
  let url = "";

  try {
    const result = await putObject({
      key,
      body: PNG_1X1,
      contentType: "image/png",
    });
    url = result.url;
    log("Unggah (PutObject + SigV4)", true, `${result.size} byte`);
  } catch (error) {
    log("Unggah (PutObject + SigV4)", false, (error as Error).message);
    return;
  }

  const res = await fetch(url);
  log(
    "Baca lewat URL publik",
    res.ok,
    `HTTP ${res.status} ${res.headers.get("content-type") ?? ""}`,
  );

  if (res.ok) {
    const bytes = Buffer.from(await res.arrayBuffer());
    log("Byte identik dengan yang diunggah", bytes.equals(PNG_1X1));
  }

  const removed = await deleteObject(key);
  log("Hapus objek uji", removed);

  if (removed) {
    // Cache-bust: URL publik Supabase dilayani lewat CDN Cloudflare, dan
    // objek yang baru dihapus masih dibalas 200 dari cache. Query string
    // membuat CDN melewati cache (cf-cache-status: BYPASS).
    const after = await fetch(`${url}?cb=${Date.now()}`);
    log(
      "Objek sudah hilang",
      after.status === 400 || after.status === 404,
      `HTTP ${after.status}`,
    );
  }

  console.log(`\nURL uji: ${url}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
