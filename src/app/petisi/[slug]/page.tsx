import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { CalendarDays, MapPin, Target, UserRound } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import JsonLd from "@/components/seo/JsonLd";
import {
  PetitionMiniFooter,
  PetitionMiniHeader,
} from "@/components/petition/PetitionChrome";
import PetitionBody from "@/components/petition/PetitionBody";
import PetitionProgress from "@/components/petition/PetitionProgress";
import PetitionShare from "@/components/petition/PetitionShare";
import SignPetitionForm from "@/components/petition/SignPetitionForm";
import SignatureWall from "@/components/petition/SignatureWall";
import {
  petitionDescription,
  petitionJsonLd,
} from "@/components/petition/petition-seo";
import { getPetitionPolicy } from "@/lib/petition-settings";
import { getSettingsSafe } from "@/lib/site-settings";
import { petitionTopicLabel } from "@/lib/petition-topics";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";
import { formatSignatureCount } from "@/lib/number-format";
import { sanitizeRichText } from "@/lib/sanitize-html";

/**
 * `/petisi/<slug>` — halaman petisi publik. Putih, tanpa navbar.
 *
 * ## Kenapa 404-nya sungguhan
 *
 * Pola halaman artikel memanggil `notFound()` di dalam `<Suspense>`, dan di
 * sana lemparan itu menghasilkan **HTTP 200** dengan halaman 404 (shell-nya
 * sudah ter-flush). Syarat fitur ini mengharuskan slug yang belum tayang
 * membalas **404 sungguhan**, jadi pencarian barisnya dilakukan di **luar**
 * boundary lewat `getPublishedPetition()`, dan route ini di-set blocking
 * (`instant = false`, lihat di bawah).
 *
 * ## Konsekuensi: tidak ada `?preview=1`
 *
 * Mode pratinjau butuh `auth()` — API dinamis — di luar boundary, dan itu
 * akan merusak 404 di atas. Pratinjau tidak diperlukan di sini: admin
 * melihat hasil akhir di `/admin/petisi/<id>`, yang merender `PetitionBody`
 * dan sanitizer yang sama persis.
 */

/**
 * Route ini SENGAJA blocking (tanpa shell statis).
 *
 * CLAUDE.md melarang `export const instant = false` secara umum, dan itu
 * benar untuk halaman seperti beranda. Di sini pengecualiannya disengaja,
 * karena ketiga pilihan yang ditawarkan Next.js saling menutup:
 *
 * - **stream** (baca `params` di dalam `<Suspense>`) → shell sudah ter-flush
 *   saat `notFound()` dilempar, jadi statusnya **200** dengan halaman 404.
 *   Itu yang terjadi pada `/artikel/[slug]` dan kawan-kawan, dan itu yang
 *   TIDAK boleh terjadi di sini: petisi yang belum disetujui harus membalas
 *   **404 sungguhan**.
 * - **cache** → `params` tidak bisa di-cache; hanya hasil query-nya yang
 *   bisa (lihat `getPublishedPetition`).
 * - **block** → pilihan ini.
 *
 * Biayanya kecil: satu query ber-indeks per permintaan, dan yang hilang
 * hanya shell instan.
 */
export const instant = false;

/**
 * Ambil petisi yang SUDAH TAYANG.
 *
 * SENGAJA TIDAK di-cache. Sebelumnya fungsi ini memakai `"use cache"` +
 * `cacheTag("petisi")`, dan hasilnya: begitu seorang pengunjung membuka slug
 * yang belum tayang, hasil "tidak ditemukan" ikut tersimpan di cache — lalu
 * setelah admin menyetujui petisinya, halaman publik **tetap 404** meskipun
 * statusnya sudah PUBLISHED di admin. Uji browser (`test:petition:browser`)
 * menangkap persis kasus itu.
 *
 * Route ini memang sudah blocking (`instant = false`) karena harus bisa
 * membalas 404 sungguhan, jadi men-cache query-nya tidak memberi banyak
 * keuntungan: satu query ber-indeks per permintaan, dengan imbalan status
 * tayang yang selalu benar.
 */
async function getPublishedPetition(slug: string) {
  // Tautan ke halaman ini di-prefetch (`partialPrefetching`), dan prefetch
  // itu tetap mencoba merender route — di situlah `sanitizeRichText`
  // (isomorphic-dompurify memanggil `new Date()`) meledak sebagai
  // "unstable value … while prerendering". `connection()` menandai render
  // sebagai dinamis, jadi sanitizer hanya jalan saat permintaan sungguhan.
  // Route ini memang blocking (`instant = false`), jadi tidak ada shell
  // statis yang hilang.
  await connection();

  const petition = await prisma.petition.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      id: true,
      slug: true,
      title: true,
      excerpt: true,
      body: true,
      coverUrl: true,
      decisionMaker: true,
      topic: true,
      location: true,
      goal: true,
      signatureCount: true,
      publishedAt: true,
      updatedAt: true,
      author: { select: { name: true } },
    },
  });

  if (!petition) return null;

  // Sanitasi di sini (bukan di komponen) supaya `PetitionBody` menerima HTML
  // yang sudah bersih. `isomorphic-dompurify` memanggil `new Date()`; itu
  // aman karena route ini blocking, bukan di-prerender.
  return { ...petition, bodySafe: sanitizeRichText(petition.body) };
}

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const petition = await getPublishedPetition(slug);

  if (!petition) {
    return buildMetadata({
      title: "Petisi tidak ditemukan",
      description: "Petisi yang Anda cari tidak tersedia.",
      path: `/petisi/${slug}`,
      noIndex: true,
    });
  }

  return buildMetadata({
    title: petition.title,
    description: petitionDescription(petition),
    // Canonical tanpa query string (paginasi alasan bukan URL terpisah).
    path: `/petisi/${petition.slug}`,
    image: petition.coverUrl,
    type: "article",
    publishedTime: petition.publishedAt,
    modifiedTime: petition.updatedAt,
    authors: [petition.author.name],
    keywords: ["petisi", petitionTopicLabel(petition.topic)],
  });
}

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

export default async function PetitionDetailPage({
  params,
  searchParams,
}: Props) {
  const { slug } = await params;

  const petition = await getPublishedPetition(slug);
  // Di LUAR boundary <Suspense> → status HTTP 404 yang sungguhan.
  if (!petition) notFound();

  const settings = await getSettingsSafe();
  const copyright = settings["company.copyright"]?.trim();

  const jsonLd = petitionJsonLd({
    slug: petition.slug,
    title: petition.title,
    excerpt: petition.excerpt,
    body: petition.body,
    coverUrl: petition.coverUrl,
    decisionMaker: petition.decisionMaker,
    signatureCount: petition.signatureCount,
    goal: petition.goal,
    publishedAt: petition.publishedAt,
    updatedAt: petition.updatedAt,
    authorName: petition.author.name,
  });

  return (
    <div className="min-h-screen bg-white">
      <PetitionMiniHeader />

      <JsonLd data={jsonLd} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Petisi", path: "/petisi" },
          { name: petition.title, path: `/petisi/${petition.slug}` },
        ])}
      />

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {petition.coverUrl ? (
          <div className="relative mb-6 aspect-[16/9] overflow-hidden rounded-xl bg-neutral-100">
            <Image
              src={petition.coverUrl}
              alt={petition.title}
              fill
              sizes="(max-width: 768px) 100vw, 768px"
              priority
              className="object-cover"
            />
          </div>
        ) : null}

        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
          <Link
            href={`/petisi?topic=${petition.topic}`}
            className="rounded-full bg-maroon/10 px-2.5 py-0.5 font-medium text-maroon-dark transition hover:bg-maroon/20"
          >
            {petitionTopicLabel(petition.topic)}
          </Link>
          {petition.location ? (
            <span className="inline-flex items-center gap-1">
              <MapPin size={12} /> {petition.location}
            </span>
          ) : null}
          {petition.publishedAt ? (
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={12} /> Petisi dibuat pada{" "}
              {DATE_FMT.format(petition.publishedAt)}
            </span>
          ) : null}
        </p>

        <h1 className="font-heading mt-3 text-2xl font-bold leading-tight text-black sm:text-3xl">
          {petition.title}
        </h1>

        {/* Blok tanda tangan utama (urutan mengikuti change.org). */}
        <div className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5">
          <p className="font-heading text-2xl font-bold text-maroon-dark">
            {formatSignatureCount(petition.signatureCount)}
            <span className="ml-1.5 text-sm font-normal text-neutral-500">
              kali ditandatangani
            </span>
          </p>
          <div className="mt-3">
            <PetitionProgress
              count={petition.signatureCount}
              goal={petition.goal}
            />
          </div>
          <a
            href="#tanda-tangan"
            className="mt-4 inline-flex h-11 items-center justify-center rounded-full bg-maroon-dark px-6 text-sm font-medium text-white transition hover:bg-maroon active:scale-95"
          >
            <span className="truncate">Tandatangani Petisi</span>
          </a>

          {/* Halaman ini hanya ada untuk petisi PUBLISHED, jadi tombol bagi
              otomatis baru muncul setelah admin menyetujui. */}
          <div className="mt-4 border-t border-neutral-100 pt-3">
            <PetitionShare slug={petition.slug} title={petition.title} />
          </div>
        </div>

        <section className="mt-8">
          <h2 className="font-heading text-lg font-bold text-black">
            Masalahnya
          </h2>
          <div className="mt-3">
            <PetitionBody safeHtml={petition.bodySafe} />
          </div>
        </section>

        <section className="mt-8 rounded-xl bg-neutral-50 p-4">
          <p className="inline-flex items-center gap-2 text-xs font-medium text-neutral-500">
            <UserRound size={13} /> Pembuka Petisi
          </p>
          <p className="mt-1 text-sm font-semibold text-neutral-900">
            {petition.author.name}
          </p>
        </section>

        <section className="mt-6 rounded-xl border border-neutral-200 p-4">
          <p className="inline-flex items-center gap-2 text-xs font-medium text-neutral-500">
            <Target size={13} /> Pengambil Keputusan
          </p>
          <p className="mt-1 text-sm font-semibold text-neutral-900">
            {petition.decisionMaker}
          </p>
        </section>

        {/* Pulau dinamis: butuh sesi, jadi harus di dalam boundary sendiri
            supaya shell halaman tetap bisa di-prerender. */}
        <section id="tanda-tangan" className="mt-10 scroll-mt-20">
          <h2 className="font-heading text-lg font-bold text-black">
            Tandatangani petisi ini
          </h2>
          <div className="mt-3 rounded-2xl border border-neutral-200 bg-white p-5">
            <Suspense
              fallback={
                <p className="py-6 text-center text-sm text-neutral-400">
                  Memuat formulir…
                </p>
              }
            >
              <SignatureSlot
                petitionId={petition.id}
                slug={petition.slug}
                signatureCount={petition.signatureCount}
              />
            </Suspense>
          </div>
        </section>

        <Suspense
          fallback={
            <p className="mt-10 text-sm text-neutral-400">Memuat alasan…</p>
          }
        >
          <SignatureWallSlot
            petitionId={petition.id}
            slug={petition.slug}
            searchParams={searchParams}
          />
        </Suspense>
      </main>

      <PetitionMiniFooter copyright={copyright} />
    </div>
  );
}

/**
 * Formulir tanda tangan / status sudah menandatangani / CTA masuk.
 *
 * `auth()` membaca cookie, jadi komponen ini WAJIB di dalam `<Suspense>`
 * dan memanggil `await connection()`.
 */
async function SignatureSlot({
  petitionId,
  slug,
  signatureCount,
}: {
  petitionId: string;
  slug: string;
  signatureCount: number;
}) {
  await connection();

  const policy = await getPetitionPolicy();
  if (!policy.enabled) {
    return (
      <p className="text-sm text-neutral-500">
        Penandatanganan sedang dinonaktifkan.
      </p>
    );
  }

  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return (
      <div className="text-center">
        <p className="text-sm text-neutral-600">
          Masuk dulu untuk menandatangani petisi ini.
        </p>
        <Link
          href={`/login?callbackUrl=${encodeURIComponent(`/petisi/${slug}`)}`}
          className="mt-4 inline-flex h-11 items-center justify-center rounded-full bg-maroon-dark px-6 text-sm font-medium text-white transition hover:bg-maroon"
        >
          <span className="truncate">Masuk untuk menandatangani</span>
        </Link>
        <p className="mt-3 text-xs text-neutral-500">
          Belum punya akun?{" "}
          <Link href="/register" className="text-maroon underline">
            Daftar
          </Link>
        </p>
      </div>
    );
  }

  const [user, existing] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, isActive: true },
    }),
    prisma.petitionSignature.findUnique({
      where: { petitionId_userId: { petitionId, userId } },
      select: { createdAt: true, comment: true },
    }),
  ]);

  if (!user || !user.isActive) {
    return (
      <p className="text-sm text-neutral-500">
        Akun Anda tidak aktif, jadi belum bisa menandatangani.
      </p>
    );
  }

  // Sudah menandatangani → tidak ada jalan untuk mengubah. Baris tanda
  // tangan memang tidak pernah di-update (tidak ada route-nya).
  if (existing) {
    return (
      <div>
        <p className="text-sm font-medium text-green-800">
          Anda sudah menandatangani petisi ini pada{" "}
          {DATE_FMT.format(existing.createdAt)}.
        </p>
        {existing.comment ? (
          <p className="mt-2 rounded-lg bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
            “{existing.comment}”
          </p>
        ) : null}
        <p className="mt-3 text-xs text-neutral-500">
          Tanda tangan tidak bisa diubah atau dibatalkan.
        </p>
      </div>
    );
  }

  return (
    <SignPetitionForm
      slug={slug}
      user={{ name: user.name, email: user.email }}
      commentMax={policy.commentMaxChars}
      initialCount={signatureCount}
    />
  );
}

/** Dinding alasan — membaca `?page=`, jadi juga dinamis. */
async function SignatureWallSlot({
  petitionId,
  slug,
  searchParams,
}: {
  petitionId: string;
  slug: string;
  searchParams: Promise<{ page?: string }>;
}) {
  await connection();
  const sp = await searchParams;

  return <SignatureWall petitionId={petitionId} slug={slug} page={sp.page} />;
}
