"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search, X } from "lucide-react";
import { PETITION_TOPICS } from "@/lib/petition-topics";
import {
  buildPetitionHref,
  type PetitionSort,
} from "@/components/petition/petition-list-params";

/**
 * Filter daftar petisi: chip topik, pencarian, dan urutan.
 *
 * Semua filter dibawa di URL supaya tidak hilang saat pindah halaman, dan
 * supaya hasilnya bisa dibagikan. Target tap chip ≥44px (aturan mobile
 * proyek).
 */
export default function PetitionFilters({
  topic,
  q,
  sort,
  per,
  total,
}: {
  topic: string | null;
  q: string;
  sort: PetitionSort;
  per: number;
  total: number;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(q);

  const base = {
    topic: topic ?? undefined,
    q: q || undefined,
    sort,
    per: String(per),
  };

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    router.push(
      buildPetitionHref(base, { q: draft.trim() || undefined, page: "1" }),
    );
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submitSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
          />
          <input
            type="search"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Cari petisi…"
            aria-label="Cari petisi"
            className="min-h-11 w-full rounded-full border border-neutral-300 pl-9 pr-4 text-sm outline-none focus:border-maroon"
          />
        </div>
        <button
          type="submit"
          className="flex min-h-11 shrink-0 items-center rounded-full bg-maroon-dark px-5 text-sm font-medium text-white transition hover:bg-maroon active:scale-95"
        >
          Cari
        </button>
      </form>

      <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
        <Link
          href={buildPetitionHref(base, { topic: undefined, page: "1" })}
          aria-current={topic === null ? "page" : undefined}
          className={`flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium transition active:scale-95 ${
            topic === null
              ? "bg-maroon-dark text-white"
              : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
          }`}
        >
          Semua topik
        </Link>
        {PETITION_TOPICS.map((item) => {
          const active = topic === item.slug;
          return (
            <Link
              key={item.slug}
              href={buildPetitionHref(base, { topic: item.slug, page: "1" })}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium transition active:scale-95 ${
                active
                  ? "bg-maroon-dark text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-3">
        <p className="text-sm text-neutral-500">
          {total} petisi
          {q ? (
            <>
              {" "}
              untuk <strong className="text-neutral-700">“{q}”</strong>{" "}
              <Link
                href={buildPetitionHref(base, { q: undefined, page: "1" })}
                className="inline-flex items-center gap-1 text-maroon hover:underline"
              >
                <X size={12} /> hapus
              </Link>
            </>
          ) : null}
        </p>

        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-500">Urutkan</span>
          {(
            [
              { value: "terbaru", label: "Terbaru" },
              { value: "terpopuler", label: "Terpopuler" },
            ] as const
          ).map((option) => (
            <Link
              key={option.value}
              href={buildPetitionHref(base, {
                sort: option.value,
                page: "1",
              })}
              aria-current={sort === option.value ? "page" : undefined}
              className={`flex min-h-9 items-center rounded-full px-3 text-xs font-medium transition ${
                sort === option.value
                  ? "bg-neutral-900 text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              {option.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
