import { randomInt } from "node:crypto";
import { slugify } from "@/lib/slug";

/**
 * Slug petisi: judul + 6 angka acak.
 *
 * Contoh: "dandi-ramdani-adalah-seorang-raja-248368".
 *
 * Angkanya dari CSPRNG (`randomInt`), bukan `Math.random()` — slug ikut jadi
 * bagian URL publik, dan slug yang bisa diramalkan memudahkan orang menebak
 * URL petisi yang belum tayang.
 */

/** Panjang maksimal bagian judul di dalam slug (sebelum angka). */
const TITLE_MAX = 70;

/** Angka acak 6 digit (100000–999999) sebagai pembeda slug. */
export function petitionSlugSuffix(): string {
  return String(randomInt(100_000, 1_000_000));
}

/** Satu kandidat slug dari judul. */
export function petitionSlug(title: string): string {
  const base =
    slugify(title).slice(0, TITLE_MAX).replace(/-+$/g, "") || "petisi";
  return `${base}-${petitionSlugSuffix()}`;
}

/**
 * Slug petisi yang dijamin unik.
 *
 * Coba beberapa kandidat acak dulu (peluang bentrok 1/900.000 per percobaan);
 * kalau tetap bentrok, tambahkan `-2`, `-3`, dst di belakang kandidat
 * terakhir — tetap dicek ke DB lewat `isTaken`, bukan hanya ke kandidat yang
 * sudah dicoba di memori.
 */
export async function uniquePetitionSlug(
  title: string,
  isTaken: (candidate: string) => Promise<boolean>,
  attempts = 5,
): Promise<string> {
  let last = "";

  for (let i = 0; i < attempts; i += 1) {
    last = petitionSlug(title);
    // eslint-disable-next-line no-await-in-loop
    if (!(await isTaken(last))) return last;
  }

  // Semua kandidat acak bentrok (praktis tidak mungkin). Jangan pernah
  // mengembalikan slug yang sudah dipakai.
  for (let counter = 2; counter <= 999; counter += 1) {
    const candidate = `${last}-${counter}`;
    // eslint-disable-next-line no-await-in-loop
    if (!(await isTaken(candidate))) return candidate;
  }

  throw new Error("Tidak bisa membuat slug petisi yang unik.");
}
