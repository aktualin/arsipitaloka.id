import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { Megaphone, PenLine } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/library";
import PageLoader from "@/components/PageLoader";
import {
  petitionStatusFromSlug,
  PETITION_STATUS_SLUG,
} from "@/components/petition/petition-status";
import { INFINITE_PAGE_SIZE } from "@/lib/pagination";
import InfiniteList from "@/components/InfiniteList";
import {
  findMyPetitions,
  MyPetitionItem,
  myPetitionsWhere,
} from "@/components/account/MyPetitionItem";
import { loadMoreMyPetitions } from "@/components/account/load-more";
import { buildPrivateMetadata } from "@/lib/seo";

export const metadata = buildPrivateMetadata({
  title: "Petisi Saya",
  description: "Daftar petisi yang Anda buat dan tandatangani di Arsip Pitaloka.",
  path: "/account/petitions",
});

type SearchParams = {
  status?: string;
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

  const user = await requireUser("/account/petitions");
  const sp = await searchParams;

  const status = petitionStatusFromSlug(sp.status);
  const [total, petitions] = await Promise.all([
    prisma.petition.count({ where: myPetitionsWhere(user.id, status) }),
    findMyPetitions(user.id, status, 0, INFINITE_PAGE_SIZE),
  ]);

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
          href="/petitions/new"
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
            ? `/account/petitions?status=${filter.value}`
            : "/account/petitions";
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
        <InfiniteList
          key={sp.status ?? "semua"}
          className="space-y-4"
          initialCount={petitions.length}
          total={total}
          loadMore={loadMoreMyPetitions.bind(null, sp.status ?? "")}
          label="petisi"
        >
          {petitions.map((petition) => (
            <MyPetitionItem key={petition.id} petition={petition} />
          ))}
        </InfiniteList>
      )}

    </div>
  );
}
