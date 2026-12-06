"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PenTool } from "lucide-react";
import SignatureCanvas from "@/components/petition/SignatureCanvas";
import ThankYouOverlay from "@/components/petition/ThankYouOverlay";
import { commentLength } from "@/lib/petition-comment";

/**
 * Form tanda tangan petisi.
 *
 * Nama & email `readOnly` dari sesi (syarat: identitas tidak boleh diketik
 * sendiri). Tombol kirim nonaktif sampai semuanya beres:
 *
 * - kanvas tanda tangan sudah digores,
 * - checkbox pernyataan dicentang,
 * - komentar tidak melebihi batas,
 * - tidak ada permintaan yang sedang berjalan (ini juga yang mencegah
 *   permintaan dobel dari klik berulang).
 *
 * Jaminan sebenarnya bahwa satu akun hanya bisa satu kali tetap ada di DB
 * (`@@unique([petitionId, userId])`); UI hanya membuatnya nyaman.
 */
export default function SignPetitionForm({
  slug,
  user,
  commentMax,
  initialCount,
}: {
  slug: string;
  user: { name: string; email: string };
  commentMax: number;
  initialCount: number;
}) {
  const router = useRouter();

  const [signature, setSignature] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [affirm, setAffirm] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [newCount, setNewCount] = useState<number | null>(null);

  const used = commentLength(comment);
  const tooLong = used > commentMax;
  const disabled =
    !signature || !affirm || tooLong || status === "sending" || status === "done";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (disabled) return;

    setStatus("sending");
    setError(null);

    try {
      const res = await fetch(
        `/api/petitions/${encodeURIComponent(slug)}/sign`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            signatureImage: signature,
            comment,
            affirm,
          }),
        },
      );
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        signatureCount?: number;
        alreadySigned?: boolean;
        error?: string;
      };

      if (res.status === 409 || json.alreadySigned) {
        // Sudah pernah menandatangani (mis. dari tab lain). Muat ulang
        // supaya yang tampil adalah kartu "sudah menandatangani".
        setStatus("idle");
        setError(json.error ?? "Anda sudah menandatangani petisi ini.");
        router.refresh();
        return;
      }

      if (!res.ok || !json.ok) {
        setStatus("idle");
        setError(json.error ?? "Gagal menyimpan tanda tangan.");
        return;
      }

      setNewCount(json.signatureCount ?? initialCount + 1);
      setStatus("done");
    } catch {
      setStatus("idle");
      setError("Gagal menyimpan tanda tangan. Periksa koneksi.");
    }
  }

  return (
    <>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600">
              Nama
            </span>
            <input
              type="text"
              value={user.name}
              readOnly
              className="w-full cursor-not-allowed rounded-lg border border-neutral-200 bg-neutral-100 px-4 py-2.5 text-sm text-neutral-600"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600">
              Email
            </span>
            <input
              type="email"
              value={user.email}
              readOnly
              className="w-full cursor-not-allowed rounded-lg border border-neutral-200 bg-neutral-100 px-4 py-2.5 text-sm text-neutral-600"
            />
          </label>
        </div>
        <p className="-mt-2 text-xs text-neutral-500">
          Diambil dari akun Anda. Nama akan tampil di daftar “Alasan
          menandatangani”; email tidak pernah ditampilkan publik.
        </p>

        <div>
          <span className="mb-1 block text-xs font-medium text-neutral-600">
            Tanda tangan <span className="text-red-600">*</span>
          </span>
          <SignatureCanvas
            onChange={setSignature}
            disabled={status === "sending" || status === "done"}
          />
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-neutral-600">
            Alasan menandatangani
          </span>
          {/* `maxLength` TIDAK dipakai: atribut itu menghitung unit UTF-16
              dan akan memotong emoji di tengah surrogate pair. Panjangnya
              dihitung per grafem dan ditolak di server. */}
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder="Opsional. Emoji boleh 🙂"
            aria-describedby="komentar-hitung"
            className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none ${
              tooLong
                ? "border-red-400 focus:border-red-500"
                : "border-neutral-300 focus:border-maroon"
            }`}
          />
          <span
            id="komentar-hitung"
            className={`mt-1 block text-xs ${
              tooLong ? "text-red-600" : "text-neutral-500"
            }`}
          >
            {used}/{commentMax} karakter{tooLong ? " — terlalu panjang" : ""}
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-neutral-300 bg-white p-4">
          <input
            type="checkbox"
            checked={affirm}
            onChange={(e) => setAffirm(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-maroon-dark"
          />
          <span className="text-sm leading-relaxed text-neutral-700">
            Saya mengisi data dengan sebenar-benarnya, dan saya memahami bahwa
            tanda tangan ini <strong>tidak bisa diubah atau dibatalkan</strong>.
          </span>
        </label>

        {error ? (
          <p
            className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={disabled}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-maroon-dark px-6 text-sm font-medium text-white transition hover:bg-maroon disabled:cursor-not-allowed disabled:opacity-50"
          >
            {status === "sending" ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <PenTool size={16} />
            )}
            <span className="truncate">
              {status === "sending" ? "Menyimpan…" : "Tandatangani Petisi"}
            </span>
          </button>

          <p className="text-xs text-neutral-500">
            {!signature
              ? "Gores tanda tangan dulu."
              : !affirm
                ? "Centang pernyataan untuk mengaktifkan tombol."
                : tooLong
                  ? "Pendekkan alasan Anda."
                  : "Satu akun hanya bisa menandatangani sekali."}
          </p>
        </div>
      </form>

      {status === "done" && newCount !== null ? (
        <ThankYouOverlay
          from={initialCount}
          to={newCount}
          onClose={() => {
            // Muat ulang data server: kartu form diganti kartu "sudah
            // menandatangani", dan dinding tanda tangan ikut terbarui.
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
