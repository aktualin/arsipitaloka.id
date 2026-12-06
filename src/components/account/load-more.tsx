"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { findUserOrders, OrderCard } from "@/components/account/OrderCard";
import { findMyPetitions, MyPetitionItem } from "@/components/account/MyPetitionItem";
import { petitionStatusFromSlug } from "@/components/petition/petition-status";
import { filterLibrary, LibraryCard, parseLibraryFilter } from "@/components/account/LibraryCard";
import { getLibrary } from "@/lib/library";
import type { InfiniteChunk } from "@/components/InfiniteList";
import { INFINITE_PAGE_SIZE, parseOffset } from "@/lib/pagination";

/*
 * Server action infinite scroll area pembeli. User SELALU diambil dari sesi
 * di server — tidak pernah dari argumen klien — jadi tidak bisa membaca
 * data milik akun lain.
 */

async function sessionUserId(): Promise<string | null> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  // Sama dengan requireUser(): akun yang dinonaktifkan tidak dilayani.
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, isActive: true } });
  return user?.isActive ? user.id : null;
}

export async function loadMoreOrders(offset: number): Promise<InfiniteChunk> {
  const userId = await sessionUserId();
  if (!userId) return { items: null, count: 0 };
  const rows = await findUserOrders(userId, parseOffset(offset), INFINITE_PAGE_SIZE);
  return { count: rows.length, items: rows.map((o) => <OrderCard key={o.id} order={o} />) };
}

/** "Petisi Saya" — `statusSlug` divalidasi lewat `petitionStatusFromSlug`. */
export async function loadMoreMyPetitions(statusSlug: string, offset: number): Promise<InfiniteChunk> {
  const userId = await sessionUserId();
  if (!userId) return { items: null, count: 0 };
  const status = petitionStatusFromSlug(String(statusSlug ?? "") || undefined);
  const rows = await findMyPetitions(userId, status, parseOffset(offset), INFINITE_PAGE_SIZE);
  return { count: rows.length, items: rows.map((p) => <MyPetitionItem key={p.id} petition={p} />) };
}

/**
 * Pustaka Saya. `getLibrary()` menggabungkan order + buku gratis di memori
 * (bukan satu query), jadi disaring & dipotong dengan aturan yang sama
 * dengan render awal (`filterLibrary`).
 */
export async function loadMoreLibrary(
  params: { filter: string; q: string },
  offset: number,
): Promise<InfiniteChunk> {
  const userId = await sessionUserId();
  if (!userId) return { items: null, count: 0 };
  const filtered = filterLibrary(
    await getLibrary(userId),
    parseLibraryFilter(params?.filter),
    typeof params?.q === "string" ? params.q : "",
  );
  const start = parseOffset(offset);
  const rows = filtered.slice(start, start + INFINITE_PAGE_SIZE);
  return { count: rows.length, items: rows.map((e) => <LibraryCard key={e.book.id} entry={e} />) };
}
