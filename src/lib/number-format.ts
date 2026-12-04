/**
 * Format angka netral (bukan khusus admin).
 *
 * Dipisah dari `src/lib/admin/report-format.ts` supaya halaman publik —
 * mis. jumlah tanda tangan petisi — tidak perlu mengimpor dari `lib/admin`.
 * `report-format.ts` me-re-export fungsi di sini, jadi pemakaian lama
 * tetap jalan tanpa perubahan.
 */

const numberFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});

/** 10000 → "10.000" (pemisah ribuan id-ID). */
export function formatNumber(value: number): string {
  return numberFormatter.format(Math.round(value || 0));
}

/** Bentuk ringkas: 1.200.000 → "1,2 jt"; 1.200 → "1,2 rb". */
export function formatCompactNumber(value: number): string {
  const abs = Math.abs(value || 0);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000)
    return `${sign}${(abs / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  if (abs >= 1_000)
    return `${sign}${(abs / 1_000).toFixed(1).replace(".", ",")} rb`;
  return `${sign}${Math.round(abs)}`;
}

/**
 * Jumlah tanda tangan petisi.
 *
 * Di bawah 1 juta ditulis penuh dengan pemisah ribuan ("100", "1.000",
 * "10.000") supaya angkanya tepat; mulai 1 juta diringkas ("1,2 jt") supaya
 * tidak meluber di kartu yang sempit.
 */
export function formatSignatureCount(value: number): string {
  const n = Math.max(0, Math.round(value || 0));
  return n >= 1_000_000 ? formatCompactNumber(n) : formatNumber(n);
}
