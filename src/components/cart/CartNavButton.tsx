"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";

/**
 * Tombol keranjang di header: ikon + badge jumlah item.
 *
 * `fetch("/api/cart")` saat mount untuk angka badge; 401 (belum login) →
 * tanpa badge, tautan tetap ke /cart (proxy mengarahkan ke login). Dengar
 * event `cart:changed` agar badge langsung ikut berubah setelah "Tambah ke
 * Keranjang".
 */
export default function CartNavButton({
  className = "",
}: {
  /** Kelas tambahan untuk tombol. */
  className?: string;
  /** @deprecated satu-satunya varian sekarang adalah tombol; prop diabaikan. */
  variant?: "button";
}) {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    fetch("/api/cart", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { count?: number } | null) => {
        if (active && typeof data?.count === "number") setCount(data.count);
      })
      .catch(() => {
        /* biarkan tanpa badge bila sesi/keranjang gagal dibaca */
      });

    function onChanged(e: Event) {
      const detail = (e as CustomEvent<{ count?: number }>).detail;
      if (typeof detail?.count === "number") setCount(detail.count);
    }
    window.addEventListener("cart:changed", onChanged);

    return () => {
      active = false;
      window.removeEventListener("cart:changed", onChanged);
    };
  }, []);

  const badge =
    count && count > 0 ? (
      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-maroon px-1 text-[10px] font-semibold leading-none text-white shadow">
        {count > 99 ? "99+" : count}
      </span>
    ) : null;

  return (
    <Link
      href="/cart"
      aria-label={count ? `Keranjang (${count})` : "Keranjang"}
      className={`relative inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-maroon-50 hover:text-maroon ${className}`}
    >
      <ShoppingCart size={20} />
      {badge}
    </Link>
  );
}
