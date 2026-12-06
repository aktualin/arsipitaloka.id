import Link from "next/link";
import { Megaphone, PenLine } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { INFINITE_PAGE_SIZE } from "@/lib/pagination";
import InfiniteList from "@/components/InfiniteList";
import PetitionCard from "@/components/petition/PetitionCard";
import PetitionFilters from "@/components/petition/PetitionFilters";
import { findPetitions, petitionListQuery } from "@/components/petition/petition-query";
import { loadMorePetitions } from "@/components/petition/load-more";

/**
 * Daftar petisi yang sudah tayang.
 *
 * Komponen ini membaca `searchParams` lewat prop, jadi dipanggil dari dalam
 * boundary `<Suspense>` + `connection()` dan TIDAK boleh memakai
 * `"use cache"`.
 *
 * Hanya `status: "PUBLISHED"` yang pernah muncul — petisi ON_REVIEW dan
 * DELETED tidak boleh terlihat publik di mana pun.
 */
export default async function PetitionCatalog({
  topic: topicParam,
  q: qParam,
  sort: sortParam,
}: {
  topic?: string;
  q?: string;
  sort?: string;
}) {
  const filters = { topic: topicParam, q: qParam, sort: sortParam };
  const { topic, q, sort, where } = petitionListQuery(filters);

  const [total, petitions] = await Promise.all([
    prisma.petition.count({ where }),
    findPetitions(filters, 0, INFINITE_PAGE_SIZE),
  ]);

  return (
    <div className="space-y-6">
      <PetitionFilters
        topic={topic}
        q={q}
        sort={sort}
        total={total}
      />

      {petitions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 px-6 py-16 text-center">
          <Megaphone size={36} className="mx-auto text-neutral-300" />
          <p className="mt-3 text-neutral-600">
            {q || topic
              ? "Tidak ada petisi yang cocok dengan pencarian ini."
              : "Belum ada petisi yang tayang."}
          </p>
          <Link
            href="/petitions/new"
            className="mt-5 inline-flex h-9 items-center gap-2 rounded-full bg-maroon-dark px-5 text-sm font-medium text-white transition hover:bg-maroon active:scale-95"
          >
            <PenLine size={15} />
            <span className="truncate">Mulai petisi</span>
          </Link>
        </div>
      ) : (
        <InfiniteList
          key={`${topic ?? ""}|${q}|${sort}`}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          initialCount={petitions.length}
          total={total}
          loadMore={loadMorePetitions.bind(null, { topic: topic ?? undefined, q, sort })}
          label="petisi"
        >
          {petitions.map((petition) => (
            <PetitionCard key={petition.id} petition={petition} />
          ))}
        </InfiniteList>
      )}
    </div>
  );
}
