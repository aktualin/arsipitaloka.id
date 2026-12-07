"use client";

import { useEffect } from "react";
import { RotateCcw, Home } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

/**
 * Isi `error.tsx` bersama untuk area publik/akun.
 *
 * Pesan ke pengguna sengaja generik — detail error (pesan, stack) TIDAK
 * ditampilkan karena bisa membocorkan struktur internal. Hanya `digest`
 * (id acak dari Next.js) yang dicatat di console untuk dicocokkan dengan
 * log server.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[route-error]", error.digest ?? "tanpa-digest");
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-20">
      <EmptyState
        title="Terjadi kesalahan"
        description="Halaman ini tidak bisa dimuat. Coba lagi, atau kembali ke beranda."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={reset}>
              <RotateCcw size={16} aria-hidden />
              Coba lagi
            </Button>
            <ButtonLink href="/" variant="secondary">
              <Home size={16} aria-hidden />
              Beranda
            </ButtonLink>
          </div>
        }
      />
      {error.digest ? (
        <p className="mt-4 text-center text-xs text-ink-mute">Kode: {error.digest}</p>
      ) : null}
    </div>
  );
}
