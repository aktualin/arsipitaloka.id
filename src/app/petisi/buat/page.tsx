import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteNav from "@/components/layout/SiteNav";
import Footer from "@/components/home/Footer";
import PageLoader from "@/components/PageLoader";
import PetitionForm from "@/components/petition/PetitionForm";
import { requireUser } from "@/lib/library";
import { getPetitionPolicy } from "@/lib/petition-settings";
import { buildMetadata } from "@/lib/seo";

/**
 * `/petisi/buat` — form pembuatan petisi.
 *
 * Gerbang login DUA LAPIS, meniru pola area admin:
 *  1. `src/proxy.ts` menolak anonim lebih dulu (JWT, tanpa query DB) dan
 *     mengarahkan ke `/login?callbackUrl=/petisi/buat`;
 *  2. `requireUser()` di sini memverifikasi user masih ada & aktif di DB.
 *
 * `noIndex` karena ini halaman beraksi, bukan konten.
 */
export const metadata: Metadata = buildMetadata({
  title: "Mulai petisi",
  description:
    "Buat petisi baru: tulis isinya, tentukan pengambil keputusan dan target tanda tangan.",
  path: "/petisi/buat",
  noIndex: true,
});

export default function CreatePetitionPage() {
  return (
    <>
      <SiteHeader />
      <SiteNav />

      <Suspense fallback={<PageLoader minHeight="60vh" />}>
        <CreatePetitionContent />
      </Suspense>

      <Footer />
    </>
  );
}

async function CreatePetitionContent() {
  await connection();

  const policy = await getPetitionPolicy();
  if (!policy.enabled) redirect("/");

  const user = await requireUser("/petisi/buat");

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 md:px-8">
      <Link
        href="/petisi"
        className="inline-flex h-9 items-center gap-1.5 text-sm text-neutral-500 transition hover:text-maroon"
      >
        <ArrowLeft size={15} />
        Semua petisi
      </Link>

      <header className="mt-2 border-b border-neutral-200 pb-5">
        <p className="text-sm font-medium text-maroon">Mulai petisi</p>
        <h1 className="font-heading mt-1 text-2xl font-bold text-black md:text-3xl">
          Apa yang ingin Anda ubah?
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-neutral-600">
          Petisi Anda akan <strong>ditinjau admin</strong> sebelum tayang.
          Statusnya bisa dipantau di{" "}
          <Link href="/akun/petisi" className="text-maroon underline">
            Petisi Saya
          </Link>
          .
        </p>
      </header>

      <div className="mt-6">
        <PetitionForm
          user={{ name: user.name, email: user.email }}
          defaultGoal={policy.defaultGoal}
        />
      </div>
    </main>
  );
}
