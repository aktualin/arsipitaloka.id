import { createHash, createHmac, randomUUID } from "node:crypto";
import {
  isTrustedMediaUrl,
  publicUrl,
  storagePublicHost,
} from "@/lib/storage/public-url";

export { isTrustedMediaUrl, publicUrl, storagePublicHost };

/**
 * Unggah berkas ke Supabase Storage lewat endpoint S3-compatible.
 *
 * Kenapa AWS SigV4 ditulis sendiri, bukan pakai pustaka:
 *
 * - `@supabase/supabase-js` butuh service-role key atau anon key + policy RLS.
 *   `.env` proyek ini hanya punya kunci S3 (`SUPABASE_S3_*`), jadi jalur itu
 *   tidak tersedia.
 * - `@aws-sdk/client-s3` adalah dependensi besar untuk satu operasi PutObject.
 * - Gaya proyek ini memang menulis sendiri hal-hal kecil tanpa dependensi
 *   baru (XLSX lewat fflate, parser CSV, metadata PDF, signature Midtrans).
 *
 * Jadi di sini hanya ada `node:crypto` + `fetch`.
 *
 * PENTING: bucket `arsippitaloka` BACA-PUBLIK. Apa pun yang diunggah ke sini
 * bisa dibuka siapa saja yang tahu URL-nya. Jangan pakai modul ini untuk data
 * yang harus privat (mis. goresan tanda tangan petisi — itu disimpan di DB).
 */

const SERVICE = "s3";
const EMPTY_SHA256 =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

export type StorageConfig = {
  endpoint: string;
  bucket: string;
  region: string;
  accessKey: string;
  secretKey: string;
};

export type UploadResult = {
  key: string;
  url: string;
  size: number;
  contentType: string;
};

function readConfig(): StorageConfig | null {
  const endpoint = process.env.SUPABASE_S3_ENDPOINT?.trim();
  const bucket = process.env.SUPABASE_S3_BUCKET?.trim();
  const region = process.env.SUPABASE_S3_REGION?.trim();
  const accessKey = process.env.SUPABASE_S3_ACCESS_KEY?.trim();
  const secretKey = process.env.SUPABASE_S3_SECRET_KEY?.trim();

  if (!endpoint || !bucket || !region || !accessKey || !secretKey) return null;
  return {
    endpoint: endpoint.replace(/\/+$/, ""),
    bucket,
    region,
    accessKey,
    secretKey,
  };
}

/** True kalau semua SUPABASE_S3_* terisi. */
export function isStorageConfigured(): boolean {
  return readConfig() !== null;
}

function sha256Hex(value: string | Buffer): string {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key: Buffer | string, value: string): Buffer {
  return createHmac("sha256", key).update(value, "utf8").digest();
}

/**
 * Signing key SigV4: HMAC berantai
 * `AWS4<secret>` → tanggal → region → service → "aws4_request".
 */
function signingKey(config: StorageConfig, dateStamp: string): Buffer {
  const kDate = hmac(`AWS4${config.secretKey}`, dateStamp);
  const kRegion = hmac(kDate, config.region);
  const kService = hmac(kRegion, SERVICE);
  return hmac(kService, "aws4_request");
}

/** `20261205T044800Z` + `20261205`. */
function amzDates(now: Date): { amzDate: string; dateStamp: string } {
  const amzDate = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return { amzDate, dateStamp: amzDate.slice(0, 8) };
}

/**
 * Tanda tangani satu permintaan ke endpoint S3 dan kembalikan header-nya.
 *
 * Payload dikirim utuh (bukan chunked), jadi `x-amz-content-sha256` adalah
 * hash body yang sebenarnya — tidak perlu mode `STREAMING-*`.
 */
function signedHeaders(args: {
  config: StorageConfig;
  method: "PUT" | "DELETE" | "HEAD" | "GET";
  objectPath: string;
  payloadHash: string;
  contentType?: string;
  query?: Record<string, string>;
}): { url: string; headers: Record<string, string> } {
  const { config, method, objectPath, payloadHash, contentType } = args;

  const base = new URL(config.endpoint);
  const host = base.hostname;
  // Tiap segmen di-encode, pemisah "/" tidak.
  const encodedKey = objectPath.split("/").map(encodeURIComponent).join("/");
  const canonicalUri =
    `${base.pathname.replace(/\/+$/, "")}/${config.bucket}` +
    (encodedKey ? `/${encodedKey}` : "");
  // Query kanonik SigV4: urut nama, nama & nilai di-encode RFC 3986.
  const rfc3986 = (v: string) =>
    encodeURIComponent(v).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  const canonicalQuery = Object.entries(args.query ?? {})
    .map(([k, v]) => [rfc3986(k), rfc3986(v)])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");

  const { amzDate, dateStamp } = amzDates(new Date());

  // Canonical headers WAJIB urut abjad, nama huruf kecil, nilai di-trim.
  const headerPairs: [string, string][] = [
    ["host", host],
    ["x-amz-content-sha256", payloadHash],
    ["x-amz-date", amzDate],
  ];
  if (contentType) headerPairs.push(["content-type", contentType]);
  headerPairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const canonicalHeaders = headerPairs
    .map(([name, value]) => `${name}:${value.trim()}\n`)
    .join("");
  const signedHeaderNames = headerPairs.map(([name]) => name).join(";");

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaderNames,
    payloadHash,
  ].join("\n");

  const scope = `${dateStamp}/${config.region}/${SERVICE}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signature = createHmac("sha256", signingKey(config, dateStamp))
    .update(stringToSign, "utf8")
    .digest("hex");

  const headers: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    Authorization:
      `AWS4-HMAC-SHA256 Credential=${config.accessKey}/${scope}, ` +
      `SignedHeaders=${signedHeaderNames}, Signature=${signature}`,
  };
  if (contentType) headers["content-type"] = contentType;

  const qs = canonicalQuery ? `?${canonicalQuery}` : "";
  return { url: `${base.origin}${canonicalUri}${qs}`, headers };
}

/** PUT satu objek ke bucket. Melempar `Error` kalau Supabase membalas non-2xx. */
export async function putObject(args: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<UploadResult> {
  const config = readConfig();
  if (!config) throw new Error("Supabase Storage belum dikonfigurasi.");

  const { url, headers } = signedHeaders({
    config,
    method: "PUT",
    objectPath: args.key,
    payloadHash: sha256Hex(args.body),
    contentType: args.contentType,
  });

  const res = await fetch(url, {
    method: "PUT",
    headers,
    body: new Uint8Array(args.body),
  });

  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 500);
    throw new Error(`Supabase Storage menolak unggahan (${res.status}): ${detail}`);
  }

  return {
    key: args.key,
    url: publicUrl(args.key),
    size: args.body.length,
    contentType: args.contentType,
  };
}

/** Hapus satu objek. Dipakai skrip uji untuk membersihkan data. */
export async function deleteObject(key: string): Promise<boolean> {
  const config = readConfig();
  if (!config) return false;

  const { url, headers } = signedHeaders({
    config,
    method: "DELETE",
    objectPath: key,
    payloadHash: EMPTY_SHA256,
  });

  const res = await fetch(url, { method: "DELETE", headers });
  return res.ok || res.status === 404;
}

export type StoredObject = { key: string; size: number; lastModified: Date };

/**
 * Daftar objek di bawah `prefix` (ListObjectsV2, mengikuti continuation
 * token sampai habis). Dipakai halaman /admin/media.
 */
export async function listObjects(prefix: string): Promise<StoredObject[]> {
  const config = readConfig();
  if (!config) return [];
  const out: StoredObject[] = [];
  let token: string | undefined;
  do {
    const query: Record<string, string> = { "list-type": "2", prefix };
    if (token) query["continuation-token"] = token;
    const { url, headers } = signedHeaders({
      config,
      method: "GET",
      objectPath: "",
      payloadHash: EMPTY_SHA256,
      query,
    });
    const res = await fetch(url, { headers });
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      throw new Error(`Gagal membaca daftar objek (${res.status}): ${detail}`);
    }
    const xml = await res.text();
    const tag = (src: string, name: string) =>
      src.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1];
    for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const key = tag(m[1], "Key");
      if (!key) continue;
      out.push({
        key: decodeXml(key),
        size: Number(tag(m[1], "Size") ?? 0),
        lastModified: new Date(tag(m[1], "LastModified") ?? 0),
      });
    }
    token = tag(xml, "IsTruncated") === "true" ? tag(xml, "NextContinuationToken") : undefined;
    if (token) token = decodeXml(token);
  } while (token);
  return out;
}

function decodeXml(v: string): string {
  return v
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Key objek: `<prefix>/<userId>/<yyyy>/<mm>/<uuid>.<ext>`. */
export function buildObjectKey(args: {
  prefix: string;
  userId: string;
  ext: string;
}): string {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const ext = args.ext.replace(/^\.+/, "");
  return `${args.prefix}/${args.userId}/${year}/${month}/${randomUUID()}.${ext}`;
}

/** Folder penyimpanan goresan tanda tangan petisi (bisa diubah lewat env). */
export const SIGNATURE_PREFIX =
  process.env.SUPABASE_S3_SIGNATURE_PREFIX?.trim() || "signature";

/**
 * Unggah goresan tanda tangan (PNG data URL dari kanvas) ke Supabase.
 *
 * Disimpan di folder `signature/<petitionId>/<uuid>.png`. Mengembalikan URL
 * publiknya.
 *
 * CATATAN: bucket ini baca-publik, jadi URL tanda tangan bisa diakses siapa
 * saja yang menebaknya. Halaman publik tetap TIDAK menampilkan tanda tangan —
 * hanya admin — tapi URL-nya sendiri tidak rahasia.
 */
export async function putSignaturePng(
  petitionId: string,
  dataUrl: string,
): Promise<UploadResult> {
  const base64 = dataUrl.replace(/^data:image\/png;base64,/, "");
  const body = Buffer.from(base64, "base64");
  const key = `${SIGNATURE_PREFIX}/${petitionId}/${randomUUID()}.png`;
  return putObject({ key, body, contentType: "image/png" });
}
