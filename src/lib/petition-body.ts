import { sanitizeRichText } from "@/lib/sanitize-html";

/**
 * Validasi isi petisi (HTML rich-text dari Tiptap).
 *
 * Isi SELALU dibersihkan dulu lewat `sanitizeRichText()` dan yang disimpan ke
 * DB adalah hasil bersihnya — bukan HTML mentah dari browser. Panjang
 * minimum diukur dari teks setelah tag dibuang, supaya `<p><br></p>`
 * berkali-kali tidak lolos sebagai "isi".
 */

/** Minimum panjang teks isi petisi (karakter, tanpa tag). */
export const BODY_MIN_CHARS = 200;

/** Buang tag & entitas dasar, sisakan teksnya saja. */
export function plainTextFromHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|h2|h3|tr)>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export type BodyCheck =
  | { ok: true; html: string; text: string }
  | { ok: false; error: string };

export function validatePetitionBody(
  raw: unknown,
  minChars = BODY_MIN_CHARS,
): BodyCheck {
  const html = sanitizeRichText(String(raw ?? ""));
  const text = plainTextFromHtml(html);

  if (text.length < minChars) {
    return {
      ok: false,
      error: `Isi petisi minimal ${minChars} karakter (sekarang ${text.length}).`,
    };
  }
  return { ok: true, html, text };
}

/** Ringkasan otomatis dari isi, kalau user tidak menulis ringkasan. */
export function excerptFromBody(text: string, max = 200): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}
