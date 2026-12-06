"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import RichTextField from "@/components/editor/RichTextField";
import ImageField from "@/components/admin/ImageField";
import { petitionTopicOptions } from "@/lib/petition-topics";

/**
 * Form pembuatan petisi.
 *
 * Nama & email diambil dari sesi dan `readOnly` — syarat fitur: identitas
 * pembuat tidak boleh diketik/diubah sendiri.
 *
 * Tombol kirim nonaktif selama salah satu belum beres: field wajib kosong,
 * checkbox pernyataan belum dicentang, masih ada berkas yang terunggah, atau
 * permintaan sedang berjalan. Yang terakhir itu juga yang mencegah dobel
 * submit dari klik berulang.
 */

const TITLE_MIN = 10;
const TITLE_MAX = 140;
const BODY_MIN = 200;

/** Perkiraan panjang teks isi (tanpa tag) untuk umpan balik di form. */
function plainLength(html: string): number {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim().length;
}

export default function PetitionForm({
  user,
  defaultGoal,
}: {
  user: { name: string; email: string };
  defaultGoal: number;
}) {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [decisionMaker, setDecisionMaker] = useState("");
  const [topic, setTopic] = useState("lainnya");
  const [location, setLocation] = useState("");
  const [goal, setGoal] = useState(String(defaultGoal));
  const [excerpt, setExcerpt] = useState("");
  const [body, setBody] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [affirm, setAffirm] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const topics = useMemo(() => petitionTopicOptions(), []);
  const bodyLength = plainLength(body);

  const missing =
    title.trim().length < TITLE_MIN ||
    decisionMaker.trim().length === 0 ||
    bodyLength < BODY_MIN ||
    !Number.isFinite(Number.parseInt(goal, 10));

  const disabled = missing || !affirm || uploading || status === "sending";

  const handleBusyChange = useCallback((busy: boolean) => {
    setUploading(busy);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    // Jaring kedua terhadap dobel submit: walau tombolnya sudah disabled,
    // Enter di dalam input bisa memicu submit lagi.
    if (disabled) return;

    setStatus("sending");
    setError(null);

    try {
      const res = await fetch("/api/petisi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          decisionMaker,
          topic,
          location,
          goal: Number.parseInt(goal, 10),
          excerpt,
          body,
          coverUrl: coverUrl || null,
          affirm,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        redirectUrl?: string;
        error?: string;
      };

      if (!res.ok || !json.ok) {
        setStatus("error");
        setError(json.error ?? "Gagal mengirim petisi.");
        return;
      }

      // Jangan arahkan ke /petisi/<slug> — petisi baru masih ON_REVIEW dan
      // URL itu memang 404 sampai disetujui admin.
      router.push(json.redirectUrl ?? "/akun/petisi");
    } catch {
      setStatus("error");
      setError("Gagal mengirim petisi. Periksa koneksi.");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
        <legend className="px-1 text-xs font-medium text-neutral-500">
          Pembuat petisi
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nama">
            <input
              type="text"
              value={user.name}
              readOnly
              aria-describedby="identitas-help"
              className="w-full cursor-not-allowed rounded-lg border border-neutral-200 bg-neutral-100 px-4 py-2.5 text-sm text-neutral-600"
            />
          </Field>
          <Field label="Email">
            <input
              type="email"
              value={user.email}
              readOnly
              className="w-full cursor-not-allowed rounded-lg border border-neutral-200 bg-neutral-100 px-4 py-2.5 text-sm text-neutral-600"
            />
          </Field>
        </div>
        <p id="identitas-help" className="mt-2 text-xs text-neutral-500">
          Diambil dari akun Anda dan tidak bisa diubah di sini. Ubah lewat{" "}
          <a href="/akun/profil" className="text-maroon underline">
            Profil
          </a>
          .
        </p>
      </fieldset>

      <Field
        label="Judul petisi"
        required
        help={`${title.trim().length}/${TITLE_MAX} karakter — minimal ${TITLE_MIN}.`}
      >
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX))}
          placeholder="Mis. Stop penggunaan gas air mata di stadion"
          required
          className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm outline-none focus:border-maroon"
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Pengambil keputusan"
          required
          help="Pihak yang dituju petisi ini."
        >
          <input
            type="text"
            value={decisionMaker}
            onChange={(e) => setDecisionMaker(e.target.value)}
            placeholder="Mis. Menteri Pendidikan"
            required
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm outline-none focus:border-maroon"
          />
        </Field>

        <Field label="Kategori / topik" required>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm outline-none focus:border-maroon"
          >
            {topics.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Lokasi" help="Kota atau provinsi (opsional).">
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Mis. Bandung, Jawa Barat"
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm outline-none focus:border-maroon"
          />
        </Field>

        <Field label="Target tanda tangan" required help="Antara 100 dan 1.000.000.">
          <input
            type="number"
            value={goal}
            min={100}
            max={1000000}
            step={100}
            onChange={(e) => setGoal(e.target.value)}
            required
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm outline-none focus:border-maroon"
          />
        </Field>
      </div>

      <ImageField
        name="coverUrl"
        label="Gambar sampul"
        kind="image"
        endpoint="/api/uploads"
        value={coverUrl || null}
        help="Opsional. Tampil di kartu daftar petisi dan di bagian atas halaman petisi."
        onUploaded={(meta) => setCoverUrl(meta.url)}
      />

      <Field
        label="Ringkasan"
        help={`Opsional, ${excerpt.length}/300 karakter. Kalau kosong, diambil otomatis dari isi petisi.`}
      >
        <textarea
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value.slice(0, 300))}
          rows={2}
          className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm outline-none focus:border-maroon"
        />
      </Field>

      <div>
        <RichTextField
          name="body"
          label="Isi petisi"
          value={body}
          onChange={setBody}
          uploadEndpoint="/api/uploads"
          allowAudio
          maxImages={20}
          onBusyChange={handleBusyChange}
          help="Tulis seperti Microsoft Word: heading, daftar, tabel, gambar (bisa beberapa), audio, video YouTube, dan tautan."
        />
        <p
          className={`mt-1 text-xs ${
            bodyLength < BODY_MIN ? "text-neutral-500" : "text-green-700"
          }`}
        >
          {bodyLength} karakter — minimal {BODY_MIN}.
        </p>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-neutral-300 bg-white p-4">
        <input
          type="checkbox"
          checked={affirm}
          onChange={(e) => setAffirm(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-maroon-dark"
        />
        <span className="text-sm leading-relaxed text-neutral-700">
          Saya menyatakan mengisi data dengan sebenar-benarnya, dan isi petisi
          ini benar serta dapat saya pertanggungjawabkan.
        </span>
      </label>

      {error ? (
        <p
          className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={disabled}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-maroon-dark px-6 text-sm font-medium text-white transition hover:bg-maroon disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status === "sending" ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Send size={16} />
          )}
          <span className="truncate">
            {status === "sending" ? "Mengirim…" : "Kirim petisi"}
          </span>
        </button>

        <p className="text-xs text-neutral-500">
          {uploading
            ? "Menunggu unggahan berkas selesai…"
            : !affirm
              ? "Centang pernyataan di atas untuk mengaktifkan tombol."
              : missing
                ? "Lengkapi field bertanda wajib."
                : "Petisi akan ditinjau admin sebelum tayang."}
        </p>
      </div>
    </form>
  );
}

function Field({
  label,
  required,
  help,
  children,
}: {
  label: string;
  required?: boolean;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-neutral-700">
        {label}
        {required ? <span className="text-red-600"> *</span> : null}
      </span>
      {children}
      {help ? <span className="mt-1 block text-xs text-neutral-500">{help}</span> : null}
    </label>
  );
}
