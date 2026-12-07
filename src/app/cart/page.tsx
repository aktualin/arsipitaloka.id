import { Suspense } from "react";
import { connection } from "next/server";
import Image from "next/image";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { requireUser, getOwnedBookIds } from "@/lib/library";
import { getCart } from "@/lib/cart";
import { calculateCartPrice } from "@/lib/pricing";
import { getMidtransConfig } from "@/lib/midtrans";
import Footer from "@/components/home/Footer";
import RemoveFromCartButton from "@/components/cart/RemoveFromCartButton";
import CartCheckoutButton from "@/components/cart/CartCheckoutButton";
import SiteHeader from "@/components/layout/SiteHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { buildPrivateMetadata } from "@/lib/seo";

export const metadata = buildPrivateMetadata({
  title: "Keranjang",
  description: "Keranjang belanja buku Arsip Pitaloka Anda.",
  path: "/cart",
});

function formatIdr(n: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
}

export default function CartPage() {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <SiteHeader />
      <Suspense
        fallback={
          <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-10 sm:px-6 lg:px-8">
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </main>
        }
      >
        <CartPageContent />
      </Suspense>
      <Footer />
    </div>
  );
}

async function CartPageContent() {
  await connection();

  const user = await requireUser();
  const cart = await getCart(user.id);

  // Buku yang sudah dimiliki user tidak boleh dibeli lagi — itemnya
  // ditandai di daftar dan tidak ikut dihitung harga/checkout.
  const ownedIds = new Set(
    await getOwnedBookIds(
      user.id,
      cart.map((entry) => entry.book.id),
    ),
  );

  // Hanya buku yang masih bisa dibeli yang ikut dihitung harga/checkout.
  const buyable = cart.filter(
    (entry) => !entry.book.archived && !ownedIds.has(entry.book.id),
  );
  const price = await calculateCartPrice(buyable.map((e) => e.book.priceUsd));
  const config = await getMidtransConfig();

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="flex items-center gap-2 font-heading text-3xl font-bold text-ink">
          <ShoppingCart size={26} aria-hidden /> Keranjang
        </h1>
        <p className="mt-1 text-sm text-ink-mute">
          Buku yang Anda pilih untuk dibeli. Bayar sekaligus lewat Midtrans.
        </p>
      </header>

      {cart.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart size={22} aria-hidden />}
          title="Keranjang Anda kosong"
          description="Jelajahi katalog dan tambahkan buku ke keranjang."
          action={<ButtonLink href="/books">Lihat Katalog</ButtonLink>}
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
          {/* Daftar item */}
          <ul className="space-y-4">
            {cart.map((entry) => {
              const { book } = entry;
              const href = `/books/e-book/${book.slug}`;
              const owned = ownedIds.has(book.id);
              return (
                <li
                  key={entry.id}
                  className="flex gap-4 rounded-card border border-line bg-white p-4 shadow-card"
                >
                  <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-control bg-bookcover">
                    {book.coverUrl ? (
                      <Image
                        src={book.coverUrl}
                        alt={book.title}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col">
                    <h2 className="font-semibold text-ink">
                      <Link href={href} className="hover:text-maroon hover:underline">
                        {book.title}
                      </Link>
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-mute">
                      by {book.author}
                    </p>
                    {book.archived ? (
                      <p className="mt-1 text-xs font-medium text-red-700">
                        Buku tidak lagi tersedia — akan dilewati saat checkout.
                      </p>
                    ) : null}
                    {owned ? (
                      <p className="mt-1 text-xs text-ink-soft">
                        Sudah Anda miliki — tidak bisa dibeli lagi, akan dilewati
                        saat checkout.{" "}
                        <Link href="/account" className="underline">
                          Buka Pustaka Saya
                        </Link>
                      </p>
                    ) : null}
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <span className="text-sm font-semibold text-ink">
                        {book.isFree ? "Gratis" : formatIdr(Number(book.priceUsd))}
                      </span>
                      <RemoveFromCartButton bookId={book.id} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Ringkasan */}
          <aside className="h-fit rounded-card border border-line bg-white p-5 shadow-card lg:sticky lg:top-24">
            <h2 className="font-semibold text-ink">Ringkasan</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-ink-soft">
                <dt>Jumlah buku</dt>
                <dd>{buyable.length}</dd>
              </div>
              {config.enabled ? (
                <>
                  <div className="flex justify-between text-ink-soft">
                    <dt>Subtotal</dt>
                    <dd>{formatIdr(price.subtotal)}</dd>
                  </div>
                  {price.taxAmount > 0 ? (
                    <div className="flex justify-between text-ink-soft">
                      <dt>Pajak</dt>
                      <dd>{formatIdr(price.taxAmount)}</dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink">
                    <dt>Total</dt>
                    <dd>{formatIdr(price.total)}</dd>
                  </div>
                </>
              ) : (
                <p className="text-xs text-ink-mute">
                  Pembayaran online belum diaktifkan. Hubungi kami untuk
                  pembelian manual.
                </p>
              )}
            </dl>

            {buyable.length > 0 ? (
              <div className="mt-5">
                <CartCheckoutButton />
              </div>
            ) : (
              <p className="mt-5 text-xs text-ink-mute">
                Tidak ada buku yang bisa dibeli di keranjang.
              </p>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
