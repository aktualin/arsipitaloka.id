// Di Route Handler dipakai `revalidateTag`, BUKAN `updateTag` —
// `updateTag` hanya sah dipanggil dari Server Action dan akan melempar
// error di sini. `updateTag` tetap dipakai di server action admin.
import { revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { uniquePetitionSlug } from "@/lib/petition-slug";
import { normalizePetitionTopic } from "@/lib/petition-topics";
import { getPetitionPolicy, GOAL_MAX, GOAL_MIN } from "@/lib/petition-settings";
import { excerptFromBody, validatePetitionBody } from "@/lib/petition-body";
import { isTrustedMediaUrl } from "@/lib/storage/public-url";
// Dihitung dalam WIB: "hari" harus sama dengan yang dilihat user di
// kalender, bukan hari UTC. `date-range.ts` murni (tanpa import) walau
// berada di folder admin.
import { startOfDayWib, todayInput } from "@/lib/admin/date-range";

/**
 * POST /api/petitions — user login membuat petisi baru.
 *
 * Status selalu `ON_REVIEW`: petisi tidak pernah langsung tayang, dan
 * slug-nya memberi 404 sungguhan sampai admin menyetujui.
 *
 * Semua aturan ditegakkan DI SINI, bukan hanya di UI — termasuk checkbox
 * pernyataan (`affirm`), karena form client bisa dilewati.
 */

const TITLE_MIN = 10;
const TITLE_MAX = 140;
const EXCERPT_MAX = 300;

type Body = {
  title?: unknown;
  decisionMaker?: unknown;
  topic?: unknown;
  location?: unknown;
  goal?: unknown;
  coverUrl?: unknown;
  excerpt?: unknown;
  body?: unknown;
  affirm?: unknown;
};

function text(value: unknown, max: number): string {
  return String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);
}

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return Response.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 },
    );
  }

  const policy = await getPetitionPolicy();
  if (!policy.enabled) {
    return Response.json(
      { error: "Fitur petisi sedang dinonaktifkan." },
      { status: 503 },
    );
  }

  const author = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, isActive: true },
  });
  if (!author || !author.isActive) {
    return Response.json({ error: "Akun tidak aktif." }, { status: 401 });
  }

  let payload: Body;
  try {
    payload = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  // Syarat: checkbox pernyataan wajib. Dicek di server, bukan hanya di UI.
  if (payload.affirm !== true) {
    return Response.json(
      { error: "Anda harus menyetujui pernyataan kebenaran data." },
      { status: 400 },
    );
  }

  const title = text(payload.title, TITLE_MAX);
  if (title.length < TITLE_MIN) {
    return Response.json(
      { error: `Judul petisi minimal ${TITLE_MIN} karakter.` },
      { status: 400 },
    );
  }

  const decisionMaker = text(payload.decisionMaker, 160);
  if (!decisionMaker) {
    return Response.json(
      { error: "Pengambil keputusan wajib diisi." },
      { status: 400 },
    );
  }

  const bodyCheck = validatePetitionBody(payload.body);
  if (!bodyCheck.ok) {
    return Response.json({ error: bodyCheck.error }, { status: 400 });
  }

  const goalRaw = Number.parseInt(String(payload.goal ?? ""), 10);
  const goal = Number.isFinite(goalRaw) ? goalRaw : policy.defaultGoal;
  if (goal < GOAL_MIN || goal > GOAL_MAX) {
    return Response.json(
      {
        error: `Target tanda tangan harus antara ${GOAL_MIN} dan ${GOAL_MAX}.`,
      },
      { status: 400 },
    );
  }

  const coverUrl = String(payload.coverUrl ?? "").trim() || null;
  if (coverUrl && !isTrustedMediaUrl(coverUrl)) {
    return Response.json(
      { error: "Gambar sampul harus berkas yang diunggah lewat formulir ini." },
      { status: 400 },
    );
  }

  // --- Throttle: anti-spam, bergaya DB-count seperti lockout login ---
  const createdToday = await prisma.petition.count({
    where: { authorId: userId, createdAt: { gte: startOfDayWib(todayInput()) } },
  });
  if (createdToday >= policy.maxPerDay) {
    return Response.json(
      {
        error: `Maksimal ${policy.maxPerDay} petisi baru per hari. Coba lagi besok.`,
      },
      { status: 429 },
    );
  }

  const pending = await prisma.petition.count({
    where: { authorId: userId, status: "ON_REVIEW" },
  });
  if (pending >= policy.maxPending) {
    return Response.json(
      {
        error: `Anda masih punya ${pending} petisi yang menunggu tinjauan. Tunggu sampai ditinjau sebelum mengirim lagi.`,
      },
      { status: 429 },
    );
  }

  const slug = await uniquePetitionSlug(title, async (candidate) => {
    const found = await prisma.petition.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    return found !== null;
  });

  const excerpt =
    text(payload.excerpt, EXCERPT_MAX) || excerptFromBody(bodyCheck.text);

  try {
    const petition = await prisma.petition.create({
      data: {
        slug,
        title,
        excerpt,
        // Yang disimpan adalah HTML hasil sanitasi, bukan kiriman mentah.
        body: bodyCheck.html,
        coverUrl,
        decisionMaker,
        topic: normalizePetitionTopic(payload.topic),
        location: text(payload.location, 120) || null,
        goal,
        status: "ON_REVIEW",
        authorId: userId,
      },
      select: { id: true, slug: true, status: true },
    });

    revalidatePath("/account/petitions");
    revalidatePath("/admin/petitions");
    // `{ expire: 0 }` = kedaluwarsa segera. `updateTag()` (yang tidak butuh
    // profil) hanya sah di Server Action, bukan di Route Handler.
    revalidateTag("petisi", { expire: 0 });

    return Response.json(
      {
        ok: true,
        id: petition.id,
        slug: petition.slug,
        status: petition.status,
        redirectUrl: "/account/petitions?flash=ok:Petisi dikirim dan sedang ditinjau admin.",
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("[api/petitions]", error);
    return Response.json(
      { error: "Gagal menyimpan petisi. Coba lagi." },
      { status: 500 },
    );
  }
}
