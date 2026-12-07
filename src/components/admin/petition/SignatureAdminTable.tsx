import Image from "next/image";
import { Eye, EyeOff, ShieldAlert, ShieldCheck } from "lucide-react";
import { toggleSignatureComment } from "@/app/admin/petitions/actions";
import { verifySignature } from "@/lib/petition-signature";

/**
 * Daftar tanda tangan untuk admin.
 *
 * Ini SATU-SATUNYA tempat goresan tanda tangan ditampilkan — halaman publik
 * hanya menampilkan nama dan komentarnya.
 *
 * Kolom "Integritas" menghitung ulang HMAC-SHA256 dari baris yang tersimpan
 * dan membandingkannya dengan `signatureHash`. "Tidak cocok" berarti baris
 * itu diubah di luar aplikasi.
 */

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

export type AdminSignature = {
  id: string;
  petitionId: string;
  userId: string;
  signerName: string;
  signerEmail: string;
  comment: string | null;
  signatureImage: string | null;
  signatureHash: string;
  isPublic: boolean;
  createdAt: Date;
};

export default function SignatureAdminTable({
  signatures,
  total,
}: {
  signatures: AdminSignature[];
  total: number;
}) {
  if (signatures.length === 0) {
    return (
      <p className="rounded-card border border-dashed border-line bg-white px-6 py-10 text-center text-sm text-ink-mute">
        Belum ada tanda tangan.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-ink-mute">
        {total} tanda tangan. Goresan tanda tangan hanya terlihat di halaman ini.
      </p>

      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white">
        {signatures.map((signature) => {
          const intact = verifySignature(
            {
              petitionId: signature.petitionId,
              userId: signature.userId,
              signerEmail: signature.signerEmail,
              comment: signature.comment ?? "",
              signatureImage: signature.signatureImage ?? "",
              createdAtIso: signature.createdAt.toISOString(),
            },
            signature.signatureHash,
          );

          return (
            <li key={signature.id} className="flex flex-wrap gap-4 p-4">
              <div className="w-40 shrink-0">
                {signature.signatureImage ? (
                  <Image
                    src={signature.signatureImage}
                    alt={`Tanda tangan ${signature.signerName}`}
                    width={160}
                    height={53}
                    unoptimized
                    className="h-auto w-full rounded border border-line bg-white"
                  />
                ) : (
                  <span className="block rounded border border-dashed border-line px-2 py-4 text-center text-[11px] text-ink-mute">
                    tanpa goresan
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">
                  {signature.signerName}
                </p>
                <p className="text-xs text-ink-mute">
                  {signature.signerEmail} · {DATE_FMT.format(signature.createdAt)}
                </p>

                {signature.comment ? (
                  <p
                    className={`mt-2 text-sm ${
                      signature.isPublic
                        ? "text-ink"
                        : "text-ink-mute line-through"
                    }`}
                  >
                    {signature.comment}
                  </p>
                ) : (
                  <p className="mt-2 text-xs italic text-ink-mute">
                    tanpa komentar
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      intact ? "text-green-700" : "text-red-600"
                    }`}
                  >
                    {intact ? (
                      <>
                        <ShieldCheck size={13} /> Integritas cocok
                      </>
                    ) : (
                      <>
                        <ShieldAlert size={13} /> Integritas TIDAK cocok
                      </>
                    )}
                  </span>

                  {signature.comment ? (
                    <form action={toggleSignatureComment}>
                      <input
                        type="hidden"
                        name="signatureId"
                        value={signature.id}
                      />
                      <input
                        type="hidden"
                        name="petitionId"
                        value={signature.petitionId}
                      />
                      <input
                        type="hidden"
                        name="makePublic"
                        value={signature.isPublic ? "0" : "1"}
                      />
                      <button
                        type="submit"
                        className="inline-flex min-h-8 items-center gap-1 rounded-full border border-line px-3 py-1 text-[11px] font-medium text-ink hover:bg-surface"
                      >
                        {signature.isPublic ? (
                          <>
                            <EyeOff size={12} /> Sembunyikan komentar
                          </>
                        ) : (
                          <>
                            <Eye size={12} /> Tampilkan komentar
                          </>
                        )}
                      </button>
                    </form>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="text-[11px] leading-relaxed text-ink-mute">
        Menyembunyikan komentar <strong>tidak</strong> mengurangi jumlah tanda
        tangan — orangnya memang sah menandatangani.
      </p>
    </div>
  );
}
