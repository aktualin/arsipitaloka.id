"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Link2, Mail, MessageCircle, Send } from "lucide-react";

/**
 * Bagikan petisi ke media sosial + salin tautan.
 *
 * Hanya dirender untuk petisi yang SUDAH TAYANG (status `PUBLISHED`) — URL
 * petisi yang masih ditinjau memang 404, jadi tidak ada gunanya dibagikan.
 *
 * SSR: href disusun dari path relatif dulu supaya markup server dan render
 * klien pertama identik (hindari hydration mismatch); origin baru ditempel
 * setelah mount lewat `useEffect`.
 */

type Props = {
  slug: string;
  title: string;
  /** Ikon saja (tanpa teks "Bagikan") — untuk daftar yang sempit. */
  compact?: boolean;
  className?: string;
};

export default function PetitionShare({
  slug,
  title,
  compact = false,
  className = "",
}: Props) {
  const path = `/petitions/${slug}`;
  const [full, setFull] = useState(path);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setFull(window.location.origin + path);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [path]);

  const copy = useCallback(async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(full);
    } catch {
      // Fallback untuk konteks non-secure / browser lama.
      const area = document.createElement("textarea");
      area.value = full;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
      } catch {
        /* biarkan; pengguna masih bisa menyalin manual */
      }
      area.remove();
    }

    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }, [full]);

  const teks = encodeURIComponent(`${title} ${full}`);
  const url = encodeURIComponent(full);
  const judul = encodeURIComponent(title);

  const tautan = [
    {
      kunci: "whatsapp",
      label: "WhatsApp",
      href: `https://wa.me/?text=${teks}`,
      className: "hover:border-green-600 hover:text-green-600",
      icon: <MessageCircle size={17} />,
    },
    {
      kunci: "telegram",
      label: "Telegram",
      href: `https://t.me/share/url?url=${url}&text=${judul}`,
      className: "hover:border-sky-500 hover:text-sky-500",
      icon: <Send size={17} />,
    },
    {
      kunci: "facebook",
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      className: "hover:border-blue-700 hover:text-blue-700",
      icon: (
        <svg
          width={17}
          height={17}
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M13.5 21v-8h2.7l.4-3.2h-3.1V7.9c0-.9.3-1.5 1.6-1.5h1.6V3.5c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.5H7.8V13h2.7v8z" />
        </svg>
      ),
    },
    {
      kunci: "x",
      label: "X (Twitter)",
      href: `https://x.com/intent/post?text=${judul}&url=${url}`,
      className: "hover:border-black hover:text-black",
      icon: (
        <svg
          width={16}
          height={16}
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M17.53 3h3.02l-6.6 7.54L21.75 21h-6.02l-4.71-6.16L5.63 21H2.6l7.06-8.07L2.25 3h6.17l4.26 5.63L17.53 3zm-1.06 16.2h1.67L7.6 4.72H5.81L16.47 19.2z" />
        </svg>
      ),
    },
    {
      kunci: "linkedin",
      label: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      className: "hover:border-sky-700 hover:text-sky-700",
      icon: (
        <svg
          width={16}
          height={16}
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.05c.53-.95 1.83-1.95 3.77-1.95 4.03 0 4.78 2.5 4.78 5.75V21h-4v-5.6c0-1.34-.03-3.06-1.9-3.06-1.9 0-2.19 1.45-2.19 2.96V21H9z" />
        </svg>
      ),
    },
    {
      kunci: "email",
      label: "Email",
      href: `mailto:?subject=${judul}&body=${encodeURIComponent(
        `${title}\n\n${full}`,
      )}`,
      className: "hover:border-amber-600 hover:text-amber-600",
      icon: <Mail size={17} />,
    },
  ];

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {compact ? null : (
        <span className="mr-0.5 text-xs font-medium text-neutral-500">
          Bagikan:
        </span>
      )}
      {tautan.map((item) => (
        <a
          key={item.kunci}
          href={item.href}
          target="_blank"
          rel="noreferrer"
          data-petition-share={item.kunci}
          aria-label={`Bagikan ke ${item.label}`}
          title={`Bagikan ke ${item.label}`}
          className={`inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 transition active:scale-95 ${item.className}`}
        >
          {item.icon}
        </a>
      ))}

      <button
        type="button"
        onClick={copy}
        data-petition-share="salin"
        aria-label="Salin tautan petisi"
        title="Salin tautan petisi"
        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-neutral-200 px-3 text-xs font-medium text-neutral-600 transition hover:border-maroon hover:text-maroon active:scale-95"
      >
        {copied ? <Check size={15} /> : <Link2 size={15} />}
        <span>{copied ? "Tersalin!" : "Salin link"}</span>
      </button>
    </div>
  );
}
