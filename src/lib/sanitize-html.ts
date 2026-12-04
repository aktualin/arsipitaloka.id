import DOMPurify from "isomorphic-dompurify";
import { storagePublicHost } from "@/lib/storage/public-url";

let hookRegistered = false;

/**
 * Daftarkan hook sekali: buang iframe yang bukan dari YouTube supaya editor
 * tidak bisa menyisipkan iframe ke domain sembarangan.
 */
/**
 * Apakah `src` audio berasal dari sumber yang kita percaya?
 *
 * Hanya berkas yang diunggah lewat `/api/uploads` (Supabase Storage) atau
 * `/api/admin/upload` (`/uploads/...` lokal). Tanpa pembatasan ini, isi
 * rich-text bisa dipakai menarik berkas dari host sembarangan — dan URL
 * eksternal di dalam konten kita juga membocorkan pembaca ke pihak ketiga.
 */
function isTrustedAudioSrc(src: string): boolean {
  const value = src.trim();
  if (!value) return false;
  if (value.startsWith("/uploads/")) return true;

  const host = storagePublicHost();
  if (!host) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === host;
  } catch {
    return false;
  }
}

function ensureHook() {
  if (hookRegistered) return;
  DOMPurify.addHook("uponSanitizeElement", (node, data) => {
    // iframe: hanya YouTube (aturan yang sudah ada, jangan dilemahkan).
    if (data.tagName === "iframe") {
      const src = (node as Element).getAttribute("src") ?? "";
      const allowed =
        /^https?:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)\//i.test(
          src,
        );
      if (!allowed) {
        (node as Element).remove();
      }
      return;
    }

    // audio: hanya berkas hasil unggahan sendiri.
    if (data.tagName === "audio") {
      const src = (node as Element).getAttribute("src") ?? "";
      if (!isTrustedAudioSrc(src)) {
        (node as Element).remove();
      }
      return;
    }

    // <source> di dalam <audio> tidak diizinkan (lihat ALLOWED_TAGS) —
    // audio selalu memakai atribut src langsung.
  });
  hookRegistered = true;
}

/**
 * Bersihkan HTML dari field rich-text (Tiptap) sebelum dirender ke publik.
 * Teks lama (plain string tanpa tag) tetap lolos apa adanya — backward
 * compatible otomatis tanpa perlu deteksi JSON-vs-legacy.
 *
 * Mengizinkan gambar (termasuk `data:image/*` base64 dari editor), iframe
 * YouTube, dan `<audio>`; iframe non-YouTube serta audio dari host asing
 * dibuang lewat hook.
 *
 * Catatan: `audio` sengaja TIDAK masuk `ADD_DATA_URI_TAGS` — audio base64
 * di kolom DB tidak boleh terjadi (ukurannya jauh lebih besar dari gambar).
 */
export function sanitizeRichText(html: string | null | undefined): string {
  if (!html) return "";
  ensureHook();
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p",
      "strong",
      "em",
      "a",
      "ul",
      "ol",
      "li",
      "h2",
      "h3",
      "br",
      "img",
      "iframe",
      "audio",
      "div",
      "blockquote",
      "hr",
      "table",
      "thead",
      "tbody",
      "tfoot",
      "tr",
      "th",
      "td",
      "colgroup",
      "col",
    ],
    ALLOWED_ATTR: [
      "href",
      "target",
      "rel",
      "src",
      "alt",
      "title",
      "width",
      "height",
      "class",
      "style",
      "colspan",
      "rowspan",
      "allow",
      "allowfullscreen",
      "frameborder",
      "data-youtube-video",
      // <audio> dari editor rich-text.
      "controls",
      "preload",
      "controlslist",
    ],
    // Izinkan data:image/* pada <img> (gambar base64 dari editor).
    ADD_DATA_URI_TAGS: ["img"],
  });
}

/** Class Tailwind arbitrary-variant untuk styling elemen rich-text yang dirender. */
export const RICH_TEXT_CLASS =
  "[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:underline [&_strong]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_p+p]:mt-3 [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-lg [&_audio]:my-3 [&_audio]:w-full [&_iframe]:my-3 [&_iframe]:aspect-video [&_iframe]:w-full [&_iframe]:rounded-lg [&_div[data-youtube-video]]:my-3 [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-maroon/30 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-neutral-600 [&_hr]:my-5 [&_hr]:border-neutral-300 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_table]:text-sm [&_th]:border [&_th]:border-neutral-300 [&_th]:bg-neutral-100 [&_th]:p-2 [&_th]:text-left [&_th]:font-semibold [&_td]:border [&_td]:border-neutral-300 [&_td]:p-2 [&_td]:align-top";
