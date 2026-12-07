"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

type Suggestion = {
  id: string;
  slug: string;
  title: string;
  author: string;
  tabSlug?: string | null;
};

/**
 * Form pencarian global.
 *
 * Submit → `/search?q=<kata kunci>` (atau `basePath` lain). Saran diambil
 * dari `GET /api/search?q=` dengan debounce, dimunculkan sebagai dropdown.
 *
 * Dipakai di navbar/footer/hero beranda, halaman katalog, dan area admin.
 */
export default function SearchBar({
  defaultValue = "",
  placeholder = "Cari buku…",
  size = "md",
  autoFocus = false,
  className = "",
  basePath = "/search",
  withSuggestions = true,
  inputClassName = "",
  buttonClassName = "",
}: {
  defaultValue?: string;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  autoFocus?: boolean;
  className?: string;
  /** Halaman tujuan hasil pencarian. */
  basePath?: string;
  /** Tampilkan dropdown saran dari `/api/search`. */
  withSuggestions?: boolean;
  inputClassName?: string;
  buttonClassName?: string;
}) {
  const router = useRouter();
  const inputId = useId();
  const [value, setValue] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const sizes = {
    sm: { wrap: "h-9", input: "text-sm", pad: "px-3" },
    md: { wrap: "h-11", input: "text-sm", pad: "px-4" },
    lg: { wrap: "h-14", input: "text-base", pad: "px-5" },
  }[size];

  // Saran: debounce 250 ms, batalkan bila ketikan berikutnya.
  useEffect(() => {
    if (!withSuggestions) return;
    const query = value.trim();
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = (await response.json()) as { results?: Suggestion[] };
        setSuggestions((data.results ?? []).slice(0, 8));
        setOpen(true);
      } catch {
        // Gagal fetch saran diabaikan — kolom pencarian tetap bisa dipakai.
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, withSuggestions]);

  // Tutup dropdown saat klik di luar atau tekan Escape.
  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const query = value.trim();
    setOpen(false);
    if (!query) {
      router.push(basePath);
      return;
    }
    router.push(`${basePath}?q=${encodeURIComponent(query)}`);
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <form
        role="search"
        onSubmit={submit}
        className={`flex w-full items-center overflow-hidden rounded-full border border-line bg-white shadow-card transition-[border-color,box-shadow] duration-150 focus-within:border-maroon focus-within:ring-4 focus-within:ring-maroon/15 ${sizes.wrap}`}
      >
        <label htmlFor={inputId} className="sr-only">
          {placeholder}
        </label>
        <input
          id={inputId}
          type="search"
          name="q"
          value={value}
          autoFocus={autoFocus}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          className={`h-full min-w-0 flex-1 bg-transparent ${sizes.pad} ${sizes.input} text-ink outline-none placeholder:text-ink-mute ${inputClassName}`}
        />
        <button
          type="submit"
          aria-label="Cari"
          className={`flex h-full min-w-11 shrink-0 items-center justify-center bg-maroon-dark px-3 py-0 text-white transition-colors hover:bg-maroon sm:px-4 ${buttonClassName}`}
        >
          <Search size={size === "lg" ? 22 : 18} className="sm:w-5 sm:h-5 w-4 h-4" />
        </button>
      </form>

      {open && suggestions.length > 0 ? (
        <ul
          role="listbox"
          aria-label="Saran pencarian"
          className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[60vh] overflow-hidden overflow-y-auto rounded-card border border-line bg-white p-1 shadow-pop"
        >
          {suggestions.map((item) => (
            <li key={item.id} role="option" aria-selected={false}>
              <Link
                href={
                  item.tabSlug
                    ? `/books/${item.tabSlug}/${item.slug}`
                    : `/books/${item.slug}`
                }
                onClick={() => setOpen(false)}
                className="block rounded-control px-4 py-3 hover:bg-maroon-50"
              >
                <span className="block truncate text-sm font-medium text-ink">
                  {item.title}
                </span>
                <span className="block truncate text-xs text-ink-mute">
                  {item.author}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
