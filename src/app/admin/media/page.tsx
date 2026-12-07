import { Suspense } from "react";
import Image from "next/image";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";
import { formatBytes, listUploads } from "@/lib/admin/media";
import DeleteMediaButton from "@/components/admin/DeleteMediaButton";
import PageLoader from "@/components/PageLoader";

export const metadata = {
  title: "Media — Admin",
};

/**
 * Daftar berkas unggahan (rencana webadmin W17).
 *
 * Gambar disimpan di Supabase Storage (prefix `uploads/`, `content/`,
 * `seed/` — lihat `src/lib/admin/media.ts`). Halaman ini dipakai untuk
 * melihat file apa saja yang ada dan membersihkannya kalau tidak dipakai.
 */
export default function AdminMediaPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminMediaPageContent />
    </Suspense>
  );
}

async function AdminMediaPageContent() {
  await connection();

  const admin = await requireAdmin();
  if (!admin) return null;

  const files = await listUploads();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-heading text-2xl font-bold text-ink">Media</h1>
        <p className="text-sm text-ink-mute">
          Berkas yang diunggah dari form admin. Hapus berkas yang sudah tidak
          dipakai.
        </p>
      </header>

      {files.length === 0 ? (
        <p className="rounded-card border border-line bg-white px-4 py-8 text-center text-sm text-ink-mute">
          Belum ada berkas yang diunggah.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {files.map((file) => (
            <li
              key={file.relPath}
              className="flex items-center gap-3 rounded-card border border-line bg-white p-3"
            >
              {file.kind === "image" ? (
                <Image
                  src={file.url}
                  alt={file.name}
                  width={64}
                  height={64}
                  className="h-16 w-16 shrink-0 rounded-control object-cover"
                />
              ) : (
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-control bg-maroon-50 text-[10px] uppercase text-ink-mute">
                  {file.kind === "document" ? "Dok" : "Berkas"}
                </span>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">
                  {file.name}
                </p>
                <p className="truncate text-xs text-ink-mute">
                  {file.relPath} · {formatBytes(file.size)}
                </p>
                <p className="mt-1">
                  <DeleteMediaButton relPath={file.relPath} name={file.name} />
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
