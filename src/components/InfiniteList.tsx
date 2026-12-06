"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

/** Hasil satu kali muat: node yang sudah dirender server + jumlah itemnya. */
export type InfiniteChunk = { items: ReactNode; count: number };

/**
 * Daftar dengan "infinite scroll" untuk halaman publik & area pembeli.
 *
 * - Server merender `initialCount` item pertama (default 5) sebagai
 *   `children` — isi awal tetap ada di HTML (SEO, tanpa JS).
 * - Begitu sentinel di dasar daftar masuk viewport, `loadMore(offset)`
 *   (server action) dipanggil dan mengembalikan 5 item berikutnya yang
 *   SUDAH dirender memakai komponen kartu yang sama.
 * - Tombol "Muat lagi" tetap ada sebagai cadangan (keyboard, pembaca layar,
 *   atau kalau IntersectionObserver tidak terpicu).
 *
 * Item tambahan ditaruh di container yang sama (`className`), jadi grid
 * tetap satu grid. `key` pada `resetKey` mengulang dari awal saat filter
 * berubah — pemanggil cukup memberi key berbeda pada komponen ini.
 */
export default function InfiniteList({
  children,
  initialCount,
  total,
  loadMore,
  className,
  label = "item",
}: {
  children: ReactNode;
  initialCount: number;
  total: number;
  loadMore: (offset: number) => Promise<InfiniteChunk>;
  className?: string;
  label?: string;
}) {
  const [chunks, setChunks] = useState<ReactNode[]>([]);
  const [loaded, setLoaded] = useState(initialCount);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const done = loaded >= total;

  const next = useCallback(() => {
    if (busy.current || done) return;
    busy.current = true;
    setError(false);
    startTransition(async () => {
      try {
        const chunk = await loadMore(loaded);
        if (chunk.count === 0) {
          // Data berkurang sejak render awal — anggap sudah habis.
          setLoaded(total);
        } else {
          setChunks((prev) => [...prev, chunk.items]);
          setLoaded((n) => n + chunk.count);
        }
      } catch {
        setError(true);
      } finally {
        busy.current = false;
      }
    });
  }, [done, loadMore, loaded, total]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || done || error) return;
    const io = new IntersectionObserver(
      (entries) => {
        // Juga muat kalau sentinel sudah terlewat ke atas viewport (End /
        // scroll sangat cepat melompati sentinel tanpa pernah terlihat).
        if (entries.some((e) => e.isIntersecting || e.boundingClientRect.bottom < 0)) next();
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(el);

    // IntersectionObserver hanya terpicu saat status perpotongan BERUBAH.
    // Lompatan dari bawah viewport langsung ke atasnya (tombol End, scroll
    // sangat cepat) tidak pernah "terlihat", jadi cek posisi saat scroll.
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (el.getBoundingClientRect().top < window.innerHeight + 300) next();
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [done, error, next]);

  return (
    <>
      <div className={className}>
        {children}
        {chunks.map((chunk, i) => (
          <InfiniteFragment key={i}>{chunk}</InfiniteFragment>
        ))}
      </div>

      <div ref={sentinel} className="mt-6 flex flex-col items-center gap-2 text-sm text-neutral-500" aria-live="polite">
        {done ? (
          total > initialCount ? (
            <p>Semua {total.toLocaleString("id-ID")} {label} sudah ditampilkan.</p>
          ) : null
        ) : (
          <>
            {pending ? (
              <p className="inline-flex items-center gap-2">
                <Loader2 size={16} className="animate-spin" aria-hidden />
                Memuat {label}…
              </p>
            ) : (
              <button
                type="button"
                onClick={next}
                className="inline-flex h-11 items-center rounded-full border border-neutral-300 px-5 font-medium text-neutral-700 transition hover:border-maroon hover:text-maroon"
              >
                {error ? "Gagal memuat — coba lagi" : "Muat lagi"}
              </button>
            )}
            <p className="text-xs">
              {loaded.toLocaleString("id-ID")} dari {total.toLocaleString("id-ID")} {label}
            </p>
          </>
        )}
      </div>
    </>
  );
}

/** Pembungkus tanpa box (display: contents) supaya item tetap anak grid. */
function InfiniteFragment({ children }: { children: ReactNode }) {
  return <div className="contents">{children}</div>;
}
