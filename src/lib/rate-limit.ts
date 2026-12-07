import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Rate limit fixed-window berbasis database (tanpa Redis).
 *
 * Satu pernyataan `INSERT … ON CONFLICT DO UPDATE` membuat penghitungan
 * atomik: dua permintaan bersamaan tidak bisa sama-sama lolos di batas.
 *
 * Kunci = "<scope>:<identitas>". Identitas biasanya IP klien, dan untuk aksi
 * per akun (mis. OTP reset) ditambah email supaya satu korban tidak bisa
 * dibanjiri dari banyak IP.
 *
 * Kalau database bermasalah, limiter GAGAL TERBUKA (permintaan lolos) dan
 * kesalahan dicatat — situs tidak boleh mati hanya karena penghitung error.
 * Endpoint yang sangat sensitif tetap punya pertahanan lain (lockout akun,
 * batas percobaan OTP).
 */

export type RateLimitResult = {
  ok: boolean;
  /** Sisa jatah di jendela ini (0 bila ditolak). */
  remaining: number;
  /** Detik sampai jendela reset (dipakai header `Retry-After`). */
  retryAfter: number;
};

/** IP klien dari proxy (Vercel/ngrok). Tanpa header → "unknown". */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  const ip = first || request.headers.get("x-real-ip")?.trim() || "unknown";
  // Batasi panjang & karakter supaya header palsu tak membengkakkan tabel.
  return ip.replace(/[^0-9a-fA-F:.]/g, "").slice(0, 45) || "unknown";
}

export async function rateLimit(args: {
  scope: string;
  identity: string;
  limit: number;
  windowSec: number;
}): Promise<RateLimitResult> {
  const { scope, identity, limit, windowSec } = args;
  const key = `${scope}:${identity}`.slice(0, 200);
  const resetAt = new Date(Date.now() + windowSec * 1000);

  try {
    const rows = await prisma.$queryRaw<{ count: number; resetAt: Date }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${key}, 1, ${resetAt})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."resetAt" <= now()
                       THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" <= now()
                         THEN ${resetAt} ELSE "RateLimit"."resetAt" END
      RETURNING "count", "resetAt"`;
    const row = rows[0];
    const count = Number(row?.count ?? 1);
    const retryAfter = Math.max(
      1,
      Math.ceil(((row?.resetAt ?? resetAt).getTime() - Date.now()) / 1000),
    );

    // Bersih-bersih ringan: ~1% permintaan menghapus baris kedaluwarsa.
    if (Math.random() < 0.01) {
      void prisma.rateLimit
        .deleteMany({ where: { resetAt: { lt: new Date() } } })
        .catch(() => {});
    }

    return {
      ok: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfter,
    };
  } catch (error) {
    console.error("[rate-limit] gagal, lolos terbuka", error);
    return { ok: true, remaining: limit, retryAfter: 0 };
  }
}

/**
 * Pakai di awal route handler:
 *
 *   const blocked = await limitRequest(request, "register", 5, 3600);
 *   if (blocked) return blocked;
 *
 * `extra` (mis. email ter-normalisasi) membuat kunci per-akun selain per-IP.
 */
export async function limitRequest(
  request: Request,
  scope: string,
  limit: number,
  windowSec: number,
  extra?: string,
): Promise<NextResponse | null> {
  const identity = extra ? `${clientIp(request)}:${extra}` : clientIp(request);
  const result = await rateLimit({ scope, identity, limit, windowSec });
  if (result.ok) return null;
  return NextResponse.json(
    { error: "Terlalu banyak permintaan. Coba lagi sebentar lagi." },
    { status: 429, headers: { "Retry-After": String(result.retryAfter) } },
  );
}
