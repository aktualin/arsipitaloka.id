import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/library";
import { INFINITE_PAGE_SIZE } from "@/lib/pagination";
import InfiniteList from "@/components/InfiniteList";
import { findUserOrders, OrderCard } from "@/components/account/OrderCard";
import { loadMoreOrders } from "@/components/account/load-more";
import PageLoader from "@/components/PageLoader";
import { buildPrivateMetadata } from "@/lib/seo";

export const metadata = buildPrivateMetadata({
  title: "Riwayat Order",
  description:
    "Riwayat pembelian buku dan status pembayaran akun Anda di Arsip Pitaloka.",
  path: "/account/orders",
});

export default function AccountOrdersPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AccountOrdersPageContent />
    </Suspense>
  );
}

async function AccountOrdersPageContent() {
  await connection();

  const user = await requireUser();

  const [total, orders] = await Promise.all([
    prisma.order.count({ where: { userId: user.id } }),
    findUserOrders(user.id, 0, INFINITE_PAGE_SIZE),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-heading text-2xl font-bold text-black">
          Riwayat Order
        </h1>
        <p className="text-sm text-neutral-500">
          {total} order tercatat. Order berstatus lunas atau dikirim sudah
          memberi hak akses ke buku.
        </p>
      </header>

      {orders.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center">
          <p className="font-medium text-black">Belum ada order</p>
          <p className="mt-1 text-sm text-neutral-500">
            Order yang Anda buat akan tampil di sini.
          </p>
        </div>
      ) : (
        <InfiniteList
          className="space-y-4"
          initialCount={orders.length}
          total={total}
          loadMore={loadMoreOrders}
          label="order"
        >
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </InfiniteList>
      )}
    </div>
  );
}
