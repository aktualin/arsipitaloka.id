import SessionRefresh from "@/components/auth/SessionRefresh";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { PetitionMiniHeader } from "@/components/petition/PetitionChrome";
import PageLoader from "@/components/PageLoader";
import PetitionWizard from "@/components/petition/PetitionWizard";
import { requireUser } from "@/lib/library";
import { getPetitionPolicy } from "@/lib/petition-settings";
import { buildMetadata } from "@/lib/seo";

/**
 * `/petitions/new` — wizard pembuatan petisi (satu langkah per layar).
 *
 * TANPA navbar/footer, latar putih — fokus penuh pada pengisian. Chrome
 * cuma header mini (logo → beranda).
 *
 * Gerbang login DUA LAPIS (tidak berubah):
 *  1. `src/proxy.ts` menolak anonim → `/login?callbackUrl=/petitions/new`;
 *  2. `requireUser()` memverifikasi user masih ada & aktif.
 *
 * `noIndex` karena ini halaman beraksi, bukan konten.
 */
export const metadata: Metadata = buildMetadata({
  title: "Mulai petisi",
  description:
    "Buat petisi baru: tulis isinya, tentukan pengambil keputusan dan target tanda tangan.",
  path: "/petitions/new",
  noIndex: true,
});

export default function CreatePetitionPage() {
  return (
    <div className="min-h-screen bg-white">
      <PetitionMiniHeader />
      <Suspense fallback={<PageLoader minHeight="60vh" />}>
        <CreatePetitionContent />
      </Suspense>
    </div>
  );
}

async function CreatePetitionContent() {
  await connection();

  const policy = await getPetitionPolicy();
  if (!policy.enabled) redirect("/");

  const user = await requireUser("/petitions/new");

  return (
    <>
      <SessionRefresh />
      <PetitionWizard
        user={{ name: user.name, email: user.email }}
        defaultGoal={policy.defaultGoal}
      />
    </>
  );
}
