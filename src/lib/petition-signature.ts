import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Integritas tanda tangan petisi.
 *
 * CATATAN PENTING: syarat fitur menyebut "dienkripsi pakai sha256", tapi
 * sha256 adalah **hash**, bukan enkripsi — tidak bisa dibalik. Itu justru
 * yang dibutuhkan di sini: tujuannya bukan kerahasiaan, tapi supaya tanda
 * tangan **tidak bisa dipalsukan atau diubah tanpa terdeteksi**.
 *
 * Kerahasiaan goresan tanda tangan dijaga dengan cara lain: gambarnya
 * disimpan di kolom DB dan tidak pernah dikirim ke halaman publik.
 *
 * Dipakai HMAC-SHA256 (bukan sha256 polos) dengan `AUTH_SECRET` sebagai
 * kunci — sama seperti token unsubscribe di `src/lib/newsletter.ts`. Tanpa
 * kunci, siapa pun yang bisa menulis ke tabel juga bisa menghitung hash
 * yang cocok, dan hash-nya jadi tidak ada gunanya.
 */

export type SignaturePayload = {
  petitionId: string;
  userId: string;
  signerEmail: string;
  /** "" kalau tidak ada komentar. */
  comment: string;
  /** PNG data URL, "" kalau kosong. */
  signatureImage: string;
  /** Harus NILAI YANG SAMA dengan `createdAt` yang ditulis ke DB. */
  createdAtIso: string;
};

function secret(): string {
  return process.env.AUTH_SECRET || "arsip-pitaloka";
}

/**
 * Hash integritas: mengunci SIAPA, PETISI MANA, KAPAN, dan APA yang diteken.
 *
 * Pemisah `\u0000` (bukan `:`) karena email dan komentar bisa memuat `:` —
 * tanpa pemisah yang mustahil muncul di input, dua payload berbeda bisa
 * menghasilkan string yang sama.
 */
export function hashSignature(payload: SignaturePayload): string {
  return createHmac("sha256", secret())
    .update(
      [
        payload.petitionId,
        payload.userId,
        payload.signerEmail,
        payload.createdAtIso,
        payload.comment,
        payload.signatureImage,
      ].join("\u0000"),
    )
    .digest("hex");
}

/**
 * Verifikasi satu baris tanda tangan. Dipakai tabel admin & skrip audit.
 *
 * `timingSafeEqual` melempar kalau panjang buffer berbeda, jadi panjangnya
 * dicek lebih dulu (pola `src/lib/otp.ts`).
 */
export function verifySignature(
  payload: SignaturePayload,
  storedHash: string | null | undefined,
): boolean {
  const expected = Buffer.from(hashSignature(payload), "utf8");
  const given = Buffer.from(String(storedHash ?? ""), "utf8");
  if (expected.length !== given.length) return false;
  return timingSafeEqual(expected, given);
}

/** Batas ukuran PNG goresan tanda tangan (byte data URL). */
export const SIGNATURE_IMAGE_MAX_BYTES = 100 * 1024;

const PNG_DATA_URL_PREFIX = "data:image/png;base64,";

export type SignatureImageCheck =
  | { ok: true; value: string }
  | { ok: false; error: string; status: 400 | 413 | 415 };

/**
 * Validasi goresan tanda tangan dari kanvas.
 *
 * Hanya PNG data URL yang diterima — kanvas selalu menghasilkan itu, dan
 * membatasi formatnya menutup jalur mengirim URL eksternal atau SVG
 * (yang bisa memuat skrip).
 */
export function validateSignatureImage(raw: unknown): SignatureImageCheck {
  const value = String(raw ?? "").trim();

  if (!value) {
    return {
      ok: false,
      error: "Tanda tangan belum digambar.",
      status: 400,
    };
  }
  if (!value.startsWith(PNG_DATA_URL_PREFIX)) {
    return {
      ok: false,
      error: "Tanda tangan harus berupa gambar PNG dari kanvas.",
      status: 415,
    };
  }
  if (value.length > SIGNATURE_IMAGE_MAX_BYTES) {
    return {
      ok: false,
      error: "Gambar tanda tangan terlalu besar.",
      status: 413,
    };
  }
  // Base64 yang sah: hanya karakter base64 setelah prefix.
  const base64 = value.slice(PNG_DATA_URL_PREFIX.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    return {
      ok: false,
      error: "Tanda tangan tidak valid.",
      status: 400,
    };
  }

  return { ok: true, value };
}
