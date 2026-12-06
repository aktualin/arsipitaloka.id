import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { Megaphone, PenLine, Target, MapPin, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/library";
import Pagination from "@/components/Pagination";
import PageLoader from "@/components/PageLoader";
import PetitionStatusBadge, {
  petitionStatusFromSlug,
  PETITION_STATUS_SLUG,
} from "@/components/petition/petition-status";
import PetitionProgress from "@/components/petition/PetitionProgress";
import PetitionShare from "@/components/petition/PetitionShare";
import { petitionTopicLabel } from "@/lib/petition-topics";
import { clampPage, parsePage, parsePerPage } from "@/lib/pagination";
import { formatSignatureCount } from "@/lib/number-format";
import type { Prisma } from "../../../../prisma/generated/prisma/client";
import { buildPrivateMetadata } from "@/lib/seo";

export const metadata = buildPrivateMetadata({
  title: "Petisi Saya",
  description: "Daftar petisi yang Anda buat dan tandatangani di Arsip Pitaloka.",
  path: "/akun/petisi",
});

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

type SearchParams = {
  status?: string;
  page?: string;
  per?: string;
  flash?: string;
};

export default function AccountPetitionsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<PageLoader />}>
      <AccountPetitionsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AccountPetitionsContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();

  const user = await requireUser("/akun/petisi");
  const sp = await searchParams;

  const status = petitionStatusFromSlug(sp.status);
  const perPage = parsePerPage(sp.per);

  const where: Prisma.PetitionWhereInput = {
    authorId: user.id,
    ...(status ? { status } : {}),
  };

  const total = await prisma.petition.count({ where });
  const page = clampPage(parsePage(sp.page), total, perPage);

  const petitions = await prisma.petition.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * perPage,
    take: perPage,
  });

  const flash = sp.flash ?? "";
  const flashOk = flash.startsWith("ok:");
  const flashText = flash.slice(flash.indexOf(":") + 1);

  const filters: { label: string; value?: string }[] = [
    { label: "Semua" },
    { label: "Menunggu tinjauan", value: PETITION_STATUS_SLUG.ON_REVIEW },
    { label: "Tayang", value: PETITION_STATUS_SLUG.PUBLISHED },
    { label: "Dihapus", value: PETITION_STATUS_SLUG.DELETED },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-bold text-black sm:text-2xl">
            Petisi Saya
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            {total} petisi. Petisi baru ditinjau admin sebelum tayang.
          </p>
        </div>
        <Link
          href="/petisi/buat"
          className="inline-flex h-9 items-center gap-2 rounded-full bg-maroon-dark px-4 text-sm font-medium text-white transition hover:bg-maroon active:scale-95"
        >
          <PenLine size={15} />
          <span className="truncate">Mulai petisi</span>
        </Link>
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

      <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
        {filters.map((filter) => {
          const active = (sp.status ?? undefined) === filter.value;
          const href = filter.value
            ? `/akun/petisi?status=${filter.value}`
            : "/akun/petisi";
          return (
            <Link
              key={filter.label}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-10 shrink-0 items-center rounded-full px-4 text-xs font-medium transition active:scale-95 sm:text-sm ${
                active
                  ? "bg-maroon-dark text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              {filter.label}
            </Link>
          );
        })}
      </div>

      {petitions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center">
          <Megaphone size={36} className="mx-auto text-neutral-300" />
          <p className="mt-3 text-neutral-600">
            {status
              ? "Tidak ada petisi dengan status ini."
              : "Anda belum membuat petisi."}
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {petitions.map((petition) => (
            <li
              key={petition.id}
              className="rounded-xl border border-neutral-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <PetitionStatusBadge status={petition.status} />
                <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] text-neutral-600">
                  {petitionTopicLabel(petition.topic)}
                </span>
                <span className="text-[11px] text-neutral-400">
                  Dibuat {DATE_FMT.format(petition.createdAt)}
                </span>
                {petition.publishedAt ? (
                  <span className="text-[11px] text-neutral-400">
                    · Tayang {DATE_FMT.format(petition.publishedAt)}
                  </span>
                ) : null}
              </div>

              <h2 className="mt-2 text-base font-semibold leading-snug text-neutral-900">
                {petition.title}
              </h2>

              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
                <span className="inline-flex items-center gap-1">
                  <Target size={12} /> {petition.decisionMaker}
                </span>
                {petition.location ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} /> {petition.location}
                  </span>
                ) : null}
              </p>

              {petition.status === "PUBLISHED" ? (
                <div className="mt-3 max-w-sm">
                  <PetitionProgress
                    count={petition.signatureCount}
                    goal={petition.goal}
                    size="sm"
                  />
                </div>
              ) : (
                <p className="mt-3 text-xs text-neutral-500">
                  {formatSignatureCount(petition.signatureCount)} tanda tangan ·
                  target {formatSignatureCount(petition.goal)}
                </p>
              )}

              {petition.reviewNote ? (
                <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                  <strong className="font-semibold">Catatan admin:</strong>{" "}
                  {petition.reviewNote}
                </p>
              ) : null}

              {/* Tautan & tombol bagi publik hanya untuk petisi yang sudah
                  tayang — URL petisi lain memang 404. */}
              {petition.status === "PUBLISHED" ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link
                    href={`/petisi/${petition.slug}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-300 px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 hover:text-maroon active:scale-95"
                  >
                    <ExternalLink size={14} />
                    <span className="truncate">Lihat petisi</span>
                  </Link>
                  <PetitionShare
                    slug={petition.slug}
                    title={petition.title}
                    compact
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <Pagination
        basePath="/akun/petisi"
        page={page}
        perPage={perPage}
        total={total}
        params={{ status: sp.status, per: String(perPage) }}
        label="petisi"
      />
    </div>
  );
}
