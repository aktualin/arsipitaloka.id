import { DEFAULT_PETITION_TOPIC, getPetitionTopic } from "@/lib/petition-topics";

/**
 * Parsing parameter daftar petisi.
 *
 * Tanpa `"use client"` supaya bisa dipakai Server Component maupun Client
 * Component (filter). Semua nilai dari URL divalidasi di sini — nilai mentah
 * tidak boleh masuk ke `orderBy`/`where` Prisma.
 */

export const PETITION_PER_OPTIONS = [12, 24, 48] as const;
export const DEFAULT_PETITION_PER = 12;

export const PETITION_SORTS = ["terbaru", "terpopuler"] as const;
export type PetitionSort = (typeof PETITION_SORTS)[number];

export function parsePetitionPer(value: unknown): number {
  const n = Number.parseInt(String(value ?? ""), 10);
  return (PETITION_PER_OPTIONS as readonly number[]).includes(n)
    ? n
    : DEFAULT_PETITION_PER;
}

export function parsePetitionSort(value: unknown): PetitionSort {
  const raw = String(value ?? "").trim();
  return (PETITION_SORTS as readonly string[]).includes(raw)
    ? (raw as PetitionSort)
    : "terbaru";
}

/** Topik filter: hanya slug yang ada di daftar; selain itu = tanpa filter. */
export function parsePetitionTopicFilter(value: unknown): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  return getPetitionTopic(raw) ? raw : null;
}

/** Kata kunci pencarian, dipangkas supaya tidak jadi query raksasa. */
export function parsePetitionQuery(value: unknown): string {
  return String(value ?? "").trim().slice(0, 100);
}

export type PetitionListParams = {
  topic: string | null;
  q: string;
  sort: PetitionSort;
  page: number;
  per: number;
};

/** Susun URL daftar petisi; nilai kosong/bawaan dibuang agar URL bersih. */
export function buildPetitionHref(
  params: Record<string, string | undefined>,
  overrides: Record<string, string | undefined> = {},
): string {
  const merged = { ...params, ...overrides };
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value === undefined || value === "") continue;
    if (key === "page" && value === "1") continue;
    if (key === "sort" && value === "terbaru") continue;
    if (key === "per" && value === String(DEFAULT_PETITION_PER)) continue;
    search.set(key, value);
  }
  const qs = search.toString();
  return qs ? `/petitions?${qs}` : "/petitions";
}

export { DEFAULT_PETITION_TOPIC };
