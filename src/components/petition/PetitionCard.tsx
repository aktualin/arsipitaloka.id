import Image from "next/image";
import Link from "next/link";
import { Megaphone, MapPin, Target } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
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
    <Card as="article" interactive className="group">
      <Link
        href={href}
        className="relative block aspect-[16/9] overflow-hidden bg-maroon-50"
        aria-label={petition.title}
      >
        {petition.coverUrl ? (
          <Image
            src={petition.coverUrl}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-maroon/30">
            <Megaphone size={40} />
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge tone="maroon">{petitionTopicLabel(petition.topic)}</Badge>
          {petition.location ? (
            <span className="inline-flex items-center gap-1 text-xs text-ink-mute">
              <MapPin size={12} aria-hidden />
              {petition.location}
            </span>
          ) : null}
        </div>

        <h3 className="mt-3 line-clamp-2 text-base font-semibold leading-snug text-ink">
          <Link href={href} className="hover:text-maroon">
            {petition.title}
          </Link>
        </h3>

        <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-ink-mute">
          <Target size={12} aria-hidden className="shrink-0" />
          <span className="truncate">
            Kepada: <span className="text-ink-soft">{petition.decisionMaker}</span>
          </span>
        </p>

        {petition.excerpt ? (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">
            {petition.excerpt}
          </p>
        ) : null}

        <div className="mt-auto pt-4">
          <PetitionProgress
            count={petition.signatureCount}
            goal={petition.goal}
            size="sm"
          />
          <Link href={href} className={buttonClass("primary", "md", "mt-4 w-full")}>
            Tandatangani Petisi
          </Link>
        </div>
      </div>
    </Card>
  );
}
