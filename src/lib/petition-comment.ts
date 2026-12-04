/**
 * Validasi komentar ("alasan menandatangani") pada tanda tangan petisi.
 *
 * Berkas ini dipakai DUA SISI — komponen client untuk penghitung hidup, dan
 * route handler untuk validasi sungguhan. Karena itu tidak boleh ada import
 * server (Prisma, node:*) di sini: kalau hitungannya beda antara client dan
 * server, user terjebak di form yang terlihat valid tapi ditolak.
 */

/** Batas bawaan: 150 karakter (bisa diubah lewat `petisi.comment.maxChars`). */
export const COMMENT_MAX = 150;

/**
 * Segmenter grafem — dibuat sekali.
 *
 * `Intl.Segmenter` ada di Node 18+ dan semua browser modern; spread code
 * point hanya jaring pengaman.
 */
const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter("id", { granularity: "grapheme" })
    : null;

/**
 * Panjang yang DILIHAT MANUSIA, bukan unit UTF-16.
 *
 * `"👩‍👩‍👧‍👦".length` = 11 dan `[..."👩‍👩‍👧‍👦"].length` = 4, padahal user melihat
 * satu karakter. Karena syarat fitur menyebut emoji secara eksplisit,
 * hitungannya harus per grafem.
 */
export function commentLength(value: string): number {
  if (!value) return 0;
  const text = value.normalize("NFC");
  if (segmenter) return [...segmenter.segment(text)].length;
  return [...text].length;
}

/**
 * Rapikan komentar: buang karakter kontrol, rapatkan baris kosong berlebih,
 * lalu trim. Tanpa ini, daftar "Alasan menandatangani" bisa dipakai merusak
 * tata letak dengan puluhan newline.
 */
export function normalizeComment(raw: unknown): string {
  return String(raw ?? "")
    .replace(/\r\n?/g, "\n")
    // Karakter kontrol & zero-width, kecuali newline dan tab.
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f​-‍﻿]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type CommentCheck =
  | { ok: true; value: string }
  | { ok: false; error: string };

/**
 * Validasi komentar. Komentar kosong SAH (tanda tangan tanpa alasan boleh),
 * jadi yang ditolak hanya yang kelewat panjang.
 */
export function validateComment(
  raw: unknown,
  max: number = COMMENT_MAX,
): CommentCheck {
  const value = normalizeComment(raw);
  if (commentLength(value) > max) {
    return { ok: false, error: `Alasan maksimal ${max} karakter.` };
  }
  return { ok: true, value };
}
