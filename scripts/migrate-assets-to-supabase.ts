import "dotenv/config";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { isStorageConfigured, publicUrl, putObject } from "@/lib/storage/supabase-s3";

/**
 * Pindahkan gambar konten lokal ke Supabase Storage dan tulis ulang URL di DB.
 *
 *   public/images/content/<f> → objek `content/<f>`
 *   public/images/seed/<f>    → objek `seed/<f>`
 *
 * Semua kolom teks/json di skema public yang memuat `/images/content/` atau
 * `/images/seed/` (termasuk isi rich-text) diganti ke URL publik Supabase.
 * Idempotent: unggah ulang menimpa objek yang sama, dan baris yang sudah
 * memakai URL Supabase tidak cocok lagi dengan pola lokal.
 *
 * Jalankan: npx tsx scripts/migrate-assets-to-supabase.ts [--dry-run] [--backup=<file.json>]
 */

const DIRS = [
  { local: "public/images/content", prefix: "content" },
  { local: "public/images/seed", prefix: "seed" },
];

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
};

const dryRun = process.argv.includes("--dry-run");
const backupArg = process.argv.find((a) => a.startsWith("--backup="))?.slice(9);

async function uploadAll() {
  let n = 0;
  for (const { local, prefix } of DIRS) {
    let files: string[] = [];
    try {
      files = await readdir(local);
    } catch {
      console.log(`- ${local} tidak ada, dilewati`);
      continue;
    }
    for (const f of files) {
      const type = MIME[path.extname(f).toLowerCase()];
      if (!type) {
        console.log(`- lewati ${local}/${f} (bukan gambar)`);
        continue;
      }
      const key = `${prefix}/${f}`;
      if (!dryRun) {
        await putObject({ key, body: await readFile(path.join(local, f)), contentType: type });
      }
      n++;
    }
  }
  console.log(`✓ ${n} gambar ${dryRun ? "akan diunggah" : "diunggah"}`);
}

async function rewriteDb() {
  const base = publicUrl("x").slice(0, -1); // https://…/public/<bucket>/
  const cols = await prisma.$queryRawUnsafe<{ t: string; c: string; dt: string }[]>(
    `select table_name t, column_name c, data_type dt from information_schema.columns
     where table_schema='public' and data_type in ('text','character varying','jsonb','json')`,
  );
  const backup: Record<string, unknown[]> = {};
  for (const { t, c, dt } of cols) {
    const where = `"${c}"::text ~ '/images/(content|seed)/'`;
    const rows = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `select id, "${c}" v from "${t}" where ${where}`,
    ).catch(() => []);
    if (!rows.length) continue;
    backup[`${t}.${c}`] = rows;
    // Path relatif (`/images/content/x`) maupun absolut (`https://host/images/content/x`).
    const expr = `regexp_replace("${c}"::text, '(https?://[^"''\\s]*)?/images/(content|seed)/', '${base}\\2/', 'g')`;
    const set = dt.startsWith("json") ? `(${expr})::${dt}` : expr;
    if (!dryRun) {
      await prisma.$executeRawUnsafe(`update "${t}" set "${c}" = ${set} where ${where}`);
    }
    console.log(`✓ ${t}.${c}: ${rows.length} baris`);
  }
  if (backupArg) {
    await writeFile(backupArg, JSON.stringify(backup, null, 2));
    console.log(`✓ cadangan nilai lama → ${backupArg}`);
  }
}

async function main() {
  if (!isStorageConfigured()) throw new Error("SUPABASE_S3_* belum diisi di .env");
  await uploadAll();
  await rewriteDb();
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
