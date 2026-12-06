import Link from "next/link";
import { ExternalLink, MapPin, Target } from "lucide-react";
import { prisma } from "@/lib/prisma";
import PetitionStatusBadge from "@/components/petition/petition-status";
import PetitionProgress from "@/components/petition/PetitionProgress";
import PetitionShare from "@/components/petition/PetitionShare";
import { petitionTopicLabel } from "@/lib/petition-topics";
import { formatSignatureCount } from "@/lib/number-format";
import type { PetitionStatus } from "../../../prisma/generated/prisma/client";

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

/** WHERE "Petisi Saya": hanya milik `authorId`, opsional per status. */
export function myPetitionsWhere(authorId: string, status: PetitionStatus | null) {
  return { authorId, ...(status ? { status } : {}) };
}

/** Petisi milik user (terbaru dulu) — render awal & infinite scroll. */
export function findMyPetitions(
  authorId: string,
  status: PetitionStatus | null,
  skip: number,
  take: number,
) {
  return prisma.petition.findMany({
    where: myPetitionsWhere(authorId, status),
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip,
    take,
  });
}

type Row = Awaited<ReturnType<typeof findMyPetitions>>[number];

/** Satu baris di "Petisi Saya". */
export function MyPetitionItem({ petition }: { petition: Row }) {
  return (
  <li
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
          href={`/petitions/${petition.slug}`}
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
  );
}
