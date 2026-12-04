import { mergeAttributes, Node } from "@tiptap/react";

/**
 * Node `<audio>` untuk Tiptap.
 *
 * Tidak ada paket resmi `@tiptap/extension-audio`, dan menambah dependensi
 * untuk satu node sederhana tidak sebanding — jadi node-nya ditulis sendiri.
 *
 * `atom: true` membuat pemutar audio diperlakukan sebagai satu blok utuh di
 * editor (bisa dipilih & dihapus sekaligus), bukan wadah yang bisa diisi
 * teks. `src`-nya dibatasi ke berkas hasil unggahan sendiri — penegakannya
 * ada di `sanitizeRichText()` sebelum dirender ke publik.
 */

// `@tiptap/react` me-re-export seluruh `@tiptap/core`, jadi tidak perlu
// menambahkan `@tiptap/core` sebagai dependensi langsung.

declare module "@tiptap/core" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Commands<ReturnType> {
    audio: {
      /** Sisipkan pemutar audio dari URL berkas. */
      setAudio: (src: string) => ReturnType;
    };
  }
}

export const Audio = Node.create({
  name: "audio",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: "audio[src]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "audio",
      mergeAttributes(HTMLAttributes, {
        controls: "controls",
        preload: "metadata",
        class: "w-full",
      }),
    ];
  },

  addCommands() {
    return {
      setAudio:
        (src: string) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { src } }),
    };
  },
});

export default Audio;
