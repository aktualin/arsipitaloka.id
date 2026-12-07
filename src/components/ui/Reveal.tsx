"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "./cx";

/**
 * Memunculkan konten dengan fade + naik tipis saat masuk viewport — sekali
 * saja, tanpa pustaka. Tanpa JS atau saat `prefers-reduced-motion`, konten
 * langsung terlihat (aturan di globals.css), jadi tidak ada konten yang
 * "hilang" bila skrip gagal.
 */
export default function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  /** Jeda ms — dipakai untuk menahap elemen sebaris (maks ~300). */
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting || e.boundingClientRect.top < 0)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-visible={visible}
      style={{ "--reveal-delay": `${Math.min(delay, 400)}ms` } as React.CSSProperties}
      className={cx("reveal", className)}
    >
      {children}
    </div>
  );
}
