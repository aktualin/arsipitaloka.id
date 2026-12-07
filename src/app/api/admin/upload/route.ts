import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { requireAdmin } from "@/lib/admin/require-admin";
import { parsePdfMeta } from "@/lib/pdf-meta";
import { isStorageConfigured, putObject } from "@/lib/storage/supabase-s3";
import { sniffImage, sniffPdf } from "@/lib/storage/sniff";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const IMAGE_MAX = 5 * 1024 * 1024; // 5 MB
const PDF_MAX = 500 * 1024 * 1024; // 500 MB

/**
 * POST /api/admin/upload — unggah sampul (image) atau file e-book (PDF).
 *
 * Gambar disimpan di Supabase Storage (`uploads/<yyyy>/<mm>/<uuid>.<ext>`),
 * bukan di folder project.
 * PDF disimpan di `storage/private` (TIDAK ikut dilayani Next.js) supaya
 * halamannya hanya bisa diakses lewat route download yang memverifikasi
 * hak akses pembeli.
 *
 * Balasan memuat metadata file supaya form admin bisa mengisi kolom
 * otomatis (format, ukuran, jumlah kata, jumlah halaman).
 */
export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Permintaan tidak valid" }, { status: 400 });
  }
  const file = form.get("file");
  const rawKind = String(form.get("kind") ?? "image");
  // "file" dipakai field e-book (PDF) oleh komponen upload.
  const kind = rawKind === "pdf" || rawKind === "file" ? "pdf" : "image";

  if (!(file instanceof File)) {
    return Response.json({ error: "File tidak ditemukan" }, { status: 400 });
  }

  const maxSize = kind === "pdf" ? PDF_MAX : IMAGE_MAX;
  if (file.size > maxSize) {
    return Response.json(
      { error: `Ukuran maksimal ${Math.round(maxSize / 1024 / 1024)} MB` },
      { status: 413 },
    );
  }

  if (kind === "image" && !IMAGE_TYPES.includes(file.type)) {
    return Response.json(
      { error: "Format gambar harus JPEG, PNG, WEBP, atau AVIF" },
      { status: 415 },
    );
  }
  if (kind === "pdf" && file.type !== "application/pdf") {
    return Response.json(
      { error: "File e-book harus PDF" },
      { status: 415 },
    );
  }

  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const buffer = Buffer.from(await file.arrayBuffer());

  // Jenis berkas ditentukan dari ISI (magic bytes), bukan `file.type` dari
  // klien — header itu bisa dipalsukan.
  let ext: string;
  let contentType: string;
  if (kind === "pdf") {
    if (!sniffPdf(buffer)) {
      return Response.json({ error: "Isi berkas bukan PDF yang valid" }, { status: 415 });
    }
    ext = ".pdf";
    contentType = "application/pdf";
  } else {
    const sniffed = sniffImage(buffer);
    if (!sniffed) {
      return Response.json(
        { error: "Isi berkas bukan gambar JPEG, PNG, WEBP, atau AVIF yang valid" },
        { status: 415 },
      );
    }
    ext = `.${sniffed.ext}`;
    contentType = sniffed.mime;
  }
  const filename = `${randomUUID()}${ext}`;

  let url: string;
  if (kind === "pdf") {
    const dir = path.join(process.cwd(), "storage", "private", year, month);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, filename), buffer);
    url = `/files/${year}/${month}/${filename}`;
  } else {
    if (!isStorageConfigured()) {
      return Response.json(
        { error: "Penyimpanan gambar (Supabase) belum dikonfigurasi" },
        { status: 503 },
      );
    }
    const uploaded = await putObject({
      key: `uploads/${year}/${month}/${filename}`,
      body: buffer,
      contentType,
    });
    url = uploaded.url;
  }

  if (kind === "pdf") {
    const meta = parsePdfMeta(buffer);
    return Response.json({
      url,
      size: buffer.length,
      format: "PDF",
      words: meta.words,
      pages: meta.pages,
    });
  }

  return Response.json({
    url,
    size: buffer.length,
    format: ext.replace(".", "").toUpperCase(),
  });
}
