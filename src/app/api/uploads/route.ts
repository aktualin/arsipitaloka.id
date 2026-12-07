import { auth } from "@/auth";
import {
  buildObjectKey,
  isStorageConfigured,
  putObject,
} from "@/lib/storage/supabase-s3";
import { rateLimit } from "@/lib/rate-limit";
import { sniffAudio, sniffImage } from "@/lib/storage/sniff";

/**
 * POST /api/uploads — unggah gambar/audio untuk konten yang dibuat USER.
 *
 * Berbeda dari `/api/admin/upload` (admin-only, PDF e-book tetap di disk
 * privat): endpoint ini boleh dipakai user biasa yang sudah login, dan
 * berkasnya disimpan di Supabase Storage.
 *
 * Jenis berkas ditentukan dari ISI-nya (`sniffImage`/`sniffAudio`), bukan
 * dari `file.type` kiriman klien yang bisa dipalsukan.
 *
 * Autentikasi dicek DI SINI, bukan di `proxy.ts` — matcher proxy hanya
 * mencakup `/api/admin/*`, jadi route ini tidak lewat gerbang itu.
 *
 * BATAS UKURAN. `experimental.proxyClientMaxBodySize` (512 MB) di
 * `next.config.ts` hanya berlaku untuk route di bawah matcher `proxy.ts`.
 * Route ini di luar matcher, jadi batas body-nya default (±10 MB) — karena
 * itu audio dibatasi 9 MB, bukan 20 MB. Lebih dari itu body ter-truncate dan
 * `formData()` gagal dengan pesan yang menyesatkan.
 */

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
};

const AUDIO_TYPES: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/webm": "weba",
};

const IMAGE_MAX = 5 * 1024 * 1024; // 5 MB
const AUDIO_MAX = 9 * 1024 * 1024; // 9 MB — lihat catatan di atas

type Kind = "image" | "audio";

function parseKind(value: unknown): Kind | null {
  const kind = String(value ?? "image").trim();
  return kind === "image" || kind === "audio" ? kind : null;
}

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return Response.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 },
    );
  }

  const budget = await rateLimit({
    scope: "upload",
    identity: userId,
    limit: 40,
    windowSec: 3600,
  });
  if (!budget.ok) {
    return Response.json(
      { error: "Terlalu banyak permintaan. Coba lagi sebentar lagi." },
      { status: 429, headers: { "Retry-After": String(budget.retryAfter) } },
    );
  }

  if (!isStorageConfigured()) {
    return Response.json(
      { error: "Penyimpanan berkas belum dikonfigurasi." },
      { status: 503 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json(
      { error: "Permintaan tidak valid." },
      { status: 400 },
    );
  }

  const kind = parseKind(form.get("kind"));
  if (!kind) {
    return Response.json(
      { error: "Jenis berkas tidak dikenal." },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Berkas tidak ditemukan." }, { status: 400 });
  }

  const allowed = kind === "image" ? IMAGE_TYPES : AUDIO_TYPES;
  const maxSize = kind === "image" ? IMAGE_MAX : AUDIO_MAX;

  if (file.size > maxSize) {
    return Response.json(
      { error: `Ukuran maksimal ${Math.round(maxSize / 1024 / 1024)} MB.` },
      { status: 413 },
    );
  }

  const ext = allowed[file.type];
  if (!ext) {
    return Response.json(
      {
        error:
          kind === "image"
            ? "Format gambar harus JPEG, PNG, WEBP, AVIF, atau GIF."
            : "Format audio harus MP3, M4A, OGG, WAV, atau WEBM.",
      },
      { status: 415 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  // Ukuran dicek ulang dari buffer: `file.size` berasal dari client dan body
  // bisa ter-truncate di tengah jalan.
  if (buffer.length > maxSize) {
    return Response.json(
      { error: `Ukuran maksimal ${Math.round(maxSize / 1024 / 1024)} MB.` },
      { status: 413 },
    );
  }

  // Percayai ISI berkas, bukan label dari klien: harus cocok dengan magic
  // bytes, dan ekstensi/Content-Type yang disimpan berasal dari hasil deteksi.
  const sniffed = kind === "image" ? sniffImage(buffer) : sniffAudio(buffer);
  if (!sniffed) {
    return Response.json(
      { error: "Isi berkas tidak cocok dengan format yang diizinkan." },
      { status: 415 },
    );
  }

  const key = buildObjectKey({ prefix: "petisi", userId, ext: sniffed.ext });

  try {
    const result = await putObject({
      key,
      body: buffer,
      contentType: sniffed.mime,
    });
    return Response.json({
      url: result.url,
      key: result.key,
      size: result.size,
      format: sniffed.ext.toUpperCase(),
    });
  } catch (error) {
    console.error("[api/uploads]", error);
    return Response.json(
      { error: "Gagal mengunggah berkas. Coba lagi." },
      { status: 502 },
    );
  }
}
