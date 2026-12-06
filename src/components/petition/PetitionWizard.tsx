"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Send,
} from "lucide-react";
import RichTextField from "@/components/editor/RichTextField";
import ImageField from "@/components/admin/ImageField";
import { petitionTopicOptions, petitionTopicLabel } from "@/lib/petition-topics";

/**
 * Wizard pembuatan petisi — satu langkah per layar (bukan satu form panjang).
 *
 * - Nama & email dari sesi, read-only (identitas tidak bisa diubah sendiri).
 * - Tombol "Lanjut" nonaktif sampai field wajib langkah itu valid; langkah
 *   terakhir "Kirim" nonaktif sampai pernyataan dicentang.
 * - Isian TIDAK hilang saat mundur-maju: semua field hidup di satu state.
 * - Draft disimpan ke localStorage, jadi tab yang tertutup tak sengaja bisa
 *   dilanjutkan dari langkah terakhir (kecuali centang pernyataan).
 */

const TITLE_MIN = 10;
const TITLE_MAX = 140;
const BODY_MIN = 200;
const GOAL_MIN = 100;
const GOAL_MAX = 1_000_000;

const DRAFT_KEY = "petisi-draft-v1";
const TOTAL_STEPS = 7;
const FADE_MS = 200;

/** Perkiraan panjang teks isi (tanpa tag) untuk umpan balik di wizard. */
function plainLength(html: string): number {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim().length;
}

type Draft = {
  step: number;
  title: string;
  decisionMaker: string;
  topic: string;
  location: string;
  goal: string;
  excerpt: string;
  body: string;
  coverUrl: string;
};

export default function PetitionWizard({
  user,
  defaultGoal,
}: {
  user: { name: string; email: string };
  defaultGoal: number;
}) {
  const router = useRouter();

  const [step, setStep] = useState(1);
  /** "in" = tampil penuh, "out" = sedang memudar sebelum ganti langkah. */
  const [phase, setPhase] = useState<"in" | "out">("in");
  const transitionTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);
  }, []);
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
  const [hydrated, setHydrated] = useState(false);

  const topics = useMemo(() => petitionTopicOptions(), []);
  const bodyLength = plainLength(body);
  const goalNum = Number.parseInt(goal, 10);

  // --- Hidrasi draft dari localStorage (sekali, saat mount) ---
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw) as Partial<Draft>;
        if (typeof d.title === "string") setTitle(d.title);
        if (typeof d.decisionMaker === "string") setDecisionMaker(d.decisionMaker);
        if (typeof d.topic === "string") setTopic(d.topic);
        if (typeof d.location === "string") setLocation(d.location);
        if (typeof d.goal === "string") setGoal(d.goal);
        if (typeof d.excerpt === "string") setExcerpt(d.excerpt);
        if (typeof d.body === "string") setBody(d.body);
        if (typeof d.coverUrl === "string") setCoverUrl(d.coverUrl);
        if (typeof d.step === "number") {
          setStep(Math.min(Math.max(1, d.step), TOTAL_STEPS));
        }
      }
    } catch {
      /* localStorage bisa dilempar di mode privat — abaikan, mulai kosong. */
    }
    setHydrated(true);
  }, []);

  // --- Simpan draft tiap perubahan (setelah hidrasi) ---
  useEffect(() => {
    if (!hydrated) return;
    try {
      const draft: Draft = {
        step,
        title,
        decisionMaker,
        topic,
        location,
        goal,
        excerpt,
        body,
        coverUrl,
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* abaikan */
    }
  }, [
    hydrated,
    step,
    title,
    decisionMaker,
    topic,
    location,
    goal,
    excerpt,
    body,
    coverUrl,
  ]);

  const handleBusyChange = useCallback((busy: boolean) => {
    setUploading(busy);
  }, []);

  function isStepValid(s: number): boolean {
    if (uploading) return false;
    switch (s) {
      case 1:
        return title.trim().length >= TITLE_MIN;
      case 2:
        return decisionMaker.trim().length > 0;
      case 3:
        return topic.trim().length > 0;
      case 4:
        return Number.isFinite(goalNum) && goalNum >= GOAL_MIN && goalNum <= GOAL_MAX;
      case 5:
        return true; // sampul opsional
      case 6:
        return bodyLength >= BODY_MIN;
      default:
        return true;
    }
  }

  const canSubmit =
    !uploading &&
    status !== "sending" &&
    affirm &&
    [1, 2, 3, 4, 6].every(isStepValid);

  /** Pindah langkah dengan animasi: fade-out dulu, ganti isi, lalu fade-in. */
  function goTo(target: number) {
    const clamped = Math.min(TOTAL_STEPS, Math.max(1, target));
    if (clamped === step || transitionTimer.current !== null || status === "sending") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function changeStep() {
      transitionTimer.current = null;
      setStep(clamped);
      window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
      setPhase("in");
    }
    if (reducedMotion) {
      changeStep();
    } else {
      setPhase("out");
      transitionTimer.current = window.setTimeout(changeStep, FADE_MS);
    }
  }

  function next() {
    if (!isStepValid(step)) return;
    goTo(step + 1);
  }

  function back() {
    goTo(step - 1);
  }

  async function submit() {
    if (!canSubmit) return;
    setStatus("sending");
    setError(null);
    try {
      const res = await fetch("/api/petitions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          decisionMaker,
          topic,
          location,
          goal: goalNum,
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
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* abaikan */
      }
      router.push(json.redirectUrl ?? "/account/petitions");
    } catch {
      setStatus("error");
      setError("Gagal mengirim petisi. Periksa koneksi.");
    }
  }

  const inputClass =
    "w-full rounded-lg border border-neutral-300 px-4 py-3 text-base outline-none focus:border-maroon";

  const percent = Math.round((step / TOTAL_STEPS) * 100);

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-8 sm:py-12">
      {/* Indikator langkah */}
      <div className="mb-8">
        <p className="text-xs font-medium text-neutral-500">
          Langkah {step} dari {TOTAL_STEPS}
        </p>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
          <div
            className="h-full rounded-full bg-maroon transition-[width] duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div
        className={`min-h-[320px] transition-[opacity,translate] duration-200 ease-out motion-reduce:transition-none ${
          phase === "out"
            ? "translate-y-1 opacity-0"
            : "translate-y-0 opacity-100"
        }`}
      >
        {step === 1 && (
          <Step
            title="Apa judul petisinya?"
            hint="Buat singkat dan jelas — ini yang pertama dilihat orang."
          >
            <input
              autoFocus
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX))}
              onKeyDown={(e) => e.key === "Enter" && next()}
              placeholder="Mis. Stop penggunaan gas air mata di stadion"
              className={inputClass}
            />
            <p className="mt-2 text-xs text-neutral-500">
              {title.trim().length}/{TITLE_MAX} karakter — minimal {TITLE_MIN}.
            </p>
          </Step>
        )}

        {step === 2 && (
          <Step
            title="Siapa yang dituju petisi ini?"
            hint="Pihak yang punya wewenang mengabulkan tuntutan Anda."
          >
            <input
              autoFocus
              type="text"
              value={decisionMaker}
              onChange={(e) => setDecisionMaker(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && next()}
              placeholder="Mis. Menteri Pendidikan"
              className={inputClass}
            />
          </Step>
        )}

        {step === 3 && (
          <Step
            title="Topik & lokasi"
            hint="Topik membantu orang menemukan petisi Anda. Lokasi opsional."
          >
            <label className="mb-1 block text-sm font-medium text-neutral-700">
              Kategori / topik
            </label>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className={`${inputClass} min-h-12`}
            >
              {topics.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <label className="mt-4 mb-1 block text-sm font-medium text-neutral-700">
              Lokasi <span className="font-normal text-neutral-400">(opsional)</span>
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Mis. Bandung, Jawa Barat"
              className={inputClass}
            />
          </Step>
        )}

        {step === 4 && (
          <Step
            title="Berapa target tanda tangan?"
            hint="Jadi tolok ukur kemajuan. Bisa diubah nanti oleh admin."
          >
            <input
              autoFocus
              type="number"
              value={goal}
              min={GOAL_MIN}
              max={GOAL_MAX}
              step={100}
              onChange={(e) => setGoal(e.target.value)}
              className={inputClass}
            />
            <p className="mt-2 text-xs text-neutral-500">
              Antara {GOAL_MIN.toLocaleString("id-ID")} dan{" "}
              {GOAL_MAX.toLocaleString("id-ID")}.
            </p>
          </Step>
        )}

        {step === 5 && (
          <Step
            title="Tambahkan gambar sampul"
            hint="Opsional, tapi petisi bergambar lebih menarik perhatian."
          >
            <ImageField
              name="coverUrl"
              label="Gambar sampul"
              kind="image"
              endpoint="/api/uploads"
              value={coverUrl || null}
              help="Tampil di kartu daftar petisi dan di atas halaman petisi."
              onUploaded={(meta) => setCoverUrl(meta.url)}
            />
          </Step>
        )}

        {step === 6 && (
          <Step
            title="Ceritakan masalahnya"
            hint="Jelaskan apa yang terjadi dan apa yang Anda minta."
          >
            <RichTextField
              name="body"
              label="Isi petisi"
              hideLabel
              value={body}
              onChange={setBody}
              uploadEndpoint="/api/uploads"
              allowAudio
              maxImages={20}
              onBusyChange={handleBusyChange}
              help="Seperti Microsoft Word: heading, daftar, tabel, gambar, audio, video YouTube, tautan."
            />
            <p
              className={`mt-1 text-xs ${
                bodyLength < BODY_MIN ? "text-neutral-500" : "text-green-700"
              }`}
            >
              {bodyLength} karakter — minimal {BODY_MIN}.
            </p>
            <label className="mt-4 mb-1 block text-sm font-medium text-neutral-700">
              Ringkasan <span className="font-normal text-neutral-400">(opsional)</span>
            </label>
            <textarea
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value.slice(0, 300))}
              rows={2}
              placeholder="Kalau kosong, diambil otomatis dari isi petisi."
              className={inputClass}
            />
          </Step>
        )}

        {step === 7 && (
          <Step
            title="Tinjau & kirim"
            hint="Pastikan semuanya benar. Petisi ditinjau admin sebelum tayang."
          >
            <dl className="divide-y divide-neutral-200 rounded-xl border border-neutral-200">
              <Review label="Pembuat" value={`${user.name} · ${user.email}`} />
              <Review label="Judul" value={title} />
              <Review label="Pengambil keputusan" value={decisionMaker} />
              <Review label="Topik" value={petitionTopicLabel(topic)} />
              <Review label="Lokasi" value={location || "—"} />
              <Review
                label="Target"
                value={`${(Number.isFinite(goalNum) ? goalNum : 0).toLocaleString("id-ID")} tanda tangan`}
              />
              <Review label="Sampul" value={coverUrl ? "Terunggah" : "Tanpa sampul"} />
              <Review label="Isi" value={`${bodyLength} karakter`} />
            </dl>

            <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-neutral-300 bg-white p-4">
              <input
                type="checkbox"
                checked={affirm}
                onChange={(e) => setAffirm(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-maroon-dark"
              />
              <span className="text-sm leading-relaxed text-neutral-700">
                Saya menyatakan mengisi data dengan sebenar-benarnya, dan isi
                petisi ini benar serta dapat saya pertanggungjawabkan.
              </span>
            </label>

            {error ? (
              <p
                className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
                role="alert"
              >
                {error}
              </p>
            ) : null}
          </Step>
        )}
      </div>

      {/* Baris aksi: Kembali kiri-bawah, Lanjut/Kirim kanan-bawah */}
      <div className="mt-8 flex items-center justify-between gap-3">
        {step > 1 ? (
          <button
            type="button"
            onClick={back}
            disabled={phase === "out" || status === "sending"}
            className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-neutral-600 transition hover:bg-neutral-100 active:scale-95"
          >
            <ArrowLeft size={16} />
            Kembali
          </button>
        ) : (
          <a
            href="/petitions"
            className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-neutral-500 transition hover:bg-neutral-100"
          >
            <ArrowLeft size={16} />
            Keluar
          </a>
        )}

        {step < TOTAL_STEPS ? (
          <button
            type="button"
            onClick={next}
            disabled={phase === "out" || !isStepValid(step)}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-maroon-dark px-7 text-sm font-medium text-white transition hover:bg-maroon disabled:cursor-not-allowed disabled:opacity-50"
          >
            Lanjut
            <ArrowRight size={16} />
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={phase === "out" || !canSubmit}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-maroon-dark px-7 text-sm font-medium text-white transition hover:bg-maroon disabled:cursor-not-allowed disabled:opacity-50"
          >
            {status === "sending" ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={16} />
            )}
            {status === "sending" ? "Mengirim…" : "Kirim petisi"}
          </button>
        )}
      </div>

      {uploading ? (
        <p className="mt-3 text-right text-xs text-neutral-500">
          Menunggu unggahan selesai…
        </p>
      ) : null}
    </div>
  );
}

function Step({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h1 className="font-heading text-2xl font-bold leading-tight text-black sm:text-3xl">
        {title}
      </h1>
      {hint ? (
        <p className="mt-2 text-sm leading-relaxed text-neutral-500">{hint}</p>
      ) : null}
      <div className="mt-6">{children}</div>
    </div>
  );
}

function Review({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4 px-4 py-3">
      <dt className="w-32 shrink-0 text-xs font-medium text-neutral-500">
        {label}
      </dt>
      <dd className="min-w-0 flex-1 break-words text-sm text-neutral-800">
        {value}
      </dd>
    </div>
  );
}
