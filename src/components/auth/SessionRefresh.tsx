"use client";

import { useEffect } from "react";

const REFRESH_MS = 60_000;

export default function SessionRefresh() {
  useEffect(() => {
    const controller = new AbortController();
    let checking = false;

    async function refresh() {
      if (checking || document.visibilityState !== "visible") return;
      checking = true;
      try {
        const response = await fetch("/api/auth/session", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const session = await response.json();
        if (!controller.signal.aborted && !session?.user?.id) {
          const login = new URL("/login", window.location.origin);
          login.searchParams.set("callbackUrl", window.location.pathname + window.location.search);
          window.location.replace(login);
        }
      } catch {
        // Koneksi sementara gagal; coba lagi pada interval berikutnya.
      } finally {
        checking = false;
      }
    }

    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return null;
}
