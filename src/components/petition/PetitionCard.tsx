import Image from "next/image";
import Link from "next/link";
import { Megaphone, MapPin, Target } from "lucide-react";
import PetitionProgress from "@/components/petition/PetitionProgress";
import { petitionTopicLabel } from "@/lib/petition-topics";
import type { Petition } from "../../../prisma/generated/prisma/client";

/** Data minimum untuk kartu petisi. */
export type PetitionCardData = Pick<
  Petition,
  | "id"
  | "slug"
  | "title"
  | "excerpt"
  | "coverUrl"
  | "decisionMaker"
  | "topic"
  | "location"
  | "goal"
  | "signatureCount"
>;

/**
 * Kartu petisi di daftar `/petitions`.
 *
 * Mengikuti aturan kartu proyek: `flex h-full flex-col`, badan
 * `flex flex-1 flex-col`, dan baris aksi `mt-auto` + tombol `h-9` supaya
 * tinggi antar-kartu sama dan tombolnya sebaris.
 */
export default function PetitionCard({
  petition,
}: {
  petition: PetitionCardData;
}) {
  const href = `/petitions/${petition.slug}`;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white transition hover:border-maroon/40 hover:shadow-sm">
      <Link
        href={href}
        className="relative block aspect-[16/9] overflow-hidden bg-neutral-100"
        aria-label={petition.title}
      >
        {petition.coverUrl ? (
          <Image
            src={petition.coverUrl}
            alt={petition.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition group-hover:scale-105"
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-neutral-300">
            <Megaphone size={40} />
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-neutral-500">
          <span className="rounded-full bg-maroon/10 px-2 py-0.5 font-medium text-maroon-dark">
            {petitionTopicLabel(petition.topic)}
          </span>
          {petition.location ? (
            <span className="inline-flex items-center gap-1">
              <MapPin size={11} />
              {petition.location}
            </span>
          ) : null}
        </p>

        <h3 className="mt-2 line-clamp-2 text-base font-semibold leading-snug text-neutral-900">
          <Link href={href} className="hover:text-maroon">
            {petition.title}
          </Link>
        </h3>

        <p className="mt-1.5 line-clamp-1 inline-flex items-center gap-1 text-xs text-neutral-500">
          <Target size={12} className="shrink-0" />
          <span className="truncate">
            Kepada: <span className="text-neutral-700">{petition.decisionMaker}</span>
          </span>
        </p>

        {petition.excerpt ? (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-neutral-600">
            {petition.excerpt}
          </p>
        ) : null}

        <div className="mt-auto pt-4">
          <PetitionProgress
            count={petition.signatureCount}
            goal={petition.goal}
            size="sm"
          />
          <Link
            href={href}
            className="mt-3 flex h-9 items-center justify-center rounded-full bg-maroon-dark px-4 text-sm font-medium text-white transition hover:bg-maroon active:scale-95"
          >
            <span className="truncate">Tandatangani Petisi</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
