import Reveal from "@/components/ui/Reveal";

/**
 * Band statistik di halaman `/about` — empat kartu angka. Angka/label
 * mengikuti desain ("600+ Books", "Updated News", …).
 */
const COLUMNS = [
  { number: "600+", label: "Books" },
  { number: "Updated", label: "News" },
  { number: "1000+", label: "Documentations" },
  { number: "Updated", label: "Social Media" },
];

export default function AboutStats() {
  return (
    <section aria-label="Ringkasan arsip" className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {COLUMNS.map((col, index) => (
          <Reveal key={col.label} delay={index * 60} className="h-full">
            <div className="flex h-full flex-col items-center justify-center rounded-card border border-line bg-white px-4 py-8 text-center shadow-card">
              <dd className="font-heading order-1 text-3xl font-extrabold leading-none text-maroon sm:text-4xl lg:text-5xl">
                {col.number}
              </dd>
              <dt className="order-2 mt-2 text-sm font-medium text-ink-soft sm:text-base">
                {col.label}
              </dt>
            </div>
          </Reveal>
        ))}
      </dl>
    </section>
  );
}
