"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { ChevronDown, LayoutDashboard, LogOut, Menu, Search, UserRound, X } from "lucide-react";
import CartNavButton from "@/components/cart/CartNavButton";
import { SITE_TABS } from "@/lib/site-tabs";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";

/**
 * Header situs — satu komponen responsif untuk desktop dan HP.
 *
 * Sticky dengan latar kaca halus. Link aktif ditandai garis maroon; penanda
 * itu bergantung pada `usePathname`, jadi dipisah ke `NavLinks` dan
 * dibungkus `<Suspense>` dengan fallback tanpa penanda — dengan begitu
 * header tidak membuat route kehilangan prerender statis (`cacheComponents`).
 *
 * Header ini dipasang per halaman publik (bukan di root layout) karena
 * alasan yang sama. Tidak dipakai di `/admin` dan `/account` (punya
 * navigasi sendiri).
 */

type SessionUser = {
  email?: string | null;
  name?: string | null;
  role?: string | null;
};

const PRIMARY_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/books", label: "Katalog Buku" },
  { href: "/news-and-views", label: "News & Views" },
  { href: "/petitions", label: "Petisi" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Kontak" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Link navigasi utama dengan penanda halaman aktif. */
function NavLinks({ onNavigate, mobile }: { onNavigate?: () => void; mobile?: boolean }) {
  const pathname = usePathname();
  return <LinkList pathname={pathname} onNavigate={onNavigate} mobile={mobile} />;
}

function LinkList({
  pathname,
  onNavigate,
  mobile,
}: {
  pathname: string | null;
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  return (
    <>
      {PRIMARY_LINKS.map((link) => {
        const active = pathname ? isActive(pathname, link.href) : false;
        return (
          <li key={link.href}>
            <Link
              href={link.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={
                mobile
                  ? cx(
                      "flex min-h-11 items-center rounded-control px-3 text-sm font-medium transition-colors",
                      active ? "bg-maroon-100 text-maroon" : "bg-surface text-ink hover:bg-maroon-50",
                    )
                  : cx(
                      "relative inline-flex h-10 items-center px-3 text-sm font-medium transition-colors",
                      "after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:origin-left after:rounded-full after:bg-maroon after:transition-transform after:duration-200",
                      active
                        ? "text-maroon after:scale-x-100"
                        : "text-ink-soft hover:text-maroon after:scale-x-0 hover:after:scale-x-100",
                    )
              }
            >
              {link.label}
            </Link>
          </li>
        );
      })}
    </>
  );
}

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [scrolled, setScrolled] = useState(false);

  // Sesi dibaca di browser supaya shell halaman tetap statis (PPR).
  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: SessionUser } | null) => {
        if (active) setUser(data?.user ?? null);
      })
      .catch(() => {
        /* biarkan status "belum login" */
      });
    return () => {
      active = false;
    };
  }, []);

  // Bayangan tipis baru muncul setelah halaman digulir.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Tutup menu dengan Escape; kunci scroll saat panel HP terbuka.
  useEffect(() => {
    if (!open && !menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setMenu(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, menu]);

  const loggedIn = Boolean(user?.email);
  const isAdmin = user?.role === "ADMIN";
  const accountHref = loggedIn ? (isAdmin ? "/admin" : "/account") : "/login";
  const initial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();

  return (
    <header
      className={cx(
        "sticky top-0 z-50 border-b bg-white/90 backdrop-blur-md transition-shadow duration-200",
        scrolled ? "border-line shadow-card" : "border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex min-h-11 shrink-0 items-center"
          aria-label="Pitaloka — Beranda"
        >
          <Image
            src="/images/logo-pitaloka-maroon.png"
            alt=""
            width={600}
            height={220}
            priority
            className="h-10 w-auto"
          />
        </Link>

        {/* Navigasi desktop */}
        <nav aria-label="Navigasi utama" className="ml-6 hidden lg:block">
          <ul className="flex items-center">
            <Suspense fallback={<LinkList pathname={null} />}>
              <NavLinks />
            </Suspense>
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Link
            href="/search"
            aria-label="Cari buku"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-maroon-50 hover:text-maroon"
          >
            <Search size={20} />
          </Link>

          <CartNavButton variant="button" />

          {/* Akun — desktop */}
          <div className="relative hidden lg:block">
            {loggedIn ? (
              <>
                <button
                  type="button"
                  onClick={() => setMenu((v) => !v)}
                  aria-expanded={menu}
                  aria-haspopup="menu"
                  className="ml-1 inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 text-sm font-medium text-ink transition-colors hover:border-maroon/40"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-maroon text-sm font-semibold text-white">
                    {initial}
                  </span>
                  <span className="max-w-[8rem] truncate">{user?.name || "Akun"}</span>
                  <ChevronDown size={14} className={cx("transition-transform", menu && "rotate-180")} />
                </button>
                {menu ? (
                  <>
                    <button
                      type="button"
                      aria-label="Tutup menu akun"
                      className="fixed inset-0 z-40 cursor-default"
                      onClick={() => setMenu(false)}
                    />
                    <div
                      role="menu"
                      className="absolute right-0 z-50 mt-2 w-56 origin-top-right overflow-hidden rounded-card border border-line bg-white p-1.5 shadow-pop"
                    >
                      <p className="truncate px-3 py-2 text-xs text-ink-mute">{user?.email}</p>
                      <Link
                        role="menuitem"
                        href={accountHref}
                        onClick={() => setMenu(false)}
                        className="flex min-h-11 items-center gap-2 rounded-control px-3 text-sm text-ink hover:bg-maroon-50"
                      >
                        {isAdmin ? <LayoutDashboard size={16} /> : <UserRound size={16} />}
                        {isAdmin ? "Dashboard Admin" : "Akun Saya"}
                      </Link>
                      <button
                        role="menuitem"
                        type="button"
                        onClick={() => signOut({ callbackUrl: "/" })}
                        className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-sm text-ink hover:bg-maroon-50"
                      >
                        <LogOut size={16} /> Keluar
                      </button>
                    </div>
                  </>
                ) : null}
              </>
            ) : (
              <div className="ml-1 flex items-center gap-2">
                <Link href="/login" className={buttonClass("ghost", "md")}>
                  Masuk
                </Link>
                <Link href="/register" className={buttonClass("primary", "md")}>
                  Daftar
                </Link>
              </div>
            )}
          </div>

          {/* Akun — HP (ikon) */}
          <Link
            href={accountHref}
            aria-label={loggedIn ? `Akun: ${user?.email}` : "Masuk"}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-maroon-50 hover:text-maroon lg:hidden"
          >
            <UserRound size={20} />
          </Link>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="site-mobile-menu"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-maroon-50 hover:text-maroon lg:hidden"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Panel menu HP / tablet */}
      {open ? (
        <nav
          id="site-mobile-menu"
          aria-label="Navigasi utama"
          className="max-h-[75vh] overflow-y-auto border-t border-line bg-white px-4 pb-5 pt-4 lg:hidden"
        >
          <ul className="grid grid-cols-2 gap-2">
            <Suspense fallback={<LinkList pathname={null} mobile />}>
              <NavLinks mobile onNavigate={() => setOpen(false)} />
            </Suspense>
          </ul>

          <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-ink-mute">Kanal</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {SITE_TABS.map((tab) => (
              <li key={tab.slug}>
                <Link
                  href={`/books/${tab.slug}`}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-medium text-ink-soft transition-colors hover:border-maroon/40 hover:text-maroon"
                >
                  {tab.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex flex-col gap-2 border-t border-line pt-5">
            {loggedIn ? (
              <>
                <Link
                  href={accountHref}
                  onClick={() => setOpen(false)}
                  className={buttonClass("primary", "lg", "w-full")}
                >
                  {isAdmin ? "Dashboard Admin" : "Akun Saya"}
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className={buttonClass("secondary", "lg", "w-full")}
                >
                  Keluar
                </button>
              </>
            ) : (
              <>
                <Link href="/login" onClick={() => setOpen(false)} className={buttonClass("secondary", "lg", "w-full")}>
                  Masuk
                </Link>
                <Link href="/register" onClick={() => setOpen(false)} className={buttonClass("primary", "lg", "w-full")}>
                  Daftar
                </Link>
              </>
            )}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
