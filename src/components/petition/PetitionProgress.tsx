import { formatSignatureCount } from "@/lib/number-format";

/**
 * Bar kemajuan tanda tangan petisi.
 *
 * Warna TIDAK pernah jadi satu-satunya pembawa makna (aturan aksesibilitas
 * proyek): angkanya selalu ditulis sebagai teks di bawah bar, dan bar-nya
 * punya `role="progressbar"` + `aria-valuetext` supaya pembaca layar
 * mendapat informasi yang sama.
 */
export default function PetitionProgress({
  count,
  goal,
  size = "md",
}: {
  count: number;
  goal: number;
  size?: "sm" | "md";
}) {
  const safeGoal = Math.max(1, goal);
  const percent = Math.min(100, Math.round((count / safeGoal) * 100));
  const label = `${formatSignatureCount(count)} dari ${formatSignatureCount(safeGoal)} tanda tangan`;

  return (
    <div>
      <div
        className={`w-full overflow-hidden rounded-full bg-neutral-200 ${
          size === "sm" ? "h-1.5" : "h-2.5"
        }`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeGoal}
        aria-valuenow={count}
        aria-valuetext={label}
      >
        <div
          className="h-full rounded-full bg-maroon transition-[width] duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p
        className={`mt-1.5 ${size === "sm" ? "text-[11px]" : "text-xs"} text-neutral-600`}
      >
        <strong className="font-semibold text-neutral-900">
          {formatSignatureCount(count)}
        </strong>{" "}
        dari {formatSignatureCount(safeGoal)} tanda tangan
        <span className="text-neutral-400"> · {percent}%</span>
      </p>
    </div>
  );
}
