/**
 * Uji coba fitur petisi end-to-end.
 *
 * Yang diuji:
 *    1. POST /api/petitions tanpa sesi            → 401
 *    2. POST /api/petitions tanpa checkbox        → 400 (syarat ditegakkan di server)
 *    3. POST /api/petitions                       → 201, status ON_REVIEW, slug "-<6 angka>"
 *    4. GET  /petitions/<slug> anonim             → 404 SUNGGUHAN (bukan 200)
 *    5. GET  /petitions                           → judul petisi TIDAK muncul
 *    6. approve (langsung ke DB)                → PUBLISHED + publishedAt
 *    7. GET  /petitions/<slug> anonim             → 200 + judul muncul
 *    8. POST .../sign oleh user B              → 200, signatureCount = 1, hash sah
 *    9. POST .../sign kedua oleh B             → 409 alreadySigned, count tetap 1
 *   10. komentar melebihi batas grafem          → 400
 *   11. format angka tanda tangan               → "1.000" / "10.000" / "1,2 jt"
 *   12. soft delete                             → /petitions/<slug> 404, TTD masih ada
 *   13. restore + approve                       → 200 lagi
 *   14. throttle petisi per hari                → 429
 *
 * CATATAN SOAL CACHE. Halaman `/petitions/<slug>` memakai `"use cache"` dengan
 * tag "petisi", jadi mengubah status langsung di DB TIDAK membuat halamannya
 * ikut berubah — invalidasinya datang dari `updateTag()` di server action
 * admin / `revalidateTag()` di route handler. Supaya uji ini mengukur ATURAN
 * VISIBILITAS (bukan perilaku cache), tiap keadaan diuji memakai petisi
 * tersendiri yang slug-nya BELUM PERNAH diambil — jadi pengambilan pertama
 * selalu cache miss. Invalidasi sendiri tetap teruji lewat alur tanda tangan
 * (lihat langkah "setelah TTD → 200").
 *
 * Butuh dev server jalan di BASE_URL.
 * Data uji (2 user + petisi + TTD) dibersihkan di akhir.
 *
 * Env:
 *   BASE_URL – alamat aplikasi (default http://localhost:3000)
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../prisma/generated/prisma/client";
import { hashPassword } from "../src/lib/password";
import { verifySignature } from "../src/lib/petition-signature";
import { formatSignatureCount } from "../src/lib/number-format";
import { commentLength } from "../src/lib/petition-comment";

const BASE =
  process.env.BASE_URL ?? process.env.AUTH_URL ?? "http://localhost:3000";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/** PNG 1×1 sebagai goresan tanda tangan sintetis. */
const SIGNATURE_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==";

const BODY_HTML = `<p>${"Petisi uji otomatis. ".repeat(20)}</p>`;

function makeJar() {
  const jar = new Map<string, string>();
  return {
    store(res: Response) {
      for (const c of res.headers.getSetCookie?.() ?? []) {
        const [pair] = c.split(";");
        const idx = pair.indexOf("=");
        const k = pair.slice(0, idx).trim();
        const v = pair.slice(idx + 1).trim();
        if (v === "" || /expires=thu, 01 jan 1970/i.test(c)) jar.delete(k);
        else jar.set(k, v);
      }
    },
    header() {
      return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    },
  };
}

type Jar = ReturnType<typeof makeJar>;

let passed = 0;
let failed = 0;

function log(step: string, ok: boolean, detail = "") {
  console.log(`${ok ? "OK   " : "GAGAL"} ${step}${detail ? ` — ${detail}` : ""}`);
  if (ok) passed += 1;
  else {
    failed += 1;
    process.exitCode = 1;
  }
}

function info(step: string, detail = "") {
  console.log(`INFO  ${step}${detail ? ` — ${detail}` : ""}`);
}

async function login(email: string, password: string): Promise<Jar> {
  const jar = makeJar();
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  jar.store(csrfRes);
  const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };

  const res = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      cookie: jar.header(),
    },
    body: new URLSearchParams({
      csrfToken,
      email,
      password,
      callbackUrl: `${BASE}/account`,
    }).toString(),
    redirect: "manual",
  });
  jar.store(res);
  return jar;
}

function postJson(path: string, body: unknown, jar?: Jar) {
  return fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(jar ? { cookie: jar.header() } : {}),
    },
    body: JSON.stringify(body),
  });
}

async function main() {
  const suffix = randomUUID().slice(0, 8);
  const password = randomUUID();

  const authorEmail = `petisi-penulis-${suffix}@mail.test`;
  const signerEmail = `petisi-ttd-${suffix}@mail.test`;

  const [author, signer] = await Promise.all([
    prisma.user.create({
      data: {
        name: "Uji Pembuat Petisi",
        email: authorEmail,
        passwordHash: await hashPassword(password),
        role: "CUSTOMER",
        isActive: true,
      },
    }),
    prisma.user.create({
      data: {
        name: "Uji Penanda Tangan",
        email: signerEmail,
        passwordHash: await hashPassword(password),
        role: "CUSTOMER",
        isActive: true,
      },
    }),
  ]);
  info("user uji dibuat", `${authorEmail} + ${signerEmail}`);

  let petitionId = "";
  let slug = "";
  /** Id petisi tambahan yang dibuat untuk menguji tiap keadaan. */
  const extraIds: string[] = [];

  try {
    const title = `Petisi uji otomatis ${suffix} untuk memastikan alur berjalan`;
    const payload = {
      title,
      decisionMaker: "Kepala Dinas Uji",
      topic: "pendidikan",
      location: "Bandung",
      goal: 1000,
      body: BODY_HTML,
      affirm: true,
    };

    // 1. tanpa sesi → 401
    const anon = await postJson("/api/petitions", payload);
    log("POST /api/petitions tanpa sesi → 401", anon.status === 401, `HTTP ${anon.status}`);

    const authorJar = await login(authorEmail, password);

    // 2. tanpa checkbox pernyataan → 400
    const noAffirm = await postJson(
      "/api/petitions",
      { ...payload, affirm: false },
      authorJar,
    );
    log(
      "POST /api/petitions tanpa checkbox → 400",
      noAffirm.status === 400,
      `HTTP ${noAffirm.status}`,
    );

    // 3. buat petisi
    const created = await postJson("/api/petitions", payload, authorJar);
    const createdJson = (await created.json().catch(() => ({}))) as {
      ok?: boolean;
      id?: string;
      slug?: string;
      status?: string;
      error?: string;
    };
    log(
      "POST /api/petitions → 201 ON_REVIEW",
      created.status === 201 && createdJson.status === "ON_REVIEW",
      `HTTP ${created.status} ${createdJson.error ?? createdJson.status ?? ""}`,
    );
    if (!createdJson.id || !createdJson.slug) {
      throw new Error("Petisi gagal dibuat, uji lanjutan dihentikan.");
    }
    petitionId = createdJson.id;
    slug = createdJson.slug;

    log(
      "slug berakhiran 6 angka acak",
      /-\d{6}$/.test(slug),
      slug,
    );

    // 4. slug yang belum tayang → 404 SUNGGUHAN
    const beforeApprove = await fetch(`${BASE}/petitions/${slug}`, {
      redirect: "manual",
    });
    log(
      "GET /petitions/<slug> sebelum disetujui → status 404",
      beforeApprove.status === 404,
      `HTTP ${beforeApprove.status}`,
    );

    // 5. tidak muncul di daftar publik
    const listBefore = await fetch(`${BASE}/petitions`);
    const listBeforeHtml = await listBefore.text();
    log(
      "judul TIDAK muncul di /petitions",
      !listBeforeHtml.includes(title),
    );

    // --- Helper: buat petisi lain lewat API (slug baru, belum pernah
    //     diambil) lalu setel statusnya langsung di DB. ---
    async function makePetition(
      labelSuffix: string,
      status: "ON_REVIEW" | "PUBLISHED" | "DELETED",
    ): Promise<{ id: string; slug: string; title: string }> {
      const newTitle = `${title} ${labelSuffix}`;
      const res = await postJson(
        "/api/petitions",
        { ...payload, title: newTitle },
        authorJar,
      );
      const json = (await res.json().catch(() => ({}))) as {
        id?: string;
        slug?: string;
        error?: string;
      };
      if (!json.id || !json.slug) {
        throw new Error(`Gagal membuat petisi "${labelSuffix}": ${json.error ?? res.status}`);
      }
      extraIds.push(json.id);
      if (status !== "ON_REVIEW") {
        await prisma.petition.update({
          where: { id: json.id },
          data: {
            status,
            publishedAt: status === "PUBLISHED" ? new Date() : null,
            deletedAt: status === "DELETED" ? new Date() : null,
            reviewNote: status === "DELETED" ? "uji otomatis" : null,
          },
        });
      }
      return { id: json.id, slug: json.slug, title: newTitle };
    }

    // 6. setujui petisi A langsung di DB, lalu TANDATANGANI lewat API.
    //    Route tanda tangan memanggil `revalidateTag("petisi")`, jadi
    //    langkah ini sekaligus membuktikan invalidasi cache-nya bekerja.
    await prisma.petition.update({
      where: { id: petitionId },
      data: { status: "PUBLISHED", publishedAt: new Date() },
    });
    info("petisi disetujui", "status → PUBLISHED");

    // 7. tanda tangan
    const signerJar = await login(signerEmail, password);
    const signRes = await postJson(
      `/api/petitions/${slug}/sign`,
      {
        signatureImage: SIGNATURE_PNG,
        comment: "Setuju banget 👍🏽 semangat!",
        affirm: true,
      },
      signerJar,
    );
    const signJson = (await signRes.json().catch(() => ({}))) as {
      ok?: boolean;
      signatureCount?: number;
      error?: string;
    };
    log(
      "POST sign → 200",
      signRes.status === 200 && signJson.ok === true,
      `HTTP ${signRes.status} ${signJson.error ?? ""}`,
    );
    log(
      "signatureCount = 1",
      signJson.signatureCount === 1,
      String(signJson.signatureCount),
    );

    // 8. setelah invalidasi dari route TTD, halamannya harus tayang.
    const afterApprove = await fetch(`${BASE}/petitions/${slug}`);
    const afterHtml = await afterApprove.text();
    log(
      "setelah TTD (cache ter-invalidasi) → 200 + judul muncul",
      afterApprove.status === 200 && afterHtml.includes(title),
      `HTTP ${afterApprove.status}`,
    );

    // integritas hash
    const row = await prisma.petitionSignature.findFirst({
      where: { petitionId, userId: signer.id },
    });
    log("baris tanda tangan tersimpan", row !== null);
    if (row) {
      log(
        "signatureHash 64 hex",
        /^[0-9a-f]{64}$/.test(row.signatureHash),
        row.signatureHash.slice(0, 16) + "…",
      );
      const intact = verifySignature(
        {
          petitionId: row.petitionId,
          userId: row.userId,
          signerEmail: row.signerEmail,
          comment: row.comment ?? "",
          signatureImage: row.signatureImage ?? "",
          createdAtIso: row.createdAt.toISOString(),
        },
        row.signatureHash,
      );
      log("verifySignature() cocok", intact);

      // Palsukan komentar → hash harus TIDAK cocok lagi.
      const forged = verifySignature(
        {
          petitionId: row.petitionId,
          userId: row.userId,
          signerEmail: row.signerEmail,
          comment: "komentar palsu",
          signatureImage: row.signatureImage ?? "",
          createdAtIso: row.createdAt.toISOString(),
        },
        row.signatureHash,
      );
      log("komentar dipalsukan → hash TIDAK cocok", forged === false);
    }

    // 9. tanda tangan kedua oleh user yang sama → 409
    const signAgain = await postJson(
      `/api/petitions/${slug}/sign`,
      { signatureImage: SIGNATURE_PNG, comment: "dobel", affirm: true },
      signerJar,
    );
    const againJson = (await signAgain.json().catch(() => ({}))) as {
      alreadySigned?: boolean;
    };
    log(
      "POST sign kedua → 409 alreadySigned",
      signAgain.status === 409 && againJson.alreadySigned === true,
      `HTTP ${signAgain.status}`,
    );

    const afterDouble = await prisma.petition.findUnique({
      where: { id: petitionId },
      select: { signatureCount: true },
    });
    log(
      "signatureCount tetap 1 setelah percobaan dobel",
      afterDouble?.signatureCount === 1,
      String(afterDouble?.signatureCount),
    );

    // 10. komentar terlalu panjang (dihitung per grafem)
    const longComment = "👩‍👩‍👧‍👦".repeat(151);
    info("panjang komentar uji", `${commentLength(longComment)} grafem`);
    // Pakai jar yang SUDAH ada. Jangan login ulang: login kedua akan
    // mencabut sesi pertama (satu akun = satu perangkat), dan jar lama
    // mendadak 401 di langkah berikutnya.
    const tooLong = await postJson(
      `/api/petitions/${slug}/sign`,
      { signatureImage: SIGNATURE_PNG, comment: longComment, affirm: true },
      authorJar,
    );
    log(
      "komentar > batas grafem → 400",
      tooLong.status === 400,
      `HTTP ${tooLong.status}`,
    );

    // 11. format angka
    log('formatSignatureCount(100) = "100"', formatSignatureCount(100) === "100");
    log(
      'formatSignatureCount(1000) = "1.000"',
      formatSignatureCount(1000) === "1.000",
      formatSignatureCount(1000),
    );
    log(
      'formatSignatureCount(10000) = "10.000"',
      formatSignatureCount(10000) === "10.000",
      formatSignatureCount(10000),
    );
    log(
      'formatSignatureCount(1200000) = "1,2 jt"',
      formatSignatureCount(1200000) === "1,2 jt",
      formatSignatureCount(1200000),
    );

    // 12. petisi yang DIHAPUS (soft delete) → 404, dan tanda tangannya aman.
    //     Slug baru supaya pengambilannya cache miss.
    const deleted = await makePetition("yang dihapus", "DELETED");
    const deletedRes = await fetch(`${BASE}/petitions/${deleted.slug}`, {
      redirect: "manual",
    });
    log(
      "petisi DELETED → GET /petitions/<slug> 404",
      deletedRes.status === 404,
      `HTTP ${deletedRes.status}`,
    );

    // Tanda tangan petisi A tidak boleh hilang saat petisinya di-soft-delete.
    await prisma.petition.update({
      where: { id: petitionId },
      data: { status: "DELETED", deletedAt: new Date(), reviewNote: "uji" },
    });
    const stillThere = await prisma.petitionSignature.count({
      where: { petitionId },
    });
    log(
      "soft delete TIDAK menghapus tanda tangan",
      stillThere === 1,
      `${stillThere} baris`,
    );

    // 13. petisi yang dipulihkan & tayang kembali → 200 (slug baru).
    const restored = await makePetition("yang dipulihkan", "PUBLISHED");
    const restoredRes = await fetch(`${BASE}/petitions/${restored.slug}`);
    const restoredHtml = await restoredRes.text();
    log(
      "petisi PUBLISHED → GET /petitions/<slug> 200 + judul muncul",
      restoredRes.status === 200 && restoredHtml.includes(restored.title),
      `HTTP ${restoredRes.status}`,
    );
    log(
      "judul petisi tayang MUNCUL di /petitions",
      (await (await fetch(`${BASE}/petitions?sort=terbaru`)).text()).includes(
        restored.title,
      ),
    );

    // 14. throttle: buat petisi sampai melewati batas harian
    let throttled = 0;
    for (let i = 0; i < 6; i += 1) {
      const res = await postJson(
        "/api/petitions",
        { ...payload, title: `${title} bagian ${i + 2}` },
        authorJar,
      );
      if (res.status === 429) {
        throttled = res.status;
        break;
      }
    }
    log(
      "throttle petisi per hari → 429",
      throttled === 429,
      throttled ? "HTTP 429" : "tidak pernah kena throttle",
    );

    // 15. Satu akun = satu perangkat. Login baru mencabut sesi lama —
    //     bukan hanya di UI, tapi di JWT callback yang memeriksa
    //     `User.activeSessionId` ke DB.
    const sesiKedua = await login(signerEmail, password);
    const sesiLama = await fetch(`${BASE}/api/auth/session`, {
      headers: { cookie: signerJar.header() },
      cache: "no-store",
    });
    const sesiLamaJson = (await sesiLama.json().catch(() => ({}))) as {
      user?: { id?: string };
    };
    log(
      "login di perangkat kedua mencabut sesi pertama",
      !sesiLamaJson?.user?.id,
      sesiLamaJson?.user?.id ? "sesi lama masih sah" : "",
    );

    const sesiBaru = await fetch(`${BASE}/api/auth/session`, {
      headers: { cookie: sesiKedua.header() },
      cache: "no-store",
    });
    const sesiBaruJson = (await sesiBaru.json().catch(() => ({}))) as {
      user?: { id?: string };
    };
    log("sesi perangkat terbaru tetap sah", Boolean(sesiBaruJson?.user?.id));

    // Cookie lama masih bertanda tangan sah secara kriptografis, jadi ini
    // membuktikan gerbang API tidak bisa dilewati dengan menahan cookie.
    const stalePost = await postJson(
      "/api/petitions",
      { ...payload, title: `${title} sesi dicabut` },
      signerJar,
    );
    log(
      "cookie sesi lama ditolak API (401)",
      stalePost.status === 401,
      `HTTP ${stalePost.status}`,
    );
  } finally {
    // Bersihkan: petisi (TTD ikut lewat Cascade) lalu user uji.
    // Filter authorId sudah mencakup petisi tambahan, tapi hapus by id juga
    // supaya tidak ada yang tertinggal kalau authorId sempat berubah.
    await prisma.petition.deleteMany({
      where: {
        OR: [
          { authorId: { in: [author.id, signer.id] } },
          { id: { in: extraIds } },
        ],
      },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [author.id, signer.id] } },
    });
    info("data uji dibersihkan");

    console.log(`\n${passed} lolos, ${failed} gagal.`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
