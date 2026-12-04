import Link from "next/link";
import { Megaphone, PenLine } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { clampPage, parsePage } from "@/lib/pagination";
import MarketPagination from "@/components/books/marketplace/MarketPagination";
import PetitionCard from "@/components/petition/PetitionCard";
import PetitionFilters from "@/components/petition/PetitionFilters";
import {
  parsePetitionPer,
  parsePetitionQuery,
  parsePetitionSort,
  parsePetitionTopicFilter,
} from "@/components/petition/petition-list-params";
import type { Prisma } from "../../../prisma/generated/prisma/client";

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
  page: pageParam,
  per: perParam,
}: {
  topic?: string;
  q?: string;
  sort?: string;
  page?: string;
  per?: string;
}) {
  const topic = parsePetitionTopicFilter(topicParam);
  const q = parsePetitionQuery(qParam);
  const sort = parsePetitionSort(sortParam);
  const perPage = parsePetitionPer(perParam);

  const where: Prisma.PetitionWhereInput = {
    status: "PUBLISHED",
    ...(topic ? { topic } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { excerpt: { contains: q, mode: "insensitive" } },
            { decisionMaker: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const total = await prisma.petition.count({ where });
  const currentPage = clampPage(parsePage(pageParam), total, perPage);

  const petitions = await prisma.petition.findMany({
    where,
    orderBy:
      sort === "terpopuler"
        ? [{ signatureCount: "desc" }, { publishedAt: "desc" }]
        : [{ publishedAt: "desc" }, { createdAt: "desc" }],
    skip: (currentPage - 1) * perPage,
    take: perPage,
    select: {
      id: true,
      slug: true,
      title: true,
      excerpt: true,
      coverUrl: true,
      decisionMaker: true,
      topic: true,
      location: true,
      goal: true,
      signatureCount: true,
    },
  });

  const activeParams = {
    topic: topic ?? undefined,
    q: q || undefined,
    sort: sort === "terbaru" ? undefined : sort,
    per: String(perPage),
  };

  return (
    <div className="space-y-6">
      <PetitionFilters
        topic={topic}
        q={q}
        sort={sort}
        per={perPage}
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
            href="/petisi/buat"
            className="mt-5 inline-flex h-9 items-center gap-2 rounded-full bg-maroon-dark px-5 text-sm font-medium text-white transition hover:bg-maroon active:scale-95"
          >
            <PenLine size={15} />
            <span className="truncate">Mulai petisi</span>
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {petitions.map((petition) => (
              <PetitionCard key={petition.id} petition={petition} />
            ))}
          </div>

          <MarketPagination
            basePath="/petisi"
            page={currentPage}
            perPage={perPage}
            total={total}
            params={activeParams}
            label="petisi"
          />
        </>
      )}
    </div>
  );
}
