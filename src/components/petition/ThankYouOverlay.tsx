"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { formatSignatureCount } from "@/lib/number-format";

/**
 * Animasi "terima kasih" setelah petisi ditandatangani.
 *
 * Dua hal yang sengaja dibuat begini:
 *
 * - **Centang menggambar dirinya** lewat `stroke-dasharray`/`stroke-dashoffset`
 *   (keyframes `petition-check` di `globals.css`) — bukan GIF atau pustaka
 *   animasi, jadi nol dependensi dan tetap tajam di semua ukuran.
 * - **Angka tanda tangan naik** dari nilai sebelum ke nilai sesudah, supaya
 *   jelas bahwa tanda tangan orang ini yang menambahnya.
 *
 * `prefers-reduced-motion` dihormati: hasil akhirnya langsung ditampilkan
 * tanpa animasi apa pun.
 */

const COUNT_DURATION_MS = 900;

export default function ThankYouOverlay({
  from,
  to,
  onClose,
}: {
  from: number;
  to: number;
  onClose: () => void;
}) {
  const [shown, setShown] = useState(from);

  useEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduce || to <= from) {
      setShown(to);
      return;
    }

    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / COUNT_DURATION_MS);
      // ease-out: cepat di awal, melambat di akhir.
      const eased = 1 - (1 - progress) ** 3;
      setShown(Math.round(from + (to - from) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [from, to]);

  // Esc untuk menutup — overlay tidak boleh jadi perangkap fokus.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="petition-thanks fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="petition-thanks-title"
    >
      <div className="petition-thanks-card relative w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
        >
          <X size={18} />
        </button>

        <svg
          viewBox="0 0 52 52"
          className="mx-auto h-20 w-20"
          aria-hidden="true"
        >
          <circle
            cx="26"
            cy="26"
            r="24"
            fill="none"
            stroke="#561a1a"
            strokeWidth="2"
            className="petition-check-circle"
          />
          <path
            d="M15 27 L23 34 L38 19"
            fill="none"
            stroke="#561a1a"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="petition-check-mark"
          />
        </svg>

        <h2
          id="petition-thanks-title"
          className="font-heading mt-4 text-xl font-bold text-black"
        >
          Terima kasih!
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">
          Tanda tangan Anda sudah tercatat dan tidak bisa diubah lagi.
        </p>

        <p className="mt-5 font-heading text-3xl font-bold text-maroon-dark">
          {formatSignatureCount(shown)}
        </p>
        <p className="text-xs text-neutral-500">tanda tangan terkumpul</p>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-full bg-maroon-dark px-6 text-sm font-medium text-white transition hover:bg-maroon"
        >
          Selesai
        </button>
      </div>
    </div>
  );
}
