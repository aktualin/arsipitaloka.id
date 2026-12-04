/**
 * Helper URL publik Supabase Storage — TANPA `node:crypto`.
 *
 * Dipisah dari `supabase-s3.ts` (yang menandatangani permintaan dan karena
 * itu mengimpor `node:crypto`) supaya modul yang dipakai luas — mis.
 * `src/lib/sanitize-html.ts` — tidak ikut menarik modul Node ke bundle
 * kalau suatu saat dipakai dari Client Component.
 */

/**
 * Hostname untuk URL publik objek.
 *
 * `SUPABASE_S3_ENDPOINT` berbentuk
 * `https://<ref>.storage.supabase.co/storage/v1/s3`, sedangkan objeknya
 * dilayani dari `https://<ref>.supabase.co/...`. Ref diambil dari hostname,
 * bukan ditulis literal, supaya ikut berubah kalau project Supabase diganti.
 */
export function storagePublicHost(): string | null {
  const endpoint = process.env.SUPABASE_S3_ENDPOINT?.trim();
  if (!endpoint) return null;
  try {
    const ref = new URL(endpoint).hostname.split(".")[0];
    return ref ? `${ref}.supabase.co` : null;
  } catch {
    return null;
  }
}

/** Nama bucket. */
export function storageBucket(): string | null {
  return process.env.SUPABASE_S3_BUCKET?.trim() || null;
}

/** URL publik sebuah objek di bucket. */
export function publicUrl(key: string): string {
  const host = storagePublicHost();
  const bucket = storageBucket();
  if (!host || !bucket) {
    throw new Error("Supabase Storage belum dikonfigurasi.");
  }
  const path = key.split("/").map(encodeURIComponent).join("/");
  return `https://${host}/storage/v1/object/public/${bucket}/${path}`;
}

/**
 * True kalau URL berasal dari storage kita sendiri, atau path unggahan lokal
 * (`/uploads/...` dari `/api/admin/upload`).
 *
 * Dipakai untuk membatasi `src` media di dalam rich-text: tanpa ini, isi
 * petisi bisa dipakai menarik berkas dari host sembarangan, dan URL pihak
 * ketiga di dalam konten kita juga membocorkan pembaca ke host itu.
 */
export function isTrustedMediaUrl(value: string | null | undefined): boolean {
  const url = String(value ?? "").trim();
  if (!url) return false;
  if (url.startsWith("/uploads/")) return true;

  const host = storagePublicHost();
  if (!host) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === host;
  } catch {
    return false;
  }
}
