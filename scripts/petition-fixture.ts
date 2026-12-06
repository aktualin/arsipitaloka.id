import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../prisma/generated/prisma/client";

/**
 * Fixture petisi untuk pemeriksaan tampilan.
 *
 * Membuat tiga petisi contoh dengan isi yang realistis — satu tayang (dengan
 * banyak tanda tangan), satu menunggu tinjauan, satu terhapus — supaya
 * halaman `/petitions`, `/petitions/<slug>`, `/account/petitions`, dan `/admin/petitions`
 * bisa dilihat dalam keadaan terisi.
 *
 *   npx tsx scripts/petition-fixture.ts create
 *   npx tsx scripts/petition-fixture.ts cleanup
 *
 * Pemiliknya akun ADMIN yang ada, jadi tidak ada user baru yang dibuat.
 */

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/** Semua slug fixture diberi prefiks ini supaya mudah dibersihkan. */
const PREFIX = "contoh-";

const BODY = `
<h2>Mengapa ini penting</h2>
<p>Setiap tahun ribuan pelajar mengalami perpeloncoan saat masa orientasi.
Kita bisa menghentikannya dengan aturan yang jelas dan pengawasan yang nyata.</p>
<ul>
<li>Larangan tegas segala bentuk perpeloncoan</li>
<li>Kanal pengaduan yang aman bagi korban</li>
<li>Sanksi yang konsisten bagi pelanggar</li>
</ul>
<h3>Apa yang kami minta</h3>
<p>Kami meminta pemerintah menerbitkan peraturan yang mengikat seluruh sekolah
dan kampus, beserta mekanisme evaluasi tahunan yang transparan.</p>
<blockquote>Sekolah seharusnya tempat yang aman, bukan tempat yang ditakuti.</blockquote>
<p>Tanda tangani petisi ini untuk menunjukkan bahwa publik peduli.</p>
`.trim();

type Spec = {
  slug: string;
  title: string;
  excerpt: string;
  decisionMaker: string;
  topic: string;
  location: string;
  goal: number;
  status: "ON_REVIEW" | "PUBLISHED" | "DELETED";
  signatureCount: number;
  reviewNote?: string;
};

const SPECS: Spec[] = [
  {
    slug: `${PREFIX}stop-perpeloncoan-di-masa-orientasi-248368`,
    title: "Stop Perpeloncoan di Masa Orientasi Sekolah dan Kampus",
    excerpt:
      "Terbitkan aturan yang mengikat agar masa orientasi bebas dari perpeloncoan, dengan kanal pengaduan yang aman bagi korban.",
    decisionMaker: "Menteri Pendidikan, Kebudayaan, Riset dan Teknologi",
    topic: "pendidikan",
    location: "Jawa Barat",
    goal: 25000,
    status: "PUBLISHED",
    signatureCount: 12480,
  },
  {
    slug: `${PREFIX}selamatkan-hutan-kota-dari-alih-fungsi-917254`,
    title: "Selamatkan Hutan Kota dari Alih Fungsi Lahan",
    excerpt:
      "Hutan kota adalah paru-paru warga. Hentikan rencana alih fungsi menjadi kawasan komersial.",
    decisionMaker: "Wali Kota",
    topic: "lingkungan",
    location: "Bandung",
    goal: 10000,
    status: "PUBLISHED",
    signatureCount: 1240,
  },
  {
    slug: `${PREFIX}transparansi-anggaran-dana-desa-556102`,
    title: "Wajibkan Transparansi Anggaran Dana Desa secara Daring",
    excerpt:
      "Setiap desa wajib memublikasikan rincian penggunaan dana desa agar warga bisa mengawasi.",
    decisionMaker: "Menteri Desa dan Pembangunan Daerah Tertinggal",
    topic: "pemerintahan",
    location: "Nasional",
    goal: 50000,
    status: "ON_REVIEW",
    signatureCount: 0,
  },
];

async function create() {
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (!admin) throw new Error("Tidak ada akun ADMIN. Jalankan npm run db:seed:admin dulu.");

  for (const spec of SPECS) {
    const petition = await prisma.petition.upsert({
      where: { slug: spec.slug },
      update: {
        title: spec.title,
        excerpt: spec.excerpt,
        body: BODY,
        decisionMaker: spec.decisionMaker,
        topic: spec.topic,
        location: spec.location,
        goal: spec.goal,
        status: spec.status,
        signatureCount: spec.signatureCount,
        publishedAt: spec.status === "PUBLISHED" ? new Date() : null,
        reviewNote: spec.reviewNote ?? null,
      },
      create: {
        slug: spec.slug,
        title: spec.title,
        excerpt: spec.excerpt,
        body: BODY,
        decisionMaker: spec.decisionMaker,
        topic: spec.topic,
        location: spec.location,
        goal: spec.goal,
        status: spec.status,
        signatureCount: spec.signatureCount,
        publishedAt: spec.status === "PUBLISHED" ? new Date() : null,
        reviewNote: spec.reviewNote ?? null,
        authorId: admin.id,
      },
    });
    console.log(`${petition.status.padEnd(10)} /petitions/${petition.slug}`);
  }

  console.log(
    "\nCatatan: signatureCount di fixture ini disetel langsung (tanpa baris",
  );
  console.log(
    "PetitionSignature) supaya angka besar bisa dilihat di kartu & progress bar.",
  );
}

async function cleanup() {
  const { count } = await prisma.petition.deleteMany({
    where: { slug: { startsWith: PREFIX } },
  });
  console.log(`${count} petisi contoh dihapus.`);
}

const mode = process.argv[2];
const run = mode === "cleanup" ? cleanup : mode === "create" ? create : null;

if (!run) {
  console.log("Pemakaian: npx tsx scripts/petition-fixture.ts create|cleanup");
  process.exitCode = 1;
} else {
  run()
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
