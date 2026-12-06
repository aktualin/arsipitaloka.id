"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath, updateTag } from "next/cache";
import {
  broadcastToSubscribers,
  buildContentBroadcast,
} from "@/lib/newsletter";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/require-admin";
import { normalizePetitionTopic } from "@/lib/petition-topics";
import { GOAL_MAX, GOAL_MIN } from "@/lib/petition-settings";
import { excerptFromBody, validatePetitionBody } from "@/lib/petition-body";
import { isTrustedMediaUrl } from "@/lib/storage/public-url";

/**
 * Server action moderasi petisi.
 *
 * CATATAN PENTING: action ini dipanggil dari halaman di dalam boundary
 * `<Suspense>` milik `src/app/admin/layout.tsx`. Di sana **jangan pernah
 * melempar** (`notFound()`/`throw`) — lemparan membuat route membalas HTTP
 * 200 dengan shell kosong dan merusak validasi `instant`. Semua jalur gagal
 * di sini memakai `redirect()` dengan `?flash=err:…`.
 */

/** Kembali ke daftar dengan pesan. */
function back(message: string, ok: boolean, statusSlug?: string): never {
  const params = new URLSearchParams();
  if (statusSlug) params.set("status", statusSlug);
  params.set("flash", `${ok ? "ok" : "err"}:${message}`);
  redirect(`/admin/petitions?${params.toString()}`);
}

/** Segarkan semua permukaan yang menampilkan petisi. */
function revalidatePetitions(slug?: string) {
  revalidatePath("/petitions");
  if (slug) revalidatePath(`/petitions/${slug}`);
  revalidatePath("/admin/petitions");
  revalidatePath("/account/petitions");
  // Halaman publik memakai cache bertanda "petisi" (lihat /petitions/[slug]).
  updateTag("petisi");
}

async function guard(): Promise<void> {
  const admin = await requireAdmin();
  if (!admin) redirect("/login?callbackUrl=/admin/petitions");
}

function readId(formData: FormData): string {
  return String(formData.get("id") ?? "").trim();
}

function readStatusSlug(formData: FormData): string | undefined {
  const value = String(formData.get("_status") ?? "").trim();
  return value || undefined;
}

/** Setujui petisi → tayang. Juga dipakai memulihkan petisi terhapus. */
export async function approvePetition(formData: FormData): Promise<void> {
  await guard();
  const id = readId(formData);
  const statusSlug = readStatusSlug(formData);

  const petition = await prisma.petition.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      title: true,
      excerpt: true,
      coverUrl: true,
      publishedAt: true,
      status: true,
    },
  });
  if (!petition) back("Petisi tidak ditemukan.", false, statusSlug);

  await prisma.petition.update({
    where: { id },
    data: {
      status: "PUBLISHED",
      // Tanggal tayang hanya diisi sekali — supaya urutan "terbaru" tidak
      // berubah setiap kali petisi ditarik lalu ditayangkan lagi.
      publishedAt: petition.publishedAt ?? new Date(),
      deletedAt: null,
      reviewNote: null,
    },
  });

  revalidatePetitions(petition.slug);

  // Umumkan ke pelanggan newsletter — hanya saat petisi PERTAMA KALI tayang,
  // supaya menarik-lalu-menayangkan-lagi tidak mengirim email berulang.
  //
  // Dikirim lewat `after()`: SMTP Exim butuh ±25 detik untuk salam, dan admin
  // tidak boleh menunggu itu. Kegagalan kirim tidak boleh menggagalkan
  // persetujuan, jadi dibungkus try/catch.
  if (!petition.publishedAt) {
    after(async () => {
      try {
        const input = buildContentBroadcast("petition", {
          title: petition.title,
          slug: petition.slug,
          excerpt: petition.excerpt,
          coverUrl: petition.coverUrl,
          published: true,
        });
        if (input) await broadcastToSubscribers(input);
      } catch (error) {
        console.error("Gagal mengirim newsletter petisi", error);
      }
    });
  }

  back("Petisi disetujui dan sekarang tayang.", true, statusSlug);
}

/** Tarik petisi dari publik, kembali ke antrean tinjauan. */
export async function unpublishPetition(formData: FormData): Promise<void> {
  await guard();
  const id = readId(formData);
  const statusSlug = readStatusSlug(formData);

  const petition = await prisma.petition.findUnique({
    where: { id },
    select: { slug: true },
  });
  if (!petition) back("Petisi tidak ditemukan.", false, statusSlug);

  await prisma.petition.update({
    where: { id },
    data: { status: "ON_REVIEW" },
  });

  revalidatePetitions(petition.slug);
  back("Petisi ditarik dari publik.", true, statusSlug);
}

/**
 * Soft delete: petisi hilang dari publik tapi barisnya (dan tanda tangannya)
 * tetap ada, jadi bisa dipulihkan.
 */
export async function softDeletePetition(formData: FormData): Promise<void> {
  await guard();
  const id = readId(formData);
  const statusSlug = readStatusSlug(formData);
  const note = String(formData.get("reviewNote") ?? "").trim().slice(0, 500);

  if (!note) {
    back(
      "Alasan penghapusan wajib diisi supaya pembuat petisi tahu sebabnya.",
      false,
      statusSlug,
    );
  }

  const petition = await prisma.petition.findUnique({
    where: { id },
    select: { slug: true },
  });
  if (!petition) back("Petisi tidak ditemukan.", false, statusSlug);

  await prisma.petition.update({
    where: { id },
    data: { status: "DELETED", deletedAt: new Date(), reviewNote: note },
  });

  revalidatePetitions(petition.slug);
  back("Petisi dihapus dari publik.", true, statusSlug);
}

/** Pulihkan petisi terhapus ke antrean tinjauan. */
export async function restorePetition(formData: FormData): Promise<void> {
  await guard();
  const id = readId(formData);
  const statusSlug = readStatusSlug(formData);

  const petition = await prisma.petition.findUnique({
    where: { id },
    select: { slug: true },
  });
  if (!petition) back("Petisi tidak ditemukan.", false, statusSlug);

  await prisma.petition.update({
    where: { id },
    data: { status: "ON_REVIEW", deletedAt: null },
  });

  revalidatePetitions(petition.slug);
  back("Petisi dipulihkan ke antrean tinjauan.", true, statusSlug);
}

/** Hapus permanen. Tanda tangannya ikut terhapus (FK Cascade). */
export async function hardDeletePetition(formData: FormData): Promise<void> {
  await guard();
  const id = readId(formData);
  const statusSlug = readStatusSlug(formData);

  const petition = await prisma.petition.findUnique({
    where: { id },
    select: { slug: true, status: true },
  });
  if (!petition) back("Petisi tidak ditemukan.", false, statusSlug);

  // Hanya petisi yang sudah di-soft-delete boleh dihapus permanen — supaya
  // tidak ada petisi tayang yang hilang karena satu klik.
  if (petition.status !== "DELETED") {
    back(
      "Hapus dulu petisi ini (soft delete) sebelum dihapus permanen.",
      false,
      statusSlug,
    );
  }

  await prisma.petition.delete({ where: { id } });

  revalidatePetitions(petition.slug);
  back("Petisi dihapus permanen beserta tanda tangannya.", true, statusSlug);
}

/**
 * Simpan hasil ubah petisi oleh admin.
 *
 * `slug` dan `authorId` TIDAK ikut diubah: slug sudah tersebar sebagai URL
 * publik, dan kepengarangan bukan milik admin.
 *
 * Berbeda dari form CRUD generik, action ini menulis `null` secara eksplisit
 * untuk field yang dikosongkan — `pruneEmpty()` di jalur generik membuang
 * `null`/`""` sehingga field tidak pernah bisa dibersihkan.
 */
export async function savePetition(formData: FormData): Promise<void> {
  await guard();
  const id = readId(formData);

  function fail(message: string): never {
    redirect(`/admin/petitions/${id}?flash=${encodeURIComponent(`err:${message}`)}`);
  }

  const existing = await prisma.petition.findUnique({
    where: { id },
    select: { id: true, slug: true },
  });
  if (!existing) back("Petisi tidak ditemukan.", false);

  const title = String(formData.get("title") ?? "").trim().slice(0, 140);
  if (title.length < 10) fail("Judul minimal 10 karakter.");

  const decisionMaker = String(formData.get("decisionMaker") ?? "")
    .trim()
    .slice(0, 160);
  if (!decisionMaker) fail("Pengambil keputusan wajib diisi.");

  const bodyCheck = validatePetitionBody(formData.get("body"));
  if (!bodyCheck.ok) fail(bodyCheck.error);

  const goalRaw = Number.parseInt(String(formData.get("goal") ?? ""), 10);
  const goal = Number.isFinite(goalRaw)
    ? Math.min(Math.max(goalRaw, GOAL_MIN), GOAL_MAX)
    : GOAL_MIN;

  const coverUrl = String(formData.get("coverUrl") ?? "").trim();
  if (coverUrl && !isTrustedMediaUrl(coverUrl)) {
    fail("Gambar sampul harus berkas hasil unggahan.");
  }

  const excerpt = String(formData.get("excerpt") ?? "").trim().slice(0, 300);
  const note = String(formData.get("reviewNote") ?? "").trim().slice(0, 500);

  await prisma.petition.update({
    where: { id },
    data: {
      title,
      decisionMaker,
      topic: normalizePetitionTopic(formData.get("topic")),
      location:
        String(formData.get("location") ?? "").trim().slice(0, 120) || null,
      goal,
      coverUrl: coverUrl || null,
      excerpt: excerpt || excerptFromBody(bodyCheck.text),
      body: bodyCheck.html,
      // Eksplisit null supaya catatan admin bisa dikosongkan.
      reviewNote: note || null,
    },
  });

  revalidatePetitions(existing.slug);
  redirect(
    `/admin/petitions/${id}?flash=${encodeURIComponent("ok:Perubahan disimpan.")}`,
  );
}

/**
 * Sembunyikan / tampilkan komentar sebuah tanda tangan.
 *
 * Komentar kasar disembunyikan, TAPI tanda tangannya tetap dihitung — orang
 * itu memang sah menandatangani, dan menghapus barisnya akan mengubah angka
 * tanda tangan petisi.
 */
export async function toggleSignatureComment(
  formData: FormData,
): Promise<void> {
  await guard();
  const signatureId = String(formData.get("signatureId") ?? "").trim();
  const petitionId = String(formData.get("petitionId") ?? "").trim();
  const makePublic = String(formData.get("makePublic") ?? "") === "1";

  const signature = await prisma.petitionSignature.findUnique({
    where: { id: signatureId },
    select: { id: true, petition: { select: { slug: true } } },
  });
  if (!signature) {
    redirect(
      `/admin/petitions/${petitionId}?flash=${encodeURIComponent("err:Tanda tangan tidak ditemukan.")}`,
    );
  }

  await prisma.petitionSignature.update({
    where: { id: signatureId },
    data: { isPublic: makePublic },
  });

  revalidatePetitions(signature.petition.slug);
  redirect(
    `/admin/petitions/${petitionId}?flash=${encodeURIComponent(
      makePublic
        ? "ok:Komentar ditampilkan kembali."
        : "ok:Komentar disembunyikan.",
    )}`,
  );
}
