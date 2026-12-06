import path from "node:path";
import { deleteObject, listObjects, publicUrl } from "@/lib/storage/supabase-s3";

/**
 * Berkas media gambar di Supabase Storage.
 *
 * Gambar unggahan admin disimpan di bucket (prefix `uploads/`), begitu juga
 * gambar konten hasil migrasi (`content/`, `seed/`). PDF e-book TIDAK ada di
 * sini — tetap di `storage/private` karena bucket ini baca-publik, sedangkan
 * e-book hanya boleh dibuka lewat `/api/read` & `/api/download`.
 *
 * Halaman `/admin/media` memakai daftar ini supaya admin bisa tahu berkas apa
 * yang sudah diunggah dan membersihkannya kalau tidak dipakai lagi.
 */

export type MediaFile = {
  /** Key objek di bucket, mis. "uploads/2026/01/<uuid>.jpg". */
  relPath: string;
  /** URL publik Supabase. */
  url: string;
  name: string;
  /** Ukuran berkas dalam byte. */
  size: number;
  /** Tanggal unggah / ubah terakhir. */
  modifiedAt: Date;
  kind: "image" | "document" | "other";
};

/** Prefix bucket yang dikelola dari /admin/media. */
export const MEDIA_PREFIXES = ["uploads/", "content/", "seed/"] as const;

const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".svg"]);
const DOCUMENT_EXT = new Set([".pdf", ".epub", ".doc", ".docx", ".zip"]);

function kindOf(fileName: string): MediaFile["kind"] {
  const ext = path.extname(fileName).toLowerCase();
  if (IMAGE_EXT.has(ext)) return "image";
  if (DOCUMENT_EXT.has(ext)) return "document";
  return "other";
}

/** Daftar seluruh objek di prefix media, yang terbaru dulu. */
export async function listUploads(): Promise<MediaFile[]> {
  const lists = await Promise.all(MEDIA_PREFIXES.map((p) => listObjects(p)));
  const out: MediaFile[] = lists.flat().map((o) => ({
    relPath: o.key,
    url: publicUrl(o.key),
    name: o.key.split("/").pop() ?? o.key,
    size: o.size,
    modifiedAt: o.lastModified,
    kind: kindOf(o.key),
  }));
  out.sort((a, b) => b.modifiedAt.getTime() - a.modifiedAt.getTime());
  return out;
}

/**
 * Hapus satu objek media.
 *
 * `relPath` datang dari browser, jadi dibatasi ke prefix media saja — key
 * tanda tangan petisi atau unggahan user tidak bisa dihapus dari sini.
 */
export async function deleteUpload(relPath: string): Promise<boolean> {
  if (relPath.includes("..")) return false;
  if (!MEDIA_PREFIXES.some((p) => relPath.startsWith(p))) return false;
  return deleteObject(relPath);
}

/** Ukuran berkas dalam format yang enak dibaca. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
