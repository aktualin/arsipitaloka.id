"use client";

import { useState } from "react";
import { Check, Eye, EyeOff, RotateCcw, Trash2 } from "lucide-react";
import {
  approvePetition,
  hardDeletePetition,
  restorePetition,
  softDeletePetition,
  unpublishPetition,
} from "@/app/admin/petitions/actions";
import type { PetitionStatus } from "../../../../prisma/generated/prisma/client";

/**
 * Tombol aksi moderasi per baris.
 *
 * Tiap aksi adalah `<form>` tersendiri yang memanggil server action — jadi
 * tetap jalan tanpa JavaScript dan tidak ada state klien yang bisa
 * kadaluwarsa. Hanya "Hapus" yang butuh langkah tambahan, karena alasannya
 * wajib diisi (dibaca pembuat petisi di /account/petitions).
 */
export default function PetitionRowActions({
  id,
  status,
  statusSlug,
}: {
  id: string;
  status: PetitionStatus;
  /** Filter status yang aktif, supaya kembali ke tab yang sama. */
  statusSlug?: string;
}) {
  const [askDelete, setAskDelete] = useState(false);

  const btn =
    "inline-flex min-h-8 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition disabled:opacity-50";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "PUBLISHED" ? (
        <form action={approvePetition}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="_status" value={statusSlug ?? ""} />
          <button
            type="submit"
            className={`${btn} border-green-200 text-green-700 hover:bg-green-50`}
          >
            <Check size={13} /> Setujui
          </button>
        </form>
      ) : (
        <form action={unpublishPetition}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="_status" value={statusSlug ?? ""} />
          <button
            type="submit"
            className={`${btn} border-neutral-300 text-neutral-700 hover:bg-neutral-50`}
          >
            <EyeOff size={13} /> Tarik
          </button>
        </form>
      )}

      {status === "DELETED" ? (
        <>
          <form action={restorePetition}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="_status" value={statusSlug ?? ""} />
            <button
              type="submit"
              className={`${btn} border-neutral-300 text-neutral-700 hover:bg-neutral-50`}
            >
              <RotateCcw size={13} /> Pulihkan
            </button>
          </form>
          <form
            action={hardDeletePetition}
            onSubmit={(e) => {
              if (
                !confirm(
                  "Hapus PERMANEN petisi ini beserta seluruh tanda tangannya? Tidak bisa dibatalkan.",
                )
              ) {
                e.preventDefault();
              }
            }}
          >
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="_status" value={statusSlug ?? ""} />
            <button
              type="submit"
              className={`${btn} border-red-200 text-red-600 hover:bg-red-50`}
            >
              <Trash2 size={13} /> Hapus permanen
            </button>
          </form>
        </>
      ) : askDelete ? (
        <form action={softDeletePetition} className="flex items-center gap-2">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="_status" value={statusSlug ?? ""} />
          <input
            type="text"
            name="reviewNote"
            required
            placeholder="Alasan (dilihat pembuat petisi)"
            className="min-h-8 w-56 rounded-full border border-neutral-300 px-3 text-xs outline-none focus:border-maroon"
          />
          <button
            type="submit"
            className={`${btn} border-red-200 text-red-600 hover:bg-red-50`}
          >
            Hapus
          </button>
          <button
            type="button"
            onClick={() => setAskDelete(false)}
            className={`${btn} border-neutral-300 text-neutral-600`}
          >
            Batal
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAskDelete(true)}
          className={`${btn} border-red-200 text-red-600 hover:bg-red-50`}
        >
          <Trash2 size={13} /> Hapus
        </button>
      )}

      <a
        href={`/admin/petitions/${id}`}
        className={`${btn} border-neutral-300 text-neutral-700 hover:bg-neutral-50`}
      >
        <Eye size={13} /> Ubah
      </a>
    </div>
  );
}
