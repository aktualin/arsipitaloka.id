/**
 * Unit test fungsi-fungsi MURNI fitur petisi (tanpa DB, tanpa jaringan).
 *
 * Melengkapi `test:petition` (HTTP/API) dan `test:petition:browser` (e2e):
 * di sini yang diuji hanya logika kecil yang jadi fondasi — slug, validasi
 * komentar (grafem/emoji), integritas tanda tangan (hash), normalisasi
 * topik, dan format angka.
 *
 *   npm run test:petition:unit
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { petitionSlug, uniquePetitionSlug } from "@/lib/petition-slug";
import {
  commentLength,
  normalizeComment,
  validateComment,
  COMMENT_MAX,
} from "@/lib/petition-comment";
import {
  hashSignature,
  verifySignature,
  validateSignatureImage,
  type SignaturePayload,
} from "@/lib/petition-signature";
import {
  normalizePetitionTopic,
  petitionTopicLabel,
  DEFAULT_PETITION_TOPIC,
} from "@/lib/petition-topics";
import { formatSignatureCount } from "@/lib/number-format";
import {
  plainTextFromHtml,
  validatePetitionBody,
  excerptFromBody,
} from "@/lib/petition-body";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==";

// --- slug ---
test("petitionSlug: diakhiri 6 angka acak", () => {
  const slug = petitionSlug("Dandi Ramdani adalah seorang raja");
  assert.match(slug, /^dandi-ramdani-adalah-seorang-raja-\d{6}$/);
});

test("petitionSlug: judul kosong tetap menghasilkan slug sah", () => {
  assert.match(petitionSlug("!!!"), /^petisi-\d{6}$/);
});

test("uniquePetitionSlug: menghindari slug yang sudah dipakai", async () => {
  const taken = new Set<string>();
  const first = await uniquePetitionSlug("Judul uji", async (c) => taken.has(c));
  taken.add(first);
  const second = await uniquePetitionSlug("Judul uji", async (c) => taken.has(c));
  assert.notEqual(first, second);
});

// --- komentar / emoji ---
test("commentLength: emoji keluarga dihitung 1 grafem", () => {
  assert.equal(commentLength("👩‍👩‍👧‍👦"), 1);
});

test("commentLength: teks biasa dihitung per karakter", () => {
  assert.equal(commentLength("Setuju"), 6);
});

test("validateComment: tepat di batas lolos, lebih dari batas ditolak", () => {
  const pas = "a".repeat(COMMENT_MAX);
  assert.equal(validateComment(pas).ok, true);
  assert.equal(validateComment("a".repeat(COMMENT_MAX + 1)).ok, false);
});

test("validateComment: kosong tetap sah (TTD tanpa alasan boleh)", () => {
  const r = validateComment("   ");
  assert.equal(r.ok, true);
  assert.equal(r.ok && r.value, "");
});

test("normalizeComment: buang karakter kontrol & spasi berlebih", () => {
  assert.equal(normalizeComment("Halo\u0000\u0007   dunia"), "Halo dunia");
});

// --- integritas tanda tangan ---
const payload: SignaturePayload = {
  petitionId: "p1",
  userId: "u1",
  signerEmail: "a@b.c",
  comment: "Setuju 👍",
  signatureImage: "https://x/sig.png",
  createdAtIso: "2026-01-01T00:00:00.000Z",
};

test("hashSignature: deterministik & 64 hex", () => {
  const h1 = hashSignature(payload);
  const h2 = hashSignature(payload);
  assert.equal(h1, h2);
  assert.match(h1, /^[0-9a-f]{64}$/);
});

test("verifySignature: cocok untuk payload sama, gagal kalau diubah", () => {
  const h = hashSignature(payload);
  assert.equal(verifySignature(payload, h), true);
  assert.equal(verifySignature({ ...payload, comment: "palsu" }, h), false);
  assert.equal(verifySignature({ ...payload, userId: "u2" }, h), false);
});

test("verifySignature: hash kosong/rusak ditolak tanpa melempar", () => {
  assert.equal(verifySignature(payload, ""), false);
  assert.equal(verifySignature(payload, "xx"), false);
});

test("validateSignatureImage: hanya PNG data URL", () => {
  assert.equal(validateSignatureImage(PNG).ok, true);
  assert.equal(validateSignatureImage("https://x/a.png").ok, false);
  assert.equal(validateSignatureImage("data:image/svg+xml;base64,PHN2Zz4=").ok, false);
  assert.equal(validateSignatureImage("").ok, false);
});

// --- topik ---
test("normalizePetitionTopic: slug tak dikenal → lainnya", () => {
  assert.equal(normalizePetitionTopic("tidak-ada"), DEFAULT_PETITION_TOPIC);
  assert.equal(normalizePetitionTopic("pendidikan"), "pendidikan");
});

test("petitionTopicLabel: label manusiawi", () => {
  assert.equal(petitionTopicLabel("pendidikan"), "Pendidikan");
});

// --- isi petisi (HTML → teks) ---
test("plainTextFromHtml: tag dibuang, <br> jadi spasi", () => {
  assert.equal(plainTextFromHtml("<p>Halo<br>dunia</p>"), "Halo dunia");
});

test("plainTextFromHtml: entitas dasar dikembalikan", () => {
  assert.equal(plainTextFromHtml("<p>Air &amp; udara</p>"), "Air & udara");
});

test("validatePetitionBody: paragraf kosong tidak dihitung sebagai isi", () => {
  const r = validatePetitionBody("<p><br></p>".repeat(20), 5);
  assert.equal(r.ok, false);
});

test("validatePetitionBody: <script> dibuang sebelum disimpan", () => {
  const r = validatePetitionBody(
    `<script>alert(1)</script><p>${"a".repeat(10)}</p>`,
    10,
  );
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.ok(!r.html.includes("<script"));
    assert.ok(!r.html.includes("alert(1)"));
    assert.equal(r.text, "a".repeat(10));
  }
});

test("excerptFromBody: memotong di batas kata + elipsis", () => {
  const out = excerptFromBody("kata ".repeat(100).trim(), 40);
  assert.ok(out.endsWith("…"));
  assert.ok(out.length <= 41);
  assert.ok(!out.slice(0, -1).endsWith(" "));
});

test("excerptFromBody: teks pendek tidak diubah", () => {
  assert.equal(excerptFromBody("Halo dunia", 50), "Halo dunia");
});

// --- format angka (syarat 11) ---
test("formatSignatureCount: penuh di bawah 1 juta, ringkas di atasnya", () => {
  assert.equal(formatSignatureCount(100), "100");
  assert.equal(formatSignatureCount(1000), "1.000");
  assert.equal(formatSignatureCount(10000), "10.000");
  assert.equal(formatSignatureCount(1_200_000), "1,2 jt");
});
