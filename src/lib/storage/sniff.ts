/**
 * Deteksi jenis berkas dari ISI (magic bytes), bukan dari `file.type` yang
 * dikirim klien. Header `Content-Type` multipart bisa dipalsukan sesuka
 * hati: tanpa pemeriksaan ini, HTML/SVG berisi skrip bisa diunggah dengan
 * label `image/png` lalu disajikan dari bucket baca-publik.
 *
 * Hanya format raster/audio/PDF yang dikenal; SVG sengaja tidak didukung.
 */

export type Sniffed = { mime: string; ext: string };

const startsWith = (b: Buffer, bytes: number[], offset = 0) =>
  b.length >= offset + bytes.length && bytes.every((v, i) => b[offset + i] === v);

const ascii = (b: Buffer, start: number, end: number) =>
  b.subarray(start, end).toString("latin1");

export function sniffImage(b: Buffer): Sniffed | null {
  if (startsWith(b, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg" };
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: "image/png", ext: "png" };
  }
  if (ascii(b, 0, 6) === "GIF87a" || ascii(b, 0, 6) === "GIF89a") {
    return { mime: "image/gif", ext: "gif" };
  }
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") {
    return { mime: "image/webp", ext: "webp" };
  }
  if (ascii(b, 4, 8) === "ftyp" && /^(avif|avis)$/.test(ascii(b, 8, 12))) {
    return { mime: "image/avif", ext: "avif" };
  }
  return null;
}

export function sniffAudio(b: Buffer): Sniffed | null {
  if (ascii(b, 0, 3) === "ID3" || (b.length > 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) {
    return { mime: "audio/mpeg", ext: "mp3" };
  }
  if (ascii(b, 0, 4) === "OggS") return { mime: "audio/ogg", ext: "ogg" };
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WAVE") {
    return { mime: "audio/wav", ext: "wav" };
  }
  if (ascii(b, 4, 8) === "ftyp" && /^(M4A |mp42|isom|mp41|M4B )$/.test(ascii(b, 8, 12))) {
    return { mime: "audio/mp4", ext: "m4a" };
  }
  if (startsWith(b, [0x1a, 0x45, 0xdf, 0xa3])) return { mime: "audio/webm", ext: "weba" };
  return null;
}

export function sniffPdf(b: Buffer): boolean {
  // "%PDF-" boleh didahului sedikit sampah (spesifikasi PDF: 1024 byte awal).
  return b.subarray(0, 1024).includes("%PDF-");
}
