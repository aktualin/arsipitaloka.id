/**
 * Hapus seluruh data konten & transaksi, TANPA menyentuh tabel User.
 *
 * Urutan penghapusan mengikuti foreign key:
 *   OrderItem -> Order -> CartItem
 *   PetitionSignature -> Petition
 *   NewsletterCampaign -> NewsletterSubscriber
 *   PasswordResetToken
 *   SocialMedia -> TiktokPost -> Article -> Documentation
 *   Book -> Category
 *   SiteSetting
 *
 * Jalankan: npx tsx prisma/wipe.ts
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const steps: Array<[string, () => Promise<{ count: number }>]> = [
    ["OrderItem", () => prisma.orderItem.deleteMany()],
    ["Order", () => prisma.order.deleteMany()],
    ["CartItem", () => prisma.cartItem.deleteMany()],
    ["PetitionSignature", () => prisma.petitionSignature.deleteMany()],
    ["Petition", () => prisma.petition.deleteMany()],
    ["NewsletterCampaign", () => prisma.newsletterCampaign.deleteMany()],
    ["NewsletterSubscriber", () => prisma.newsletterSubscriber.deleteMany()],
    ["PasswordResetToken", () => prisma.passwordResetToken.deleteMany()],
    ["SocialMedia", () => prisma.socialMedia.deleteMany()],
    ["TiktokPost", () => prisma.tiktokPost.deleteMany()],
    ["Article", () => prisma.article.deleteMany()],
    ["Documentation", () => prisma.documentation.deleteMany()],
    ["Book", () => prisma.book.deleteMany()],
    ["Category", () => prisma.category.deleteMany()],
    ["SiteSetting", () => prisma.siteSetting.deleteMany()],
  ];

  for (const [name, run] of steps) {
    const { count } = await run();
    console.log(`${name}: ${count} dihapus`);
  }

  const users = await prisma.user.count();
  console.log(`User dipertahankan: ${users}`);
  console.log("Wipe selesai");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
