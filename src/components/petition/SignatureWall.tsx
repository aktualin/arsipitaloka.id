import { MessageSquareQuote } from "lucide-react";
import { prisma } from "@/lib/prisma";
import Pagination from "@/components/Pagination";
import { clampPage, parsePage } from "@/lib/pagination";

/**
 * Daftar "Alasan menandatangani" — nama penanda tangan + komentarnya.
 *
 * Yang TIDAK pernah muncul di sini: gambar goresan tanda tangan dan alamat
 * email. Goresannya hanya terlihat di `/admin/petisi/<id>`.
 *
 * Komentar adalah TEKS BIASA, bukan rich-text: dirender sebagai `{comment}`
 * sehingga React yang meng-escape-nya. Tidak boleh ada
 * `dangerouslySetInnerHTML` di sini, dan `sanitizeRichText()` juga salah
 * tempat — ia akan membuang tanda `<` yang user maksudkan sebagai teks.
 *
 * Paginasi memakai query `?page=` (aturan paginasi proyek). Halaman petisi
 * tidak punya daftar lain yang berpaginasi, jadi tidak ada tabrakan.
 * Paginasi dilakukan di server (`skip`/`take` + `count`), bukan di client.
 */

const PER_PAGE = 10;

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

export default async function SignatureWall({
  petitionId,
  slug,
  page: pageParam,
}: {
  petitionId: string;
  slug: string;
  page?: string;
}) {
  // Hanya komentar yang tidak disembunyikan admin, dan yang memang ada.
  const where = {
    petitionId,
    isPublic: true,
    comment: { not: null },
  } as const;

  const total = await prisma.petitionSignature.count({ where });
  const page = clampPage(parsePage(pageParam), total, PER_PAGE);

  const signatures = await prisma.petitionSignature.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PER_PAGE,
    take: PER_PAGE,
    select: {
      id: true,
      signerName: true,
      comment: true,
      createdAt: true,
    },
  });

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

      <ul className="mt-4 space-y-3">
        {signatures.map((signature) => (
          <li
            key={signature.id}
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
          </li>
        ))}
      </ul>

      {total > PER_PAGE ? (
        <div className="mt-5">
          <Pagination
            basePath={`/petisi/${slug}`}
            page={page}
            perPage={PER_PAGE}
            total={total}
            params={{}}
            label="alasan"
          />
        </div>
      ) : null}
    </section>
  );
}
