import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../prisma/generated/prisma/client";

/**
 * Bersihkan data sisa uji browser petisi (`scripts/pw-petition-e2e.mjs`).
 *
 * Semua akun uji memakai prefiks email `pw-petisi-`. Menghapus user-nya
 * sudah ikut menghapus petisi & tanda tangannya (FK `onDelete: Cascade`),
 * tapi petisi tetap dihapus eksplisit lebih dulu supaya hitungannya bisa
 * dilaporkan.
 *
 *   npx tsx scripts/petition-e2e-cleanup.ts
 */

const EMAIL_PREFIX = "pw-petisi-";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const users = await prisma.user.findMany({
    where: { email: { startsWith: EMAIL_PREFIX } },
    select: { id: true, email: true },
  });

  if (users.length === 0) {
    console.log("Tidak ada data uji yang perlu dibersihkan.");
    return;
  }

  const ids = users.map((user) => user.id);

  const petitions = await prisma.petition.deleteMany({
    where: { authorId: { in: ids } },
  });
  const signatures = await prisma.petitionSignature.deleteMany({
    where: { userId: { in: ids } },
  });
  const deleted = await prisma.user.deleteMany({ where: { id: { in: ids } } });

  console.log(
    `Dibersihkan: ${deleted.count} user uji, ${petitions.count} petisi, ${signatures.count} tanda tangan.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
