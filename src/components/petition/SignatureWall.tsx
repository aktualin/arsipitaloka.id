import { MessageSquareQuote } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { INFINITE_PAGE_SIZE } from "@/lib/pagination";
import InfiniteList from "@/components/InfiniteList";
import { loadMoreSignatures } from "@/components/petition/load-more";

/**
 * Daftar "Alasan menandatangani" — nama penanda tangan + komentarnya.
 *
 * Yang TIDAK pernah muncul di sini: gambar goresan tanda tangan dan alamat
 * email. Goresannya hanya terlihat di `/admin/petitions/<id>`.
 *
 * Komentar adalah TEKS BIASA, bukan rich-text: dirender sebagai `{comment}`
 * sehingga React yang meng-escape-nya. Tidak boleh ada
 * `dangerouslySetInnerHTML` di sini, dan `sanitizeRichText()` juga salah
 * tempat — ia akan membuang tanda `<` yang user maksudkan sebagai teks.
 *
 * 5 alasan pertama dirender server, sisanya dimuat per 5 saat di-scroll
 * (`loadMoreSignatures`, yang hanya melayani petisi berstatus PUBLISHED).
 */

/** Hanya komentar yang tidak disembunyikan admin, dan yang memang ada. */
export function publicSignatureWhere(petitionId: string) {
  return { petitionId, isPublic: true, comment: { not: null } } as const;
}

export function findPublicSignatures(petitionId: string, skip: number, take: number) {
  return prisma.petitionSignature.findMany({
    where: publicSignatureWhere(petitionId),
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip,
    take,
    select: { id: true, signerName: true, comment: true, createdAt: true },
  });
}

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

export default async function SignatureWall({
  petitionId,
}: {
  petitionId: string;
  /** @deprecated tidak dipakai lagi (infinite scroll). */
  slug?: string;
  page?: string;
}) {
  const [total, signatures] = await Promise.all([
    prisma.petitionSignature.count({ where: publicSignatureWhere(petitionId) }),
    findPublicSignatures(petitionId, 0, INFINITE_PAGE_SIZE),
  ]);

  if (total === 0) {
    return (
      <section className="mt-10">
        <h2 className="font-heading text-lg font-bold text-black">
          Alasan menandatangani
        </h2>
        <p className="mt-3 rounded-xl border border-dashed border-neutral-300 px-5 py-8 text-center text-sm text-neutral-500">
          Belum ada yang menuliskan alasannya. Jadilah yang pertama.
        </p>
      </section>
    );
  }

  return (
    <section className="mt-10">
      <h2 className="font-heading text-lg font-bold text-black">
        Alasan menandatangani
      </h2>
      <p className="mt-0.5 text-xs text-neutral-500">
        {total} orang menuliskan alasannya.
      </p>

      <div className="mt-4">
        <InfiniteList
          className="space-y-3"
          initialCount={signatures.length}
          total={total}
          loadMore={loadMoreSignatures.bind(null, petitionId)}
          label="alasan"
        >
          {signatures.map((signature) => (
            <SignatureItem key={signature.id} signature={signature} />
          ))}
        </InfiniteList>
      </div>
    </section>
  );
}

type SignatureRow = Awaited<ReturnType<typeof findPublicSignatures>>[number];

/** Satu alasan menandatangani (teks biasa, di-escape React). */
export function SignatureItem({ signature }: { signature: SignatureRow }) {
  return (
    <div
      className="rounded-xl border border-neutral-200 bg-white p-4"
    >
      <div className="flex items-start gap-3">
        <MessageSquareQuote
          size={16}
          className="mt-0.5 shrink-0 text-maroon/60"
          aria-hidden
        />
        <div className="min-w-0">
          {/* Teks biasa — React meng-escape otomatis. */}
          <p className="text-sm leading-relaxed text-neutral-800">
            {signature.comment}
          </p>
          <p className="mt-1.5 text-xs text-neutral-500">
            {signature.signerName} · {DATE_FMT.format(signature.createdAt)}
          </p>
        </div>
      </div>
    </div>
  );
}
