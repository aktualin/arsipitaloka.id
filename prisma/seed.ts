import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";
import { hashPassword } from "../src/lib/password";
import { DEFAULT_SETTINGS } from "../src/lib/site-settings-defaults";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/**
 * Seed Arsip Pitaloka — HANYA data struktural: kategori, pengaturan situs
 * default, dan akun admin.
 *
 * Konten (buku, artikel, video, TikTok, dokumentasi) TIDAK lagi di-seed:
 * sumbernya database itu sendiri, dan gambarnya di Supabase Storage. Tidak
 * ada JSON atau gambar konten di repo. Konten dikelola lewat /admin.
 *
 * Idempotent (upsert).
 */

/** Kategori konten (dipakai untuk facet katalog). */
const CATEGORIES = [
  { name: "E-Book", slug: "e-book", icon: "BookOpen", highlight: false, order: 1 },
  { name: "Penulis", slug: "penulis", icon: "User", highlight: false, order: 2 },
  { name: "Biografi", slug: "biografi", icon: "Monitor", highlight: false, order: 3 },
  { name: "Blog", slug: "blog", icon: "Building2", highlight: false, order: 4 },
  { name: "Social Media", slug: "social-media", icon: "Wifi", highlight: false, order: 5 },
  { name: "#ViralForJustice", slug: "viral-for-justice", icon: "Flame", highlight: true, order: 6 },
];

async function main() {
  /* ---------------------------- Kategori ---------------------------- */
  for (const c of CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: c,
      create: c,
    });
  }
  console.log(`Kategori: ${CATEGORIES.length}`);

  /* ---------------------------- Pengaturan -------------------------- */
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.siteSetting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }
  console.log(`SiteSetting: ${Object.keys(DEFAULT_SETTINGS).length}`);

  /* ------------------------------ Admin ---------------------------- */
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: {
        role: "ADMIN",
        isActive: true,
        failedAttempts: 0,
        lockedUntil: null,
      },
      create: {
        name: "Admin Pitaloka",
        email: adminEmail,
        passwordHash: await hashPassword(adminPassword),
        role: "ADMIN",
        emailVerified: new Date(),
      },
    });
    console.log(`Admin: ${adminEmail}`);
  } else {
    console.warn("ADMIN_EMAIL/ADMIN_PASSWORD belum di .env — admin tidak dibuat.");
  }

  console.log("Seed selesai");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
