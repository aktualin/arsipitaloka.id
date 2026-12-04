import { getSettingsSafe } from "@/lib/site-settings";
import { COMMENT_MAX } from "@/lib/petition-comment";

/**
 * Kebijakan fitur petisi, dibaca dari `SiteSetting` dengan clamp —
 * pola yang sama dengan `getOtpPolicy()` di `src/lib/otp.ts`.
 *
 * Nilai di DB selalu string, jadi semuanya di-parse dan dibatasi ke rentang
 * yang masuk akal: pengaturan yang salah ketik tidak boleh membuat fitur
 * lumpuh atau tak berbatas.
 */

export type PetitionPolicy = {
  enabled: boolean;
  maxPerDay: number;
  maxPending: number;
  commentMaxChars: number;
  defaultGoal: number;
};

/** Batas target tanda tangan yang boleh dipilih user. */
export const GOAL_MIN = 100;
export const GOAL_MAX = 1_000_000;

function intSetting(raw: string | undefined, fallback: number, min: number, max: number) {
  const parsed = Number.parseInt(raw?.trim() ?? "", 10);
  const value = Number.isFinite(parsed) ? parsed : fallback;
  return Math.min(Math.max(value, min), max);
}

export async function getPetitionPolicy(): Promise<PetitionPolicy> {
  const s = await getSettingsSafe();
  return {
    // Hanya "false" yang mematikan — key yang belum ada dianggap aktif.
    enabled: (s["petisi.enabled"]?.trim() ?? "true") !== "false",
    maxPerDay: intSetting(s["petisi.maxPerDay"], 3, 1, 50),
    maxPending: intSetting(s["petisi.maxPending"], 5, 1, 100),
    commentMaxChars: intSetting(s["petisi.comment.maxChars"], COMMENT_MAX, 20, 1000),
    defaultGoal: intSetting(s["petisi.defaultGoal"], 1000, GOAL_MIN, GOAL_MAX),
  };
}
