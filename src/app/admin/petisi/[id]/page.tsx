import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/require-admin";
import PageLoader from "@/components/PageLoader";
import PetitionEditForm from "@/components/admin/petition/PetitionEditForm";
import SignatureAdminTable from "@/components/admin/petition/SignatureAdminTable";
import PetitionStatusBadge from "@/components/petition/petition-status";
import Pagination from "@/components/Pagination";
import { savePetition } from "@/app/admin/petisi/actions";
import { clampPage, parsePage, parsePerPage } from "@/lib/pagination";
import { sanitizeRichText, RICH_TEXT_CLASS } from "@/lib/sanitize-html";

export const metadata = {
  title: "Ubah Petisi — Arsip Pitaloka",
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; per?: string; flash?: string }>;
};

export default function AdminPetitionEditPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminPetitionEditContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminPetitionEditContent({ params, searchParams }: Props) {
  await connection();

  const admin = await requireAdmin();
  if (!admin) redirect("/login?callbackUrl=/admin/petisi");

  const { id } = await params;
  const sp = await searchParams;

  const petition = await prisma.petition.findUnique({
    where: { id },
    include: { author: { select: { name: true, email: true } } },
  });

  // Di dalam boundary <Suspense> layout admin, `notFound()` menghasilkan
  // HTTP 200 dengan shell kosong — pakai redirect.
  if (!petition) {
    redirect(
      `/admin/petisi?flash=${encodeURIComponent("err:Petisi tidak ditemukan.")}`,
    );
  }

  const perPage = parsePerPage(sp.per);
  const totalSignatures = await prisma.petitionSignature.count({
    where: { petitionId: petition.id },
  });
  const page = clampPage(parsePage(sp.page), totalSignatures, perPage);

  const signatures = await prisma.petitionSignature.findMany({
    where: { petitionId: petition.id },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * perPage,
    take: perPage,
  });

  const flash = sp.flash ?? "";
  const flashOk = flash.startsWith("ok:");
  const flashText = flash.slice(flash.indexOf(":") + 1);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/petisi"
          className="inline-flex h-9 items-center gap-1.5 text-sm text-neutral-500 transition hover:text-maroon"
        >
          <ArrowLeft size={15} />
          Daftar petisi
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="font-heading text-xl font-bold text-black sm:text-2xl">
            Ubah Petisi
          </h1>
          <PetitionStatusBadge status={petition.status} />
        </div>
        <p className="mt-1 text-sm text-neutral-500">
          Dibuat oleh {petition.author.name} ({petition.author.email})
        </p>
      </div>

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

      <div className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-6">
        <PetitionEditForm
          action={savePetition}
          petition={{
            id: petition.id,
            slug: petition.slug,
            title: petition.title,
            excerpt: petition.excerpt,
            body: petition.body,
            coverUrl: petition.coverUrl,
            decisionMaker: petition.decisionMaker,
            topic: petition.topic,
            location: petition.location,
            goal: petition.goal,
            reviewNote: petition.reviewNote,
          }}
        />
      </div>

      {/* Pratinjau isi: dirender dengan sanitizer & kelas yang sama persis
          dengan halaman publik, jadi admin melihat hasil akhirnya tanpa
          perlu URL pratinjau terpisah. */}
      <section>
        <h2 className="font-heading text-base font-bold text-black">
          Pratinjau isi
        </h2>
        <p className="mt-0.5 text-xs text-neutral-500">
          Dirender memakai sanitizer yang sama dengan halaman publik.
        </p>
        <div className="mt-3 rounded-xl border border-neutral-200 bg-white p-4 sm:p-6">
          {petition.body ? (
            <div
              className={`text-sm leading-relaxed text-neutral-800 ${RICH_TEXT_CLASS}`}
              dangerouslySetInnerHTML={{
                __html: sanitizeRichText(petition.body),
              }}
            />
          ) : (
            <p className="text-sm text-neutral-400">Isi petisi masih kosong.</p>
          )}
        </div>
      </section>

      <section>
        <h2 className="font-heading text-base font-bold text-black">
          Tanda tangan
        </h2>
        <div className="mt-3 space-y-4">
          <SignatureAdminTable
            signatures={signatures.map((signature) => ({
              id: signature.id,
              petitionId: signature.petitionId,
              userId: signature.userId,
              signerName: signature.signerName,
              signerEmail: signature.signerEmail,
              comment: signature.comment,
              signatureImage: signature.signatureImage,
              signatureHash: signature.signatureHash,
              isPublic: signature.isPublic,
              createdAt: signature.createdAt,
            }))}
            total={totalSignatures}
          />
          <Pagination
            basePath={`/admin/petisi/${petition.id}`}
            page={page}
            perPage={perPage}
            total={totalSignatures}
            params={{ per: String(perPage) }}
            label="tanda tangan"
          />
        </div>
      </section>
    </div>
  );
}
