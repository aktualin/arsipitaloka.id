import { prisma } from "@/lib/prisma";
import {
  parsePetitionQuery,
  parsePetitionSort,
  parsePetitionTopicFilter,
} from "@/components/petition/petition-list-params";
import type { Prisma } from "../../../prisma/generated/prisma/client";

/** Filter mentah dari URL / server action — selalu diparse ulang di sini. */
export type PetitionListFilters = { topic?: string; q?: string; sort?: string };

/**
 * Satu sumber query daftar petisi tayang, dipakai render awal
 * (`PetitionCatalog`) dan muat-berikutnya (`loadMorePetitions`) supaya
 * WHERE/ORDER BY-nya identik.
 */
export function petitionListQuery(filters: PetitionListFilters) {
  const topic = parsePetitionTopicFilter(filters.topic);
  const q = parsePetitionQuery(filters.q);
  const sort = parsePetitionSort(filters.sort);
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
  const orderBy: Prisma.PetitionOrderByWithRelationInput[] =
    sort === "terpopuler"
      ? [{ signatureCount: "desc" }, { publishedAt: "desc" }, { id: "asc" }]
      : [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }];
  return { topic, q, sort, where, orderBy };
}

export function findPetitions(filters: PetitionListFilters, skip: number, take: number) {
  const { where, orderBy } = petitionListQuery(filters);
  return prisma.petition.findMany({
    where,
    orderBy,
    skip,
    take,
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
}
