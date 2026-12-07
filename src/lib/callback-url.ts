/**
 * Sanitasi `callbackUrl` supaya hanya path internal.
 *
 * Tanpa ini, `?callbackUrl=https://evil.example` bisa dipakai sebagai open
 * redirect setelah login. Aman dipakai di server maupun client.
 *
 * Browser menormalkan `\` menjadi `/` dan membuang tab/newline di URL, jadi
 * `/\evil.com` atau `/\t/evil.com` dibaca sebagai `//evil.com`
 * (protocol-relative). Karena itu path ditolak kalau memuat backslash atau
 * karakter kontrol sama sekali, lalu diperiksa ulang setelah di-parse.
 */
export function sanitizeCallbackUrl(
  callbackUrl: string | string[] | null | undefined,
  fallback = "/",
): string {
  const raw = Array.isArray(callbackUrl) ? callbackUrl[0] : callbackUrl;
  if (!raw || raw.length > 2048) return fallback;
  // Harus path absolut internal, bukan "//host".
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  // Backslash & karakter kontrol (termasuk tab/CR/LF) → tolak.
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return fallback;

  // Verifikasi akhir: resolve terhadap origin palsu, origin harus tetap sama.
  try {
    const base = "http://internal.invalid";
    const url = new URL(raw, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
