"use server";

import PetitionCard from "@/components/petition/PetitionCard";
import { findPublicSignatures, SignatureItem } from "@/components/petition/SignatureWall";
import { prisma } from "@/lib/prisma";
import { findPetitions, type PetitionListFilters } from "@/components/petition/petition-query";
import { INFINITE_PAGE_SIZE, parseOffset } from "@/lib/pagination";
import type { InfiniteChunk } from "@/components/InfiniteList";

/** Muat 5 petisi tayang berikutnya untuk infinite scroll `/petitions`. */
export async function loadMorePetitions(
  filters: PetitionListFilters,
  offset: number,
): Promise<InfiniteChunk> {
  const rows = await findPetitions(
    { topic: filters?.topic, q: filters?.q, sort: filters?.sort },
    parseOffset(offset),
    INFINITE_PAGE_SIZE,
  );
  return {
    count: rows.length,
    items: rows.map((p) => <PetitionCard key={p.id} petition={p} />),
  };
}

/**
 * Muat 5 "alasan menandatangani" berikutnya. Petisi harus PUBLISHED —
 * id petisi datang dari klien, jadi komentar petisi yang belum tayang /
 * dihapus tidak boleh bisa dibaca lewat action ini.
 */
export async function loadMoreSignatures(petitionId: string, offset: number): Promise<InfiniteChunk> {
  if (typeof petitionId !== "string" || !petitionId) return { items: null, count: 0 };
  const petition = await prisma.petition.findUnique({
    where: { id: petitionId },
    select: { status: true },
  });
  if (petition?.status !== "PUBLISHED") return { items: null, count: 0 };
  const rows = await findPublicSignatures(petitionId, parseOffset(offset), INFINITE_PAGE_SIZE);
  return { count: rows.length, items: rows.map((s) => <SignatureItem key={s.id} signature={s} />) };
}
