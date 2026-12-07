/** Gabungkan class secara kondisional (pengganti `clsx` tanpa dependensi). */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
