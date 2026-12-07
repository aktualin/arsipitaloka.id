"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { cx } from "@/components/ui/cx";

const MENU = [
  { href: "/account", label: "Pustaka Saya" },
  { href: "/account/orders", label: "Riwayat Order" },
  { href: "/account/petitions", label: "Petisi Saya" },
  { href: "/account/profile", label: "Profil" },
];

/**
 * Header area akun — SATU-satunya navbar di `/account/**` (area ini tidak
 * memasang `SiteHeader`). Baris atas: logo (ke beranda), identitas, keluar.
 * Baris bawah: tab bergaris bawah, bisa digulir ke samping di HP.
 */
export default function AccountNav({
  name,
  email,
}: {
  name: string;
  email: string;
}) {
  const pathname = usePathname();
  const initial = (name || email || "?").trim().charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Pitaloka — Beranda" className="flex min-h-11 shrink-0 items-center">
          <Image
            src="/images/logo-pitaloka-maroon.png"
            alt=""
            width={600}
            height={220}
            className="h-10 w-auto"
          />
        </Link>

        <div className="ml-auto flex items-center gap-3">
          <div className="hidden min-w-0 items-center gap-2 sm:flex">
            <span
              aria-hidden
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-maroon text-sm font-semibold text-white"
            >
              {initial}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="max-w-[12rem] truncate text-sm font-semibold text-ink">{name}</p>
              <p className="max-w-[12rem] truncate text-xs text-ink-mute">{email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink transition-colors hover:border-maroon/40 hover:bg-maroon-50 hover:text-maroon"
          >
            <LogOut size={16} aria-hidden />
            <span className="hidden sm:inline">Keluar</span>
            <span className="sr-only sm:hidden">Keluar</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Menu akun"
        className="mx-auto w-full max-w-5xl overflow-x-auto px-2 [scrollbar-width:none] sm:px-6 lg:px-8 [&::-webkit-scrollbar]:hidden"
      >
        <ul className="flex min-w-max items-center gap-1">
          {MENU.map((item) => {
            const active =
              item.href === "/account"
                ? pathname === "/account"
                : pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "relative inline-flex h-11 items-center px-3 text-sm font-medium transition-colors sm:px-4",
                    "after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-maroon after:transition-transform after:duration-200 sm:after:inset-x-4",
                    active
                      ? "text-maroon after:scale-x-100"
                      : "text-ink-soft after:scale-x-0 hover:text-maroon hover:after:scale-x-100",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
