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

/**
 * Atribut `style` dari editor (Tiptap) hanya dipakai untuk rata teks dan
 * lebar kolom tabel. Selebihnya (position, background:url(), behavior, …)
 * bisa dipakai untuk UI-redress atau pelacakan, jadi di-whitelist ketat:
 * hanya `text-align` dan `width`/`min-width` dengan nilai yang divalidasi.
 */
const STYLE_ALLOWED: Record<string, RegExp> = {
  "text-align": /^(left|right|center|justify)$/i,
  width: /^\d{1,4}(\.\d+)?(px|%|em|rem)$/i,
  "min-width": /^\d{1,4}(\.\d+)?(px|%|em|rem)$/i,
};

export function filterStyle(raw: string): string {
  const kept: string[] = [];
  for (const decl of raw.split(";")) {
    const idx = decl.indexOf(":");
    if (idx < 1) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const value = decl.slice(idx + 1).trim();
    const rule = STYLE_ALLOWED[prop];
    if (rule && rule.test(value)) kept.push(`${prop}: ${value}`);
  }
  return kept.join("; ");
}

/** Gambar hanya dari penyimpanan sendiri, path internal, atau raster data URI. */
function isTrustedImageSrc(src: string): boolean {
  const value = src.trim();
  if (!value) return false;
  if (value.startsWith("/uploads/")) return true;
  // Raster saja — `data:image/svg+xml` bisa memuat skrip.
  if (/^data:image\/(png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(value)) {
    return true;
  }
  const host = storagePublicHost();
  if (!host) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === host;
  } catch {
    return false;
  }
}

/** Embed YouTube: https + host resmi + path `/embed/<id>`. */
function isTrustedYoutubeEmbed(src: string): boolean {
  try {
    const url = new URL(src.trim());
    if (url.protocol !== "https:") return false;
    if (!["www.youtube.com", "www.youtube-nocookie.com", "youtube.com", "youtube-nocookie.com"].includes(url.hostname)) {
      return false;
    }
    return /^\/embed\/[A-Za-z0-9_-]{6,20}$/.test(url.pathname);
  } catch {
    return false;
  }
}

function ensureHook() {
  if (hookRegistered) return;

  DOMPurify.addHook("uponSanitizeElement", (node, data) => {
    const el = node as Element;

    // iframe: hanya embed YouTube yang valid.
    if (data.tagName === "iframe") {
      if (!isTrustedYoutubeEmbed(el.getAttribute("src") ?? "")) el.remove();
      return;
    }

    // audio: hanya berkas hasil unggahan sendiri.
    if (data.tagName === "audio") {
      if (!isTrustedAudioSrc(el.getAttribute("src") ?? "")) el.remove();
      return;
    }

    // img: tanpa gambar dari host pihak ketiga (pelacakan pembaca).
    if (data.tagName === "img") {
      if (!isTrustedImageSrc(el.getAttribute("src") ?? "")) el.remove();
      return;
    }

    // <source> di dalam <audio> tidak diizinkan (lihat ALLOWED_TAGS) —
    // audio selalu memakai atribut src langsung.
  });

  DOMPurify.addHook("uponSanitizeAttribute", (_node, data) => {
    if (data.attrName === "style") {
      const cleaned = filterStyle(data.attrValue);
      if (cleaned) data.attrValue = cleaned;
      else data.keepAttr = false;
    }
  });

  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    const el = node as Element;
    const tag = el.tagName?.toLowerCase();

    // Tautan: `target` apa pun (terutama _blank) wajib noopener — mencegah
    // halaman tujuan membajak `window.opener` (reverse tabnabbing).
    if (tag === "a" && el.getAttribute("href")) {
      if (el.hasAttribute("target")) el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noopener noreferrer nofollow ugc");
    } else if (tag === "a") {
      el.removeAttribute("target");
    }

    // iframe yang lolos: sandbox + referrer terbatas + lazy.
    if (tag === "iframe") {
      el.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
      el.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      el.setAttribute("loading", "lazy");
    }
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
      "sandbox",
      "referrerpolicy",
      "loading",
      "data-youtube-video",
      // <audio> dari editor rich-text.
      "controls",
      "preload",
      "controlslist",
    ],
    // Izinkan data:image/* pada <img> (gambar base64 dari editor); skema
    // lain difilter hook di atas.
    ADD_DATA_URI_TAGS: ["img"],
    // Tag/atribut tidak dikenal dibuang, bukan dipertahankan sebagai teks.
    KEEP_CONTENT: true,
    ALLOW_DATA_ATTR: false,
    // `data-youtube-video` sengaja ada di ALLOWED_ATTR di atas.
    ALLOW_ARIA_ATTR: false,
  });
}

/** Class Tailwind arbitrary-variant untuk styling elemen rich-text yang dirender. */
export const RICH_TEXT_CLASS =
  "[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:underline [&_strong]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_p+p]:mt-3 [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-lg [&_audio]:my-3 [&_audio]:w-full [&_iframe]:my-3 [&_iframe]:aspect-video [&_iframe]:w-full [&_iframe]:rounded-lg [&_div[data-youtube-video]]:my-3 [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-maroon/30 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-neutral-600 [&_hr]:my-5 [&_hr]:border-neutral-300 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_table]:text-sm [&_th]:border [&_th]:border-neutral-300 [&_th]:bg-neutral-100 [&_th]:p-2 [&_th]:text-left [&_th]:font-semibold [&_td]:border [&_td]:border-neutral-300 [&_td]:p-2 [&_td]:align-top";
