"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import RichTextField from "@/components/editor/RichTextField";
import ImageField from "@/components/admin/ImageField";
import { petitionTopicOptions } from "@/lib/petition-topics";

/**
 * Form ubah petisi untuk admin — isinya memakai editor rich-text yang sama
 * dengan form user (gaya MS Word), termasuk unggah gambar & audio.
 *
 * `slug` dan pembuatnya sengaja TIDAK bisa diubah: slug sudah tersebar
 * sebagai URL publik, dan kepengarangan bukan milik admin.
 */
export default function PetitionEditForm({
  action,
  petition,
}: {
  action: (formData: FormData) => void | Promise<void>;
  petition: {
    id: string;
    slug: string;
    title: string;
    excerpt: string | null;
    body: string | null;
    coverUrl: string | null;
    decisionMaker: string;
    topic: string;
    location: string | null;
    goal: number;
    reviewNote: string | null;
  };
}) {
  const [coverUrl, setCoverUrl] = useState(petition.coverUrl ?? "");
  const [uploading, setUploading] = useState(false);

  const input =
    "w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm outline-none focus:border-maroon";

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="id" value={petition.id} />
      <input type="hidden" name="coverUrl" value={coverUrl} />

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-neutral-700">
          Judul <span className="text-red-600">*</span>
        </span>
        <input
          type="text"
          name="title"
          defaultValue={petition.title}
          required
          maxLength={140}
          className={input}
        />
      </label>

      <p className="rounded-lg bg-neutral-50 px-4 py-2.5 text-xs text-neutral-500">
        Slug (tidak bisa diubah):{" "}
        <code className="text-neutral-700">/petitions/{petition.slug}</code>
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-neutral-700">
            Pengambil keputusan <span className="text-red-600">*</span>
          </span>
          <input
            type="text"
            name="decisionMaker"
            defaultValue={petition.decisionMaker}
            required
            maxLength={160}
            className={input}
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-neutral-700">
            Kategori / topik
          </span>
          <select
            name="topic"
            defaultValue={petition.topic}
            className={`min-h-11 ${input}`}
          >
            {petitionTopicOptions().map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-neutral-700">
            Lokasi
          </span>
          <input
            type="text"
            name="location"
            defaultValue={petition.location ?? ""}
            maxLength={120}
            className={input}
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-neutral-700">
            Target tanda tangan
          </span>
          <input
            type="number"
            name="goal"
            defaultValue={petition.goal}
            min={100}
            max={1000000}
            step={100}
            className={input}
          />
        </label>
      </div>

      <ImageField
        name="_coverUpload"
        label="Gambar sampul"
        kind="image"
        endpoint="/api/uploads"
        value={coverUrl || null}
        help="Kosongkan field tersembunyi dengan menghapus gambar lalu simpan."
        onUploaded={(meta) => setCoverUrl(meta.url)}
      />

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-neutral-700">
          Ringkasan
        </span>
        <textarea
          name="excerpt"
          defaultValue={petition.excerpt ?? ""}
          rows={2}
          maxLength={300}
          className={input}
        />
        <span className="mt-1 block text-xs text-neutral-500">
          Kalau dikosongkan, diambil otomatis dari isi petisi.
        </span>
      </label>

      <RichTextField
        name="body"
        label="Isi petisi"
        value={petition.body ?? ""}
        uploadEndpoint="/api/uploads"
        allowAudio
        maxImages={30}
        onBusyChange={setUploading}
        help="Editor sama seperti milik user: heading, daftar, tabel, gambar, audio, video YouTube, tautan."
      />

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-neutral-700">
          Catatan untuk pembuat petisi
        </span>
        <textarea
          name="reviewNote"
          defaultValue={petition.reviewNote ?? ""}
          rows={2}
          maxLength={500}
          className={input}
        />
        <span className="mt-1 block text-xs text-neutral-500">
          Tampil di halaman “Petisi Saya” milik pembuatnya. Boleh dikosongkan.
        </span>
      </label>

      <button
        type="submit"
        disabled={uploading}
        className="inline-flex h-10 items-center gap-2 rounded-full bg-maroon-dark px-6 text-sm font-medium text-white transition hover:bg-maroon disabled:opacity-50"
      >
        <Save size={15} />
        <span className="truncate">
          {uploading ? "Menunggu unggahan…" : "Simpan perubahan"}
        </span>
      </button>
    </form>
  );
}
