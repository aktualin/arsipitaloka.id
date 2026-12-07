// Di Route Handler dipakai `revalidateTag`, BUKAN `updateTag` —
// `updateTag` hanya sah dipanggil dari Server Action dan akan melempar
// error di sini. `updateTag` tetap dipakai di server action admin.
import { revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getPetitionPolicy } from "@/lib/petition-settings";
import { validateComment } from "@/lib/petition-comment";
import {
  hashSignature,
  validateSignatureImage,
} from "@/lib/petition-signature";
import { isStorageConfigured, putSignaturePng } from "@/lib/storage/supabase-s3";
import { rateLimit } from "@/lib/rate-limit";

/**
 * POST /api/petitions/<slug>/sign — tanda tangani petisi.
 *
 * Aturan yang ditegakkan DI SINI (bukan hanya di UI):
 *
 * - wajib login;
 * - petisi harus ada DAN `PUBLISHED`;
 * - checkbox pernyataan (`affirm`) wajib true;
 * - satu user hanya boleh satu tanda tangan per petisi — dijamin oleh
 *   `@@unique([petitionId, userId])`, dan `P2002` tetap dibalas 409 supaya
 *   dua permintaan paralel hanya menghasilkan satu tanda tangan;
 * - baris tanda tangan TIDAK PERNAH di-update: tidak ada route PATCH/PUT.
 */

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const policy = await getPetitionPolicy();
  if (!policy.enabled) {
    return Response.json(
      { error: "Fitur petisi sedang dinonaktifkan." },
      { status: 503 },
    );
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return Response.json(
      { error: "Masuk dulu untuk menandatangani petisi." },
      { status: 401 },
    );
  }

  const budget = await rateLimit({
    scope: "petition-sign",
    identity: userId,
    limit: 30,
    windowSec: 3600,
  });
  if (!budget.ok) {
    return Response.json(
      { error: "Terlalu banyak permintaan. Coba lagi sebentar lagi." },
      { status: 429, headers: { "Retry-After": String(budget.retryAfter) } },
    );
  }

  const [user, petition] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, isActive: true },
    }),
    prisma.petition.findUnique({
      where: { slug },
      select: { id: true, slug: true, status: true },
    }),
  ]);

  if (!user || !user.isActive) {
    return Response.json({ error: "Akun tidak aktif." }, { status: 401 });
  }
  // Petisi yang belum tayang tidak boleh ditandatangani — sama seperti
  // halamannya yang membalas 404.
  if (!petition || petition.status !== "PUBLISHED") {
    return Response.json({ error: "Petisi tidak ditemukan." }, { status: 404 });
  }

  let payload: {
    signatureImage?: unknown;
    comment?: unknown;
    affirm?: unknown;
  };
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  if (payload.affirm !== true) {
    return Response.json(
      { error: "Anda harus menyetujui pernyataan kebenaran data." },
      { status: 400 },
    );
  }

  const imageCheck = validateSignatureImage(payload.signatureImage);
  if (!imageCheck.ok) {
    return Response.json(
      { error: imageCheck.error },
      { status: imageCheck.status },
    );
  }

  const commentCheck = validateComment(
    payload.comment,
    policy.commentMaxChars,
  );
  if (!commentCheck.ok) {
    return Response.json({ error: commentCheck.error }, { status: 400 });
  }

  // Cek ramah lebih dulu supaya pesannya jelas; jaminan sebenarnya tetap
  // `@@unique` + penanganan P2002 di bawah.
  const existing = await prisma.petitionSignature.findUnique({
    where: { petitionId_userId: { petitionId: petition.id, userId } },
    select: { id: true, createdAt: true },
  });
  if (existing) {
    return Response.json(
      {
        ok: false,
        alreadySigned: true,
        error: "Anda sudah menandatangani petisi ini.",
        signedAt: existing.createdAt.toISOString(),
      },
      { status: 409 },
    );
  }

  // PENTING: satu nilai waktu dipakai untuk hash DAN untuk kolom createdAt.
  // Kalau createdAt dibiarkan default DB, nilainya beda beberapa milidetik
  // dari yang dihash dan semua verifikasi integritas akan gagal.
  const now = new Date();
  const comment = commentCheck.value;

  // Goresan disimpan di Supabase (folder `signature/`), bukan di kolom DB.
  // Kalau storage belum siap, jangan sampai menandatangani gagal diam-diam.
  if (!isStorageConfigured()) {
    return Response.json(
      { error: "Penyimpanan tanda tangan belum dikonfigurasi." },
      { status: 503 },
    );
  }

  let signatureUrl: string;
  try {
    const uploaded = await putSignaturePng(petition.id, imageCheck.value);
    signatureUrl = uploaded.url;
  } catch (error) {
    console.error("[api/petitions/sign] unggah tanda tangan gagal", error);
    return Response.json(
      { error: "Gagal menyimpan tanda tangan. Coba lagi." },
      { status: 502 },
    );
  }

  // Hash dihitung atas URL yang DISIMPAN (sama dengan yang diverifikasi admin).
  const signatureHash = hashSignature({
    petitionId: petition.id,
    userId,
    signerEmail: user.email,
    comment,
    signatureImage: signatureUrl,
    createdAtIso: now.toISOString(),
  });

  try {
    const [, updated] = await prisma.$transaction([
      prisma.petitionSignature.create({
        data: {
          petitionId: petition.id,
          userId,
          signerName: user.name,
          signerEmail: user.email,
          comment: comment || null,
          signatureImage: signatureUrl,
          signatureHash,
          createdAt: now,
        },
      }),
      prisma.petition.update({
        where: { id: petition.id },
        data: { signatureCount: { increment: 1 } },
        select: { signatureCount: true, goal: true },
      }),
    ]);

    revalidatePath("/petitions");
    revalidatePath(`/petitions/${petition.slug}`);
    // `{ expire: 0 }` = kedaluwarsa segera. `updateTag()` (yang tidak butuh
    // profil) hanya sah di Server Action, bukan di Route Handler.
    revalidateTag("petisi", { expire: 0 });

    return Response.json({
      ok: true,
      signatureCount: updated.signatureCount,
      goal: updated.goal,
      signedAt: now.toISOString(),
    });
  } catch (error) {
    // Dua permintaan paralel: yang kedua kena unique constraint.
    if ((error as { code?: string }).code === "P2002") {
      return Response.json(
        {
          ok: false,
          alreadySigned: true,
          error: "Anda sudah menandatangani petisi ini.",
        },
        { status: 409 },
      );
    }
    console.error("[api/petitions/sign]", error);
    return Response.json(
      { error: "Gagal menyimpan tanda tangan. Coba lagi." },
      { status: 500 },
    );
  }
}
