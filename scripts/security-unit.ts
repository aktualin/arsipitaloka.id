import "dotenv/config";
import { sanitizeRichText, filterStyle } from "@/lib/sanitize-html";
import { sanitizeCallbackUrl } from "@/lib/callback-url";
import { storagePublicHost } from "@/lib/storage/public-url";
import { sniffAudio, sniffImage, sniffPdf } from "@/lib/storage/sniff";
import { pickTikTokUrl } from "@/lib/tiktok-oembed";
import { resolveBookFile } from "@/lib/library";

/**
 * Uji murni (tanpa server) untuk pertahanan XSS & open-redirect.
 * Jalankan: npm run test:security:unit
 */
let fail = 0;
function check(name: string, ok: boolean, detail = "") {
  if (!ok) fail++;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}
const host = storagePublicHost() ?? "x.supabase.co";
const S = (h: string) => sanitizeRichText(h);

// --- XSS klasik
check("<script> dibuang", !/script/i.test(S('<p>a</p><script>alert(1)</script>')));
check("onerror dibuang", !/onerror/i.test(S('<img src="/uploads/a.png" onerror="alert(1)">')));
check("onclick dibuang", !/onclick/i.test(S('<p onclick="alert(1)">x</p>')));
check("javascript: href dibuang", !/javascript:/i.test(S('<a href="javascript:alert(1)">x</a>')));
check("javascript: tersamar dibuang", !/javascript:/i.test(S('<a href="jav&#x09;ascript:alert(1)">x</a>')));
check("data:text/html href dibuang", !/data:text/i.test(S('<a href="data:text/html,<script>alert(1)</script>">x</a>')));
check("svg onload dibuang", !/svg|onload/i.test(S('<svg onload="alert(1)"></svg>')));
check("<style> dibuang", !/<style/i.test(S('<style>body{display:none}</style><p>x</p>')));
check("<form>/<input> dibuang", !/<form|<input/i.test(S('<form action="//evil"><input name=p></form>')));
check("<object>/<embed> dibuang", !/<object|<embed/i.test(S('<object data="x"></object><embed src="x">')));
check("<base> dibuang", !/<base/i.test(S('<base href="//evil/">')));
check("<meta refresh> dibuang", !/<meta/i.test(S('<meta http-equiv="refresh" content="0;url=//evil">')));

// --- iframe
check("iframe non-YouTube dibuang", !/iframe/i.test(S('<iframe src="https://evil.com/embed/abcdefgh"></iframe>')));
check("iframe YouTube http dibuang", !/iframe/i.test(S('<iframe src="http://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>')));
check("iframe youtube.com.evil.com dibuang", !/iframe/i.test(S('<iframe src="https://www.youtube.com.evil.com/embed/dQw4w9WgXcQ"></iframe>')));
check("iframe YouTube /redirect dibuang", !/iframe/i.test(S('<iframe src="https://www.youtube.com/redirect?q=//evil"></iframe>')));
const yt = S('<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>');
check("iframe YouTube sah lolos + sandbox", /iframe/.test(yt) && /sandbox=/.test(yt) && /referrerpolicy=/.test(yt), yt.slice(0, 90));

// --- gambar (pelacakan)
check("img host asing dibuang", !/<img/i.test(S('<img src="https://tracker.evil/pixel.gif">')));
check("img svg data dibuang", !/<img/i.test(S('<img src="data:image/svg+xml;base64,PHN2Zz4=">')));
check("img storage sendiri lolos", /<img/i.test(S(`<img src="https://${host}/storage/v1/object/public/b/a.jpg" alt="a">`)));
check("img data png lolos", /<img/i.test(S('<img src="data:image/png;base64,iVBORw0KGgo=" alt="a">')));

// --- link
const a = S('<a href="https://example.com" target="_blank">x</a>');
check("target=_blank → rel noopener", /rel="[^"]*noopener[^"]*"/.test(a) && /noreferrer/.test(a), a);
check("link tanpa target tetap aman", /noopener/.test(S('<a href="https://example.com">x</a>')));

// --- style
check("style: background:url dibuang", !/url\(/i.test(S('<p style="background:url(//evil/x.png)">x</p>')));
check("style: position:fixed dibuang", !/position/i.test(S('<p style="position:fixed;top:0;left:0;width:100%;height:100%">x</p>')));
check("style: text-align dipertahankan", /text-align: center/.test(S('<p style="text-align:center">x</p>')));
check("style: lebar kolom dipertahankan", /width: 120px/.test(S('<table><colgroup><col style="width:120px"></colgroup><tbody><tr><td>x</td></tr></tbody></table>')));
check("filterStyle campuran", filterStyle("text-align:right; color:red; width: 50%; background:url(x)") === "text-align: right; width: 50%");
check("style: expression() dibuang", filterStyle("width: expression(alert(1))") === "");

// --- audio
check("audio host asing dibuang", !/audio/i.test(S('<audio src="https://evil.com/a.mp3" controls></audio>')));

// --- callbackUrl (open redirect)
for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "https://evil.com", "javascript:alert(1)", "\\\\evil.com"]) {
  check(`callbackUrl menolak ${JSON.stringify(bad)}`, sanitizeCallbackUrl(bad) === "/");
}
check("callbackUrl menerima path sah", sanitizeCallbackUrl("/account/orders?x=1") === "/account/orders?x=1");

// --- upload: isi berkas, bukan label MIME
check("HTML berlabel png ditolak", sniffImage(Buffer.from("<html><script>alert(1)</script></html>")) === null);
check("SVG ditolak sebagai gambar", sniffImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>')) === null);
check("PNG asli dikenali", sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]))?.ext === "png");
check("JPEG asli dikenali", sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))?.ext === "jpg");
check("WEBP asli dikenali", sniffImage(Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")]))?.ext === "webp");
check("skrip berlabel audio ditolak", sniffAudio(Buffer.from("#!/bin/sh\nrm -rf /")) === null);
check("MP3 (ID3) dikenali", sniffAudio(Buffer.from("ID3\x03\x00\x00"))?.ext === "mp3");
check("bukan PDF ditolak", !sniffPdf(Buffer.from("MZ\x90\x00 executable")));
check("PDF asli dikenali", sniffPdf(Buffer.from("%PDF-1.7\n...")));

// --- SSRF TikTok
check("tiktok.com sah diterima", pickTikTokUrl("https://www.tiktok.com/@i/video/7123456789012345678") !== null);
check("vm.tiktok.com diterima", pickTikTokUrl("https://vm.tiktok.com/ZSabc/") !== null);
check("evil.com/?tiktok.com ditolak", pickTikTokUrl("https://evil.com/?tiktok.com") === null);
check("tiktok.com.evil.com ditolak", pickTikTokUrl("https://tiktok.com.evil.com/x") === null);
check("http (bukan https) ditolak", pickTikTokUrl("http://www.tiktok.com/x") === null);
check("kredensial di URL ditolak", pickTikTokUrl("https://www.tiktok.com@evil.com/x") === null);
check("metadata cloud ditolak", pickTikTokUrl("https://169.254.169.254/tiktok.com") === null);

// --- path e-book
check("fileUrl ../ ditolak", resolveBookFile("/files/../../.env") === null);
check("fileUrl traversal berlapis ditolak", resolveBookFile("/files/a/../../../etc/passwd") === null);
check("fileUrl null byte ditolak", resolveBookFile("/files/a.pdf\0.png") === null);
check("fileUrl publik ../ ditolak", resolveBookFile("../../.env") === null);
check("fileUrl /files/ sah diterima", resolveBookFile("/files/2026/12/a.pdf") !== null);
check("fileUrl http (bukan https) ditolak", resolveBookFile("http://evil.com/a.pdf") === null);
check("fileUrl https diterima", resolveBookFile("https://drive.example.com/a.pdf") !== null);

console.log(fail ? `\n${fail} GAGAL` : "\nSemua lolos");
process.exit(fail ? 1 : 0);
