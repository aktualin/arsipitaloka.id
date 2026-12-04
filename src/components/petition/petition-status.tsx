import type { PetitionStatus } from "../../../prisma/generated/prisma/client";

/**
 * Label & gaya badge status petisi.
 *
 * Warna tidak pernah jadi satu-satunya pembawa makna — badge selalu memuat
 * teks statusnya (aturan aksesibilitas proyek).
 */

export const PETITION_STATUS_LABEL: Record<PetitionStatus, string> = {
  ON_REVIEW: "Menunggu tinjauan",
  PUBLISHED: "Tayang",
  DELETED: "Dihapus / ditolak",
};

const BADGE_CLASS: Record<PetitionStatus, string> = {
  ON_REVIEW: "bg-amber-100 text-amber-800",
  PUBLISHED: "bg-green-100 text-green-800",
  DELETED: "bg-red-100 text-red-800",
};

/** Slug status di URL admin (`?status=on-review`). */
export const PETITION_STATUS_SLUG: Record<PetitionStatus, string> = {
  ON_REVIEW: "on-review",
  PUBLISHED: "published",
  DELETED: "deleted",
};

/** Kebalikannya: slug URL → status enum. Nilai asing dibalas null. */
export function petitionStatusFromSlug(
  value: string | null | undefined,
): PetitionStatus | null {
  const slug = String(value ?? "").trim();
  const entry = Object.entries(PETITION_STATUS_SLUG).find(
    ([, s]) => s === slug,
  );
  return entry ? (entry[0] as PetitionStatus) : null;
}

export default function PetitionStatusBadge({
  status,
  className = "",
}: {
  status: PetitionStatus;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${BADGE_CLASS[status]} ${className}`}
    >
      {PETITION_STATUS_LABEL[status]}
    </span>
  );
}
