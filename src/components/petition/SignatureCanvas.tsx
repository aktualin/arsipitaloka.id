"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";

/**
 * Kanvas tanda tangan.
 *
 * Catatan implementasi:
 *
 * - **Pointer Events**, bukan mouse + touch terpisah: satu jalur kode untuk
 *   HP dan desktop. `touch-action: none` wajib, kalau tidak halaman
 *   ter-scroll saat orang menggores di layar sentuh.
 * - **Backing store dikali `devicePixelRatio`** supaya goresan tidak kabur
 *   di layar retina.
 * - Sebelum di-encode, kanvas **dipangkas ke bounding box goresan** lalu
 *   diskalakan ke lebar maksimal 600px. Hasilnya PNG kecil (±3–15 KB), jauh
 *   di bawah batas 100 KB di server.
 */

/** Lebar maksimal PNG hasil ekspor. */
const EXPORT_MAX_WIDTH = 600;
/** Padding di sekitar bounding box goresan (px kanvas). */
const TRIM_PADDING = 8;

export default function SignatureCanvas({
  onChange,
  disabled = false,
}: {
  /** Dipanggil dengan PNG data URL, atau null saat kanvas dikosongkan. */
  onChange: (dataUrl: string | null) => void;
  disabled?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const dirtyRef = useRef(false);
  /** Lebar kanvas terakhir — pembanding agar resize semu tidak menghapus TTD. */
  const lebarRef = useRef(0);
  const [hasStroke, setHasStroke] = useState(false);

  /** Siapkan ukuran backing store sesuai DPR + gaya garis. */
  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;

    lebarRef.current = rect.width;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#171717";
  }, []);

  useEffect(() => {
    setupCanvas();
    // Ukuran kanvas mengikuti lebar kontainer; kalau lebarnya berubah,
    // backing store disiapkan ulang dan goresan lama hilang (menskalakan
    // bitmap hanya membuatnya kabur).
    // Hanya setel ulang kalau LEBARNYA benar-benar berubah. Event `resize`
    // bisa terpicu tanpa perubahan ukuran (mis. bilah alamat browser mobile
    // muncul/menghilang, atau screenshot full-page) — dan menghapus tanda
    // tangan yang sudah digores di situasi itu jelas tidak diinginkan.
    const onResize = () => {
      const lebar = canvasRef.current?.getBoundingClientRect().width ?? 0;
      if (Math.abs(lebar - lebarRef.current) < 1) return;
      lebarRef.current = lebar;
      setupCanvas();
      dirtyRef.current = false;
      setHasStroke(false);
      onChange(null);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupCanvas]);

  function pointFrom(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const { x, y } = pointFrom(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
    // Titik tunggal (tap) juga harus terlihat.
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
    dirtyRef.current = true;
  }

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || disabled) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pointFrom(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function end(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    canvasRef.current?.releasePointerCapture(event.pointerId);
    if (!dirtyRef.current) return;
    setHasStroke(true);
    onChange(exportTrimmedPng(canvasRef.current));
  }

  function clear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    dirtyRef.current = false;
    setHasStroke(false);
    onChange(null);
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-lg border border-neutral-300 bg-white">
        <canvas
          ref={canvasRef}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onPointerLeave={end}
          aria-label="Area tanda tangan — gores dengan mouse atau jari"
          className="block aspect-[3/1] w-full cursor-crosshair touch-none"
        />
        {!hasStroke ? (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-neutral-400">
            Gores tanda tangan Anda di sini
          </span>
        ) : null}
      </div>

      <div className="mt-2 flex items-center justify-between">
        <p className="text-xs text-neutral-500">
          {hasStroke
            ? "Tanda tangan tercatat."
            : "Tanda tangan wajib diisi."}
        </p>
        <button
          type="button"
          onClick={clear}
          disabled={!hasStroke || disabled}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-neutral-300 px-3 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-40"
        >
          <Eraser size={13} /> Hapus
        </button>
      </div>
    </div>
  );
}

/**
 * Potong kanvas ke bounding box goresan, skalakan ke lebar maks, dan
 * kembalikan PNG data URL.
 *
 * Tanpa pemangkasan, PNG berisi area kosong yang besar — ukurannya membesar
 * tanpa menambah informasi, dan tampilannya di tabel admin jadi kecil di
 * tengah kanvas kosong.
 */
function exportTrimmedPng(canvas: HTMLCanvasElement | null): string | null {
  if (!canvas) return null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const { width, height } = canvas;
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, width, height).data;
  } catch {
    // Kanvas "tainted" tidak mungkin di sini (tidak ada gambar luar), tapi
    // jangan sampai ekspor menggagalkan seluruh form.
    return canvas.toDataURL("image/png");
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // Alpha > 0 → ada tinta.
      if (data[(y * width + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0) return null; // kanvas kosong

  minX = Math.max(0, minX - TRIM_PADDING);
  minY = Math.max(0, minY - TRIM_PADDING);
  maxX = Math.min(width - 1, maxX + TRIM_PADDING);
  maxY = Math.min(height - 1, maxY + TRIM_PADDING);

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const scale = Math.min(1, EXPORT_MAX_WIDTH / cropW);

  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(cropW * scale));
  out.height = Math.max(1, Math.round(cropH * scale));
  const outCtx = out.getContext("2d");
  if (!outCtx) return canvas.toDataURL("image/png");

  outCtx.drawImage(
    canvas,
    minX,
    minY,
    cropW,
    cropH,
    0,
    0,
    out.width,
    out.height,
  );
  return out.toDataURL("image/png");
}
