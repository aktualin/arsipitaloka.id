import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/require-admin";
import OrderStatusControl from "@/components/admin/OrderStatusControl";
import Pagination from "@/components/Pagination";
import { clampPage, parsePage, parsePerPage } from "@/lib/pagination";
import PageLoader from "@/components/PageLoader";

export const metadata = {
  title: "Detail Order — Admin",
};

function rupiah(value: unknown): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

export default function AdminOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; per?: string }>;
}) {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminOrderDetailPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminOrderDetailPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; per?: string }>;
}) {
  await connection();

  const admin = await requireAdmin();
  if (!admin) notFound();

  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      user: { select: { name: true, email: true } },
      items: {
        include: {
          book: { select: { id: true, title: true, slug: true } },
        },
      },
    },
  });
  if (!order) notFound();

  const sp = await searchParams;
  const perPage = parsePerPage(sp.per);
  const itemTotal = order.items.length;
  const page = clampPage(parsePage(sp.page), itemTotal, perPage);
  const visibleItems = order.items.slice(
    (page - 1) * perPage,
    page * perPage,
  );

  const dateFmt = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const subtotal = order.items.reduce(
    (sum, item) => sum + Number(item.priceUsd) * item.qty,
    0,
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-heading text-2xl font-bold text-ink">
          Order #{order.id.slice(-8)}
        </h1>
        <p className="text-sm text-ink-mute">
          Dibuat {dateFmt.format(order.createdAt)}
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <section className="rounded-card border border-line bg-white p-5">
          <h2 className="text-xs uppercase tracking-wide text-ink-mute">
            Pembeli
          </h2>
          <p className="mt-1 font-medium text-ink">{order.user.name}</p>
          <p className="text-sm text-ink-soft">{order.user.email}</p>
          {order.deliveryAddress ? (
            <p className="mt-2 whitespace-pre-line text-sm text-ink-soft">
              {order.deliveryAddress}
            </p>
          ) : null}
        </section>

        <section className="rounded-card border border-line bg-white p-5">
          <h2 className="text-xs uppercase tracking-wide text-ink-mute">
            Pembayaran
          </h2>
          <p className="mt-1 text-sm text-ink">
            Metode: {order.paymentMethod ?? "—"}
          </p>
          <p className="text-sm text-ink">
            Provider: {order.paymentProvider ?? "—"}
          </p>
          <p className="text-sm text-ink">
            Ref: {order.paymentRef ?? "—"}
          </p>
          <p className="text-sm text-ink">
            Dibayar: {order.paidAt ? dateFmt.format(order.paidAt) : "—"}
          </p>
          <p className="text-sm text-ink">
            Pengiriman: {order.deliveryMethod}
          </p>
        </section>

        <section className="rounded-card border border-line bg-white p-5">
          <h2 className="text-xs uppercase tracking-wide text-ink-mute">
            Status
          </h2>
          <p className="mt-1 text-sm text-ink">
            Status: {order.status}
          </p>
          <div className="mt-2">
            <OrderStatusControl orderId={order.id} status={order.status} />
          </div>
        </section>
      </div>

      <section className="overflow-x-auto rounded-card border border-line bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line bg-surface text-xs uppercase tracking-wide text-ink-mute">
            <tr>
              <th className="px-4 py-3 font-medium">Buku</th>
              <th className="px-4 py-3 font-medium">Qty</th>
              <th className="px-4 py-3 font-medium">Harga (Rp)</th>
              <th className="px-4 py-3 font-medium">Subtotal (Rp)</th>
            </tr>
          </thead>
          <tbody>
            {visibleItems.map((item) => (
              <tr
                key={item.id}
                className="border-b border-line last:border-0"
              >
                <td className="px-4 py-3 text-ink">{item.title}</td>
                <td className="px-4 py-3 text-ink-soft">{item.qty}</td>
                <td className="px-4 py-3 text-ink-soft">
                  {rupiah(item.priceUsd)}
                </td>
                <td className="px-4 py-3 text-ink">
                  {rupiah(Number(item.priceUsd) * item.qty)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <Pagination
        basePath={`/admin/orders/${order.id}`}
        page={page}
        perPage={perPage}
        total={itemTotal}
        label="item"
      />

      <section className="rounded-card border border-line bg-white p-5">
        <h2 className="font-heading text-lg font-bold text-ink">Ringkasan</h2>
        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Subtotal item</dt>
            <dd className="text-ink">{rupiah(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-soft">Pajak ({order.taxType ?? "—"})</dt>
            <dd className="text-ink">{rupiah(order.taxAmount)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-1 font-semibold">
            <dt>Total</dt>
            <dd>{rupiah(order.total)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
