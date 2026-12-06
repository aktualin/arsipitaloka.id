"use client";

import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Youtube from "@tiptap/extension-youtube";
import { TableKit } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  LinkIcon,
  ImageIcon,
  MonitorPlay as YoutubeIcon,
  Quote,
  Minus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Table as TableIcon,
  Columns3,
  Rows3,
  Trash2,
  Music,
  Loader2,
} from "lucide-react";
import { fileToDataUrl, FileTooLargeError } from "@/lib/file-to-data-url";
import Audio from "@/components/editor/extensions/Audio";

/**
 * Editor teks kaya (Tiptap) — bold/italic/heading/list/link/tabel/gambar/
 * YouTube, dan (opsional) audio.
 *
 * Mengikuti pola hidden-input TikTokField/IconPicker: nilai HTML disimpan
 * di <input type="hidden"> supaya `saveEntity`/`saveSettings` (yang baca
 * `formData.get(name)`) tidak perlu diubah sama sekali.
 *
 * Dua mode penyimpanan media:
 *
 * - **tanpa `uploadEndpoint`** (perilaku admin yang sudah ada): gambar jadi
 *   data URL base64 di dalam kolom DB;
 * - **dengan `uploadEndpoint`** (form petisi user): gambar & audio diunggah
 *   ke endpoint itu dan yang disimpan hanya URL-nya — baris DB tetap kecil
 *   walau gambarnya banyak.
 */
export default function RichTextField({
  name,
  label,
  value,
  help,
  hideLabel = false,
  uploadEndpoint,
  allowAudio = false,
  maxImages,
  onBusyChange,
  onChange,
}: {
  name: string;
  label: string;
  value?: string | null;
  help?: string;
  hideLabel?: boolean;
  /**
   * Kalau diisi, gambar/audio DIUNGGAH ke URL ini (mis. `/api/uploads`) dan
   * editor menyimpan URL hasilnya. Kalau kosong, gambar jadi data URL base64.
   */
  uploadEndpoint?: string;
  /** Aktifkan tombol audio (butuh `uploadEndpoint`). */
  allowAudio?: boolean;
  /** Batas jumlah gambar dalam satu dokumen. */
  maxImages?: number;
  /**
   * Dipanggil saat ada/berhenti unggahan. Form induk memakainya untuk
   * menonaktifkan tombol submit selama berkas masih terunggah — kalau tidak,
   * isi petisi bisa tersimpan sambil merujuk URL yang belum ada.
   */
  onBusyChange?: (busy: boolean) => void;
  /**
   * Dipanggil tiap isi editor berubah.
   *
   * Form yang disubmit secara native (admin) cukup membaca `<input
   * type="hidden" name={name}>`. Tapi form terkendali yang mengirim JSON
   * (mis. form petisi) menyimpan isinya di state-nya sendiri dan TIDAK
   * pernah membaca hidden input itu — tanpa callback ini, isinya selalu
   * kosong dan tombol kirimnya tidak pernah aktif.
   */
  onChange?: (html: string) => void;
}) {
  const [html, setHtml] = useState(value ?? "");
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  /**
   * `editorProps` ditangkap sekali saat editor dibuat, jadi handler
   * paste/drop tidak bisa langsung memanggil fungsi yang dideklarasikan
   * setelahnya. Ref ini jadi jembatannya — diisi lewat effect, dan
   * handler-nya hanya dipanggil oleh interaksi user (selalu setelah effect).
   */
  const insertImagesRef = useRef<(files: File[]) => void>(() => {});
  /** `onUpdate` ditangkap sekali saat editor dibuat — lihat insertImagesRef. */
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onBusyChange?.(uploading > 0);
  }, [uploading, onBusyChange]);

  /** Unggah satu berkas ke `uploadEndpoint`, balikan URL publiknya. */
  const uploadMedia = useCallback(
    async (file: File, kind: "image" | "audio"): Promise<string | null> => {
      if (!uploadEndpoint) return null;
      setUploading((n) => n + 1);
      setUploadError(null);
      try {
        const body = new FormData();
        body.append("file", file);
        body.append("kind", kind);
        const res = await fetch(uploadEndpoint, { method: "POST", body });
        const json = (await res.json().catch(() => ({}))) as {
          url?: string;
          error?: string;
        };
        if (!res.ok || !json.url) {
          setUploadError(json.error ?? "Gagal mengunggah berkas.");
          return null;
        }
        return json.url;
      } catch {
        setUploadError("Gagal mengunggah berkas. Periksa koneksi.");
        return null;
      } finally {
        setUploading((n) => Math.max(0, n - 1));
      }
    },
    [uploadEndpoint],
  );

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        strike: false,
        codeBlock: false,
        code: false,
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
        },
      }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TableKit.configure({ table: { resizable: true } }),
      Image.configure({
        inline: false,
        HTMLAttributes: { class: "rounded-lg" },
      }),
      Youtube.configure({
        nocookie: true,
        HTMLAttributes: { class: "rounded-lg" },
      }),
      // Node audio hanya didaftarkan kalau memang dipakai, supaya dokumen
      // admin yang lama tidak punya node yang tak dikenal schema-nya.
      ...(allowAudio && uploadEndpoint ? [Audio] : []),
    ],
    content: value ?? "",
    onUpdate: ({ editor }) => {
      const next = editor.getHTML();
      setHtml(next);
      onChangeRef.current?.(next);
    },
    editorProps: {
      // Paste gambar dari clipboard.
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []);
        const images = files.filter((f) => f.type.startsWith("image/"));
        if (images.length === 0) return false;
        event.preventDefault();
        insertImagesRef.current(images);
        return true;
      },
      // Drag-and-drop gambar — yang paling diharapkan dari editor "seperti
      // Google Docs", dan sebelumnya belum ada.
      handleDrop: (_view, event) => {
        const dropped = event as DragEvent;
        const files = Array.from(dropped.dataTransfer?.files ?? []);
        const images = files.filter((f) => f.type.startsWith("image/"));
        if (images.length === 0) return false;
        dropped.preventDefault();
        insertImagesRef.current(images);
        return true;
      },
    },
  });

  /** Jumlah <img> yang sudah ada di dokumen (untuk batas `maxImages`). */
  const countImages = useCallback(() => {
    let total = 0;
    editor?.state.doc.descendants((node) => {
      if (node.type.name === "image") total += 1;
    });
    return total;
  }, [editor]);

  /**
   * Sisipkan beberapa gambar sekaligus.
   *
   * Dengan `uploadEndpoint` berkasnya diunggah dulu; tanpa itu jatuh ke data
   * URL base64 (perilaku admin yang sudah ada).
   */
  const insertImageFiles = useCallback(
    async (files: File[]) => {
      if (!editor || files.length === 0) return;

      let slots = files.length;
      if (typeof maxImages === "number") {
        slots = Math.max(0, maxImages - countImages());
        if (slots === 0) {
          setUploadError(`Maksimal ${maxImages} gambar dalam satu petisi.`);
          return;
        }
      }

      for (const file of files.slice(0, slots)) {
        if (uploadEndpoint) {
          // eslint-disable-next-line no-await-in-loop
          const url = await uploadMedia(file, "image");
          if (url) editor.chain().focus().setImage({ src: url }).run();
          continue;
        }
        try {
          // eslint-disable-next-line no-await-in-loop
          const src = await fileToDataUrl(file);
          editor.chain().focus().setImage({ src }).run();
        } catch (err) {
          setUploadError(
            err instanceof FileTooLargeError
              ? err.message
              : "Gagal memuat gambar.",
          );
        }
      }

      if (files.length > slots) {
        setUploadError(`Maksimal ${maxImages} gambar dalam satu petisi.`);
      }
    },
    [editor, uploadEndpoint, uploadMedia, maxImages, countImages],
  );

  // Jembatan untuk handler paste/drop di `editorProps` (lihat insertImagesRef).
  useEffect(() => {
    insertImagesRef.current = (files: File[]) => {
      void insertImageFiles(files);
    };
  }, [insertImageFiles]);

  return (
    <div>
      {!hideLabel ? (
        <label className="mb-1 block text-sm font-medium text-neutral-700">
          {label}
        </label>
      ) : null}
      <input type="hidden" name={name} value={html} />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        // Boleh pilih beberapa gambar sekaligus (syarat: "bahkan bisa multiple").
        multiple={Boolean(uploadEndpoint)}
        className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          await insertImageFiles(files);
        }}
      />
      {allowAudio && uploadEndpoint ? (
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file || !editor) return;
            const url = await uploadMedia(file, "audio");
            if (url) editor.chain().focus().setAudio(url).run();
          }}
        />
      ) : null}
      <div className="overflow-hidden rounded-lg border border-neutral-300 focus-within:border-maroon">
        <Toolbar
          editor={editor}
          onPickImage={() => fileInputRef.current?.click()}
          onPickAudio={
            allowAudio && uploadEndpoint
              ? () => audioInputRef.current?.click()
              : undefined
          }
        />
        <EditorContent
          editor={editor}
          className="prose-sm max-w-none px-3 py-2 text-sm [&_.ProseMirror]:min-h-[120px] [&_.ProseMirror]:outline-none [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_a]:text-maroon [&_a]:underline [&_img]:my-2 [&_img]:max-w-full [&_img]:rounded-lg [&_audio]:my-2 [&_audio]:w-full [&_iframe]:my-2 [&_iframe]:aspect-video [&_iframe]:w-full [&_iframe]:rounded-lg [&_blockquote]:border-l-4 [&_blockquote]:border-neutral-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-neutral-600 [&_hr]:my-4 [&_hr]:border-neutral-300 [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-neutral-300 [&_th]:bg-neutral-100 [&_th]:p-2 [&_th]:text-left [&_td]:border [&_td]:border-neutral-300 [&_td]:p-2 [&_.selectedCell]:bg-maroon/10"
        />
      </div>
      {uploading > 0 ? (
        <p
          className="mt-1 flex items-center gap-1.5 text-xs text-maroon"
          role="status"
          aria-live="polite"
        >
          <Loader2 size={13} className="animate-spin" />
          Mengunggah {uploading} berkas…
        </p>
      ) : null}
      {uploadError ? (
        <p className="mt-1 text-xs text-red-600" role="alert">
          {uploadError}
        </p>
      ) : null}
      {help ? <p className="mt-1 text-xs text-neutral-500">{help}</p> : null}
    </div>
  );
}

function ToolbarButton({
  onClick,
  active,
  label,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className="flex h-8 w-8 items-center justify-center rounded-md p-2 text-neutral-600 hover:bg-neutral-100 aria-pressed:bg-maroon/10 aria-pressed:text-maroon-dark"
    >
      {children}
    </button>
  );
}

function Toolbar({
  editor,
  onPickImage,
  onPickAudio,
}: {
  editor: Editor | null;
  onPickImage: () => void;
  /** undefined = fitur audio tidak aktif untuk field ini. */
  onPickAudio?: () => void;
}) {
  if (!editor) return null;

  function setLink() {
    if (!editor) return;
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("URL tautan", previous ?? "");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }

  function addYoutube() {
    if (!editor) return;
    const url = window.prompt("URL video YouTube");
    if (!url) return;
    editor.commands.setYoutubeVideo({ src: url });
  }

  const inTable = editor.isActive("table");

  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-neutral-200 bg-neutral-50 px-2 py-1">
      <ToolbarButton
        label="Bold"
        active={editor.isActive("bold")}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold size={15} />
      </ToolbarButton>
      <ToolbarButton
        label="Italic"
        active={editor.isActive("italic")}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic size={15} />
      </ToolbarButton>
      <ToolbarButton
        label="Heading 2"
        active={editor.isActive("heading", { level: 2 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
      >
        <Heading2 size={15} />
      </ToolbarButton>
      <ToolbarButton
        label="Heading 3"
        active={editor.isActive("heading", { level: 3 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
      >
        <Heading3 size={15} />
      </ToolbarButton>
      <ToolbarButton
        label="Bullet List"
        active={editor.isActive("bulletList")}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <List size={15} />
      </ToolbarButton>
      <ToolbarButton
        label="Numbered List"
        active={editor.isActive("orderedList")}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered size={15} />
      </ToolbarButton>
      <ToolbarButton
        label="Link"
        active={editor.isActive("link")}
        onClick={setLink}
      >
        <LinkIcon size={15} />
      </ToolbarButton>
      <ToolbarButton label="Gambar" onClick={onPickImage}>
        <ImageIcon size={15} />
      </ToolbarButton>
      <ToolbarButton label="Video YouTube" onClick={addYoutube}>
        <YoutubeIcon size={15} />
      </ToolbarButton>
      {onPickAudio ? (
        <ToolbarButton label="Audio" onClick={onPickAudio}>
          <Music size={15} />
        </ToolbarButton>
      ) : null}

      <span className="mx-1 h-5 w-px bg-neutral-300" aria-hidden />

      <ToolbarButton
        label="Kutipan"
        active={editor.isActive("blockquote")}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      >
        <Quote size={15} />
      </ToolbarButton>
      <ToolbarButton
        label="Garis pemisah"
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
      >
        <Minus size={15} />
      </ToolbarButton>

      <span className="mx-1 h-5 w-px bg-neutral-300" aria-hidden />

      <ToolbarButton
        label="Rata kiri"
        active={editor.isActive({ textAlign: "left" })}
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
      >
        <AlignLeft size={15} />
      </ToolbarButton>
      <ToolbarButton
        label="Rata tengah"
        active={editor.isActive({ textAlign: "center" })}
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
      >
        <AlignCenter size={15} />
      </ToolbarButton>
      <ToolbarButton
        label="Rata kanan"
        active={editor.isActive({ textAlign: "right" })}
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
      >
        <AlignRight size={15} />
      </ToolbarButton>

      <span className="mx-1 h-5 w-px bg-neutral-300" aria-hidden />

      <ToolbarButton
        label="Sisip tabel"
        onClick={() =>
          editor
            .chain()
            .focus()
            .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
            .run()
        }
      >
        <TableIcon size={15} />
      </ToolbarButton>

      {inTable ? (
        <>
          <ToolbarButton
            label="Tambah kolom"
            onClick={() => editor.chain().focus().addColumnAfter().run()}
          >
            <span className="flex items-center text-[11px]">
              <Columns3 size={15} />+
            </span>
          </ToolbarButton>
          <ToolbarButton
            label="Hapus kolom"
            onClick={() => editor.chain().focus().deleteColumn().run()}
          >
            <span className="flex items-center text-[11px]">
              <Columns3 size={15} />−
            </span>
          </ToolbarButton>
          <ToolbarButton
            label="Tambah baris"
            onClick={() => editor.chain().focus().addRowAfter().run()}
          >
            <span className="flex items-center text-[11px]">
              <Rows3 size={15} />+
            </span>
          </ToolbarButton>
          <ToolbarButton
            label="Hapus baris"
            onClick={() => editor.chain().focus().deleteRow().run()}
          >
            <span className="flex items-center text-[11px]">
              <Rows3 size={15} />−
            </span>
          </ToolbarButton>
          <ToolbarButton
            label="Hapus tabel"
            onClick={() => editor.chain().focus().deleteTable().run()}
          >
            <Trash2 size={15} />
          </ToolbarButton>
        </>
      ) : null}
    </div>
  );
}
