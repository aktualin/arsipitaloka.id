import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Megaphone, Search, X } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/require-admin";
import Pagination from "@/components/Pagination";
import PageLoader from "@/components/PageLoader";
import PetitionRowActions from "@/components/admin/petition/PetitionRowActions";
import PetitionStatusBadge, {
  petitionStatusFromSlug,
  PETITION_STATUS_SLUG,
} from "@/components/petition/petition-status";
import { petitionTopicLabel } from "@/lib/petition-topics";
import { clampPage, parsePage, parsePerPage } from "@/lib/pagination";
import { formatSignatureCount } from "@/lib/number-format";
import type { Prisma } from "../../../../prisma/generated/prisma/client";

/**
 * `/admin/petitions` — moderasi petisi buatan user.
 *
 * Route KHUSUS, bukan entitas CRUD generik (`/admin/[entity]`), karena:
 *  - alurnya berbasis status (setujui / tarik / hapus / pulihkan), sedangkan
 *    tabel generik hanya punya "Ubah" dan "Hapus";
 *  - `pruneEmpty()` di jalur generik membuang `null`/`""`, jadi `reviewNote`
 *    tidak akan pernah bisa dikosongkan;
 *  - admin tidak boleh mengubah `slug` (URL publik) atau `authorId`.
 *
 * Konsekuensinya "petisi" WAJIB terdaftar di `ADMIN_PAGES` di
 * `src/proxy.ts` — tanpa itu path ini di-redirect 307 ke `/admin`.
 */

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

type SearchParams = {
  status?: string;
  q?: string;
  page?: string;
  per?: string;
  flash?: string;
};

export default function AdminPetitionsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminPetitionsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminPetitionsContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();

  // `notFound()` TIDAK boleh dipakai di sini: halaman ini di dalam
  // <Suspense> milik layout admin, dan lemparan di dalam boundary itu
  // menghasilkan HTTP 200 dengan shell kosong.
  const admin = await requireAdmin();
  if (!admin) redirect("/login?callbackUrl=/admin/petitions");

  const sp = await searchParams;
  const status = petitionStatusFromSlug(sp.status);
  const statusSlug = status ? PETITION_STATUS_SLUG[status] : undefined;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const perPage = parsePerPage(sp.per);

  const where: Prisma.PetitionWhereInput = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { decisionMaker: { contains: q, mode: "insensitive" } },
            { author: { name: { contains: q, mode: "insensitive" } } },
            { author: { email: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [total, counts] = await Promise.all([
    prisma.petition.count({ where }),
    prisma.petition.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const page = clampPage(parsePage(sp.page), total, perPage);

  const petitions = await prisma.petition.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    skip: (page - 1) * perPage,
    take: perPage,
    include: { author: { select: { name: true, email: true } } },
  });

  const countOf = (value: string) =>
    counts.find((c) => c.status === value)?._count._all ?? 0;

  const tabs = [
    { label: "Semua", slug: undefined, count: counts.reduce((a, c) => a + c._count._all, 0) },
    {
      label: "Menunggu Tinjauan",
      slug: PETITION_STATUS_SLUG.ON_REVIEW,
      count: countOf("ON_REVIEW"),
    },
    {
      label: "Tayang",
      slug: PETITION_STATUS_SLUG.PUBLISHED,
      count: countOf("PUBLISHED"),
    },
    {
      label: "Dihapus",
      slug: PETITION_STATUS_SLUG.DELETED,
      count: countOf("DELETED"),
    },
  ];

  const flash = sp.flash ?? "";
  const flashOk = flash.startsWith("ok:");
  const flashText = flash.slice(flash.indexOf(":") + 1);

  function hrefFor(slug?: string) {
    const params = new URLSearchParams();
    if (slug) params.set("status", slug);
    if (q) params.set("q", q);
    const qs = params.toString();
    return qs ? `/admin/petitions?${qs}` : "/admin/petitions";
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-heading text-xl font-bold text-black sm:text-2xl">
          Petisi
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Petisi dikirim user dan masuk sebagai <em>Menunggu Tinjauan</em>.
          Selama belum disetujui, URL publiknya membalas 404.
        </p>
      </header>

      {flash ? (
        <p
          className={`rounded-lg px-4 py-3 text-sm ${
            flashOk ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"
          }`}
          role="status"
        >
          {flashText}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const active = (sp.status ?? undefined) === tab.slug;
          return (
            <Link
              key={tab.label}
              href={hrefFor(tab.slug)}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition ${
                active
                  ? "bg-maroon-dark text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              {tab.label}
              <span
                className={`rounded-full px-1.5 text-[11px] ${
                  active ? "bg-white/20" : "bg-white text-neutral-500"
                }`}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </div>

      <form method="get" className="flex max-w-md gap-2">
        {statusSlug ? (
          <input type="hidden" name="status" value={statusSlug} />
        ) : null}
        <div className="relative flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
          />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Cari judul, tujuan, atau pembuat…"
            aria-label="Cari petisi"
            className="min-h-9 w-full rounded-full border border-neutral-300 pl-9 pr-3 text-sm outline-none focus:border-maroon"
          />
        </div>
        <button
          type="submit"
          className="inline-flex min-h-9 items-center rounded-full bg-neutral-900 px-4 text-sm font-medium text-white"
        >
          Cari
        </button>
        {q ? (
          <Link
            href={hrefFor(statusSlug).replace(/[?&]q=[^&]*/, "")}
            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-neutral-300 px-3 text-sm text-neutral-600"
          >
            <X size={13} /> Hapus
          </Link>
        ) : null}
      </form>

      {petitions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center">
          <Megaphone size={32} className="mx-auto text-neutral-300" />
          <p className="mt-3 text-sm text-neutral-600">
            Tidak ada petisi pada filter ini.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
          <ul className="divide-y divide-neutral-200">
            {petitions.map((petition) => (
              <li key={petition.id} className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <PetitionStatusBadge status={petition.status} />
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] text-neutral-600">
                    {petitionTopicLabel(petition.topic)}
                  </span>
                  <span className="text-[11px] text-neutral-400">
                    {DATE_FMT.format(petition.createdAt)}
                  </span>
                  <span className="text-[11px] text-neutral-400">
                    · {formatSignatureCount(petition.signatureCount)} TTD / target{" "}
                    {formatSignatureCount(petition.goal)}
                  </span>
                </div>

                <h2 className="mt-2 text-sm font-semibold leading-snug text-neutral-900">
                  {petition.title}
                </h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Kepada <span className="text-neutral-700">{petition.decisionMaker}</span>
                  {" · oleh "}
                  <span className="text-neutral-700">{petition.author.name}</span>{" "}
                  ({petition.author.email})
                </p>
                {petition.reviewNote ? (
                  <p className="mt-2 rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                    Catatan: {petition.reviewNote}
                  </p>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <PetitionRowActions
                    id={petition.id}
                    status={petition.status}
                    statusSlug={statusSlug}
                  />
                  {petition.status === "PUBLISHED" ? (
                    <Link
                      href={`/petitions/${petition.slug}`}
                      target="_blank"
                      className="inline-flex min-h-8 items-center rounded-full border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                    >
                      Lihat publik
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Pagination
        basePath="/admin/petitions"
        page={page}
        perPage={perPage}
        total={total}
        params={{ status: statusSlug, q: q || undefined, per: String(perPage) }}
        label="petisi"
      />
    </div>
  );
}
