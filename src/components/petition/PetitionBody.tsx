import { RICH_TEXT_CLASS } from "@/lib/sanitize-html";

/**
 * Isi petisi (HTML rich-text).
 *
 * PENTING: `safeHtml` harus SUDAH lewat `sanitizeRichText()`. Komponen ini
 * sengaja tidak menyanitasi sendiri, karena `isomorphic-dompurify` memanggil
 * `new Date()` di dalamnya — nilai tidak stabil yang membuat Next.js menolak
 * mem-prerender halaman kalau dipanggil di luar boundary dinamis atau cache
 * ("encountered the unstable value `new Date()` while prerendering").
 *
 * Karena itu sanitasinya dilakukan di dalam `getPublishedPetition()` yang
 * ber-`"use cache"` (lihat `src/app/petitions/[slug]/page.tsx`). Efek
 * sampingnya bagus: DOMPurify jalan sekali per entri cache, bukan tiap
 * request.
 */
export default function PetitionBody({ safeHtml }: { safeHtml: string }) {
  if (!safeHtml) return null;
  return (
    <div
      className={`text-[15px] leading-relaxed text-neutral-800 ${RICH_TEXT_CLASS}`}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
