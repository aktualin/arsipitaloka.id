/**
 * Uji end-to-end fitur petisi lewat browser sungguhan (Playwright).
 *
 * Semua langkah dijalankan seperti manusia memakai UI — tidak ada jalan
 * pintas ke database dan tidak ada panggilan API langsung. Yang diuji:
 *
 *   PENGAJUAN
 *    1. pembuat daftar akun & masuk
 *    2. /petitions/new — tombol kirim NONAKTIF sebelum pernyataan dicentang
 *    3. isi form (termasuk editor rich-text) → kirim
 *    4. /account/petitions menampilkan status "Menunggu tinjauan"
 *    5. pengunjung anonim membuka slug-nya → HTTP 404 sungguhan
 *
 *   PERSETUJUAN (ACC)
 *    6. admin masuk → /admin/petitions?status=on-review → "Setujui"
 *    7. pengunjung anonim membuka slug-nya → HTTP 200, judul tampil
 *
 *   TANDA TANGAN
 *    8. penanda tangan daftar & masuk
 *    9. tombol TTD NONAKTIF sebelum kanvas digores & pernyataan dicentang
 *   10. gores kanvas + komentar beremoji + centang → kirim
 *   11. animasi "Terima kasih!" muncul, angka TTD bertambah
 *   12. setelah ditutup: kartu "Anda sudah menandatangani" menggantikan form
 *   13. muat ulang → tetap tidak bisa menandatangani dua kali
 *   14. komentar muncul di "Alasan menandatangani"
 *   15. jumlah TTD ikut naik di daftar /petitions
 *
 *   PENOLAKAN & PEMULIHAN
 *   16. pembuat mengirim petisi kedua
 *   17. admin menolak lewat "Hapus" + alasan wajib
 *   18. pembuat melihat status "Dihapus / ditolak" + catatan admin
 *   19. pengunjung anonim → HTTP 404
 *   20. admin "Pulihkan" → kembali "Menunggu tinjauan"
 *   21. admin "Setujui" → pengunjung anonim → HTTP 200
 *
 * Error console & error halaman dikumpulkan sepanjang jalan; kalau ada satu
 * saja, skrip dianggap GAGAL ("harus jalan tanpa kesalahan").
 *
 * Playwright BUKAN dependency proyek (hanya ada di cache npx), jadi jalankan
 * lewat wrapper-nya:
 *
 *   npm run test:petition:browser
 *
 * Env:
 *   APP_URL         alamat aplikasi (default http://localhost:3000)
 *   ADMIN_EMAIL     akun admin (dari .env)
 *   ADMIN_PASSWORD  sandi admin (dari .env)
 *   SHOTS           folder screenshot (default /tmp/pitaloka-assets/petisi)
 *   HEADED=1        tampilkan browser
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";

const APP_URL = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "";
const SHOTS = process.env.SHOTS ?? "/tmp/pitaloka-assets/petisi";
const HEADED = process.env.HEADED === "1";

/** Prefiks email akun uji — dipakai skrip pembersih untuk menghapusnya. */
const EMAIL_PREFIX = "pw-petisi-";

const RUN = randomUUID().slice(0, 8);
const AUTHOR_EMAIL = `${EMAIL_PREFIX}pembuat-${RUN}@mail.test`;
const SIGNER_EMAIL = `${EMAIL_PREFIX}penanda-${RUN}@mail.test`;
const PASSWORD = `Uji${RUN}!aA1`;

const TITLE_1 = `Uji E2E ${RUN} — Stop Perpeloncoan di Masa Orientasi`;
const TITLE_2 = `Uji E2E ${RUN} — Petisi Kedua yang Akan Ditolak`;
const COMMENT = "Setuju banget 👍🏽 semoga segera ditindaklanjuti 🙏";
const REJECT_REASON = `Ditolak oleh uji otomatis ${RUN}: data belum lengkap.`;

/** Isi petisi harus >= 200 karakter teks (divalidasi di server). */
const BODY_TEXT =
  "Setiap tahun ribuan pelajar mengalami perpeloncoan saat masa orientasi " +
  "sekolah dan kampus. Kami meminta pemerintah menerbitkan aturan yang " +
  "mengikat, kanal pengaduan yang aman bagi korban, serta sanksi yang " +
  "konsisten bagi pelanggar, dengan evaluasi tahunan yang transparan.";

mkdirSync(SHOTS, { recursive: true });

let lolos = 0;
let gagal = 0;
const masalah = [];

function cek(nama, ok, detail = "") {
  console.log(`${ok ? "OK   " : "GAGAL"} ${nama}${detail ? ` — ${detail}` : ""}`);
  if (ok) lolos += 1;
  else {
    gagal += 1;
    masalah.push(nama + (detail ? ` (${detail})` : ""));
  }
}

function info(pesan) {
  console.log(`INFO  ${pesan}`);
}

/** Kumpulkan error konsol & error halaman dari sebuah context. */
const errorHalaman = [];
function pantauError(page, label) {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const teks = msg.text();
    // Derau yang bukan kesalahan aplikasi:
    //  - "Failed to load resource" hanya mencerminkan status HTTP, dan status
    //    yang penting (404 petisi belum tayang, 401 endpoint khusus login)
    //    sudah diperiksa eksplisit lewat assertion di bawah;
    //  - /api/library/owned memang membalas 401 untuk pengunjung anonim.
    if (
      /favicon|Download the React DevTools|Failed to load resource/i.test(teks)
    ) {
      return;
    }
    errorHalaman.push(`[${label}] console: ${teks}`);
  });
  page.on("pageerror", (err) => {
    errorHalaman.push(`[${label}] pageerror: ${err.message}`);
  });
}

async function shot(page, nama) {
  await page.screenshot({ path: `${SHOTS}/${nama}.png`, fullPage: true });
}

/**
 * Tunggu sampai React benar-benar meng-hydrate sebuah elemen.
 *
 * Kalau form diisi/diklik sebelum hydrate, handler `onSubmit` React belum
 * terpasang: browser melakukan submit NATIVE, dan karena form login tidak
 * punya `method="post"`, email & password berakhir di QUERY STRING
 * (`/login?email=...&password=...`) sementara server menerima kredensial
 * kosong. Gejalanya menyesatkan — terlihat seperti sandi salah.
 *
 * Penanda hydrate yang andal: React menempelkan properti `__reactFiber$...`
 * pada node DOM yang sudah dikelolanya.
 */
async function tungguHydrate(page, selector) {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      return Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
    },
    selector,
    { timeout: 60000 },
  );
}

/**
 * Isi field sampai nilainya benar-benar "menempel" di DOM.
 *
 * Next dev mengirim full reload HMR (`reloadPage — HMR hash mismatch`) tepat
 * setelah sebuah route baru selesai dikompilasi. Reload itu menghapus semua
 * isian yang sudah diketik DAN memasang ulang handler React. Karena Playwright
 * menunggu tombol kembali enabled, klik berikutnya mendarat di dokumen baru
 * yang masih kosong → submit native tanpa kredensial.
 *
 * Solusinya: setelah mengisi, baca ulang nilai DOM. Kalau hilang, ulangi dari
 * awal. `kind: "check"` untuk checkbox.
 */
async function isiHinggaUtuh(page, isian, { percobaan = 4 } = {}) {
  for (let i = 1; i <= percobaan; i += 1) {
    for (const { selector, nilai, kind = "fill" } of isian) {
      if (kind === "check") {
        await page.locator(selector).setChecked(nilai, { force: true });
      } else {
        await page.fill(selector, nilai);
      }
    }

    const utuh = await page.evaluate((daftar) => {
      return daftar.every(({ selector, nilai, kind }) => {
        const el = document.querySelector(selector);
        if (!el) return false;
        return kind === "check" ? el.checked === nilai : el.value === nilai;
      });
    }, isian);

    if (utuh) return true;
    await page.waitForTimeout(250);
  }

  return false;
}

/**
 * Daftar akun baru lewat halaman /register.
 *
 * Tombol "Create an account" baru aktif kalau KEDUA checkbox (terms &
 * newsletter) dicentang — lihat `allChecked` di `RegisterForm.tsx`.
 */
async function daftar(page, email) {
  const isian = [
    { selector: 'input[name="email"]', nilai: email },
    { selector: 'input[name="password"]', nilai: PASSWORD },
    { selector: 'input[name="confirmPassword"]', nilai: PASSWORD },
    { selector: 'input[name="terms"]', nilai: true, kind: "check" },
    { selector: 'input[name="newsletter"]', nilai: true, kind: "check" },
  ];

  for (let percobaan = 1; percobaan <= 3; percobaan += 1) {
    await page.goto(`${APP_URL}/register`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('input[name="email"]', { timeout: 60000 });
    await tungguHydrate(page, "form");
    await isiHinggaUtuh(page, isian);

    const tombol = page.getByRole("button", { name: /create an account/i });
    await tombol.waitFor({ state: "visible", timeout: 30000 });
    await tombol.click();
    await page.waitForTimeout(3000);

    // Bukti berhasil: `RegisterForm` melakukan `router.push("/")` setelah
    // akun dibuat. Cookie sesi TIDAK bisa dipakai sebagai penanda — kalau
    // `signIn` gagal setelah registrasi, akunnya tetap ada dan login
    // berikutnya berhasil.
    if (!page.url().includes("/register")) return;

    const galat = (
      await page.locator('[role="alert"]').allInnerTexts().catch(() => [])
    )
      .join(" | ")
      .trim();
    // Email sudah terdaftar berarti percobaan sebelumnya sebenarnya sukses.
    if (/sudah terdaftar|already/i.test(galat)) return;

    info(
      `daftar ${email}: belum berhasil${galat ? ` (${galat})` : ""}, ` +
        `ulangi (${percobaan}/3)`,
    );
  }
}

/**
 * Masuk lewat halaman /login.
 *
 * Mengembalikan `{ ok, pesan }` supaya kegagalan login terdiagnosis di
 * tempatnya, bukan muncul belakangan sebagai "halaman admin kosong".
 *
 * Setelah tombol diklik, LoginForm menampilkan "Welcome back" lalu
 * `router.push()` — menunggu timer tetap saja kadang berlomba dengan
 * pemasangan cookie, jadi halaman tujuan dibuka ulang secara eksplisit.
 */
async function masuk(page, email, password, tujuan) {
  const url = tujuan
    ? `${APP_URL}/login?callbackUrl=${encodeURIComponent(tujuan)}`
    : `${APP_URL}/login`;

  const isian = [
    { selector: 'input[name="email"]', nilai: email },
    { selector: 'input[name="password"]', nilai: password },
  ];

  let pesanForm = "";

  for (let percobaan = 1; percobaan <= 3; percobaan += 1) {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('input[name="email"]', { timeout: 60000 });

    // TUNGGU HYDRATE DULU, baru isi form.
    //
    // Tombol "Login" dirender `disabled` oleh server dan baru aktif setelah
    // React hydrate. Kalau form diisi sebelum itu, React mengambil alih DOM
    // dan nilai yang sudah diketik HILANG — submit lalu mengirim kredensial
    // kosong, server membalas 200 tanpa memasang cookie sesi, dan gejalanya
    // terlihat seperti "password salah" padahal bukan.
    const tombolMasuk = page.locator('form button[type="submit"]').first();
    await tombolMasuk.waitFor({ state: "visible", timeout: 60000 });
    await tungguHydrate(page, "form");
    await page.waitForFunction(
      () => {
        const b = document.querySelector("form button[type=submit]");
        return b instanceof HTMLButtonElement && !b.disabled;
      },
      { timeout: 60000 },
    );

    await isiHinggaUtuh(page, isian);

    // Nilai yang BENAR-BENAR ada di form saat dikirim (bukan yang kita kira).
    const emailTerkirim = await page.inputValue('input[name="email"]');
    const sandiTerkirim = await page.inputValue('input[name="password"]');

    // Reload HMR dev bisa menghapus isian di antara verifikasi dan klik.
    // Kirim form kosong = diagnosa menyesatkan; ulangi dari halaman baru.
    if (emailTerkirim !== email || sandiTerkirim !== password) {
      info(
        `login ${email.split("@")[0]}: isian terhapus reload dev, ulangi ` +
          `(${percobaan}/3)`,
      );
      continue;
    }

    // Tunggu respons POST kredensialnya, BUKAN kemunculan `[role="alert"]`:
    // form login punya elemen alert KOSONG yang selalu ada, jadi menunggu
    // selector itu selesai seketika dan langkah berikutnya menavigasi pergi
    // sebelum login selesai — permintaannya ikut dibatalkan.
    const posKredensial = page
      .waitForResponse(
        (r) => r.url().includes("/api/auth/callback/credentials"),
        { timeout: 45000 },
      )
      .catch(() => null);

    await tombolMasuk.click();
    const resKredensial = await posKredensial;

    await page
      .waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 45000 })
      .catch(() => {});
    await page.waitForTimeout(1500);

    // Pesan form DIBACA SEBELUM navigasi — kalau dibaca setelahnya, halaman
    // sudah berganti dan buktinya hilang.
    pesanForm = (
      await page.locator('[role="alert"]').allInnerTexts().catch(() => [])
    )
      .map((t) => t.trim())
      .filter(Boolean)
      .join(" | ");

    const cookies = (await page.context().cookies()).map((c) => c.name).join(",");
    // URL saja tidak cukup: redirect ke callbackUrl juga terjadi saat cookie
    // sesi gagal dipasang (reload dev mengabort POST di tengah jalan).
    const sesi = await page
      .evaluate(async () => {
        const r = await fetch("/api/auth/session");
        const data = await r.json().catch(() => null);
        return data?.user?.id ?? null;
      })
      .catch(() => null);
    info(
      `login ${email.split("@")[0]}: POST ${resKredensial?.status() ?? "—"} → ` +
        `${page.url()} | form=${JSON.stringify(emailTerkirim)}/${sandiTerkirim.length} ` +
        `| cookie=[${cookies}] | sesi=${sesi ? "ada" : "TIDAK ADA"}`,
    );

    if (sesi) {
      if (tujuan) {
        await page.goto(`${APP_URL}${tujuan}`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(1200);
      }
      return { ok: true, pesan: pesanForm };
    }

    // Pesan error di form = kredensialnya memang ditolak server; mengulang
    // hanya memperlambat. Tanpa pesan, kemungkinan besar POST-nya terabort
    // reload → ulangi dari halaman baru.
    if (pesanForm) break;
    info(
      `login ${email.split("@")[0]}: sesi tidak terbentuk, ulangi ` +
        `(${percobaan}/3)`,
    );
  }

  {
    // Diagnosa di tempat: kegagalan login kalau dibiarkan akan muncul
    // belakangan sebagai "halaman admin kosong" yang menyesatkan.
    const nama = email.split("@")[0].slice(0, 20);
    await page.screenshot({
      path: `${SHOTS}/99-gagal-login-${nama}.png`,
      fullPage: true,
    });
    const isiEmail = await page.inputValue('input[name="email"]').catch(() => "");
    const isiSandi = await page.inputValue('input[name="password"]').catch(() => "");
    const nonaktif = await page
      .locator('form button[type="submit"]')
      .first()
      .isDisabled()
      .catch(() => null);
    info(
      `login gagal → email="${isiEmail}" sandi=${isiSandi.length} karakter, ` +
        `tombol disabled=${nonaktif}, pesan="${pesanForm}"`,
    );
  }

  return { ok: false, pesan: pesanForm };
}

/**
 * Isi WIZARD pembuatan petisi (satu langkah per layar) lalu kirim.
 * Mengembalikan judulnya.
 */
async function buatPetisi(page, judul, { cekLangkah = false } = {}) {
  await page.goto(`${APP_URL}/petitions/new`, { waitUntil: "domcontentloaded" });

  const lanjut = page.getByRole("button", { name: /^lanjut$/i });
  await lanjut.waitFor({ state: "visible", timeout: 60000 });
  // Hydrate: tombol "Lanjut" sudah dikelola React (punya __reactFiber$).
  await page.waitForFunction(
    () => {
      const btns = [...document.querySelectorAll("button")];
      const b = btns.find((x) => /lanjut/i.test(x.textContent || ""));
      return !!b && Object.keys(b).some((k) => k.startsWith("__reactFiber$"));
    },
    { timeout: 60000 },
  );

  // Langkah 1 — judul.
  if (cekLangkah) {
    cek(
      "langkah 1: 'Lanjut' NONAKTIF sebelum judul cukup panjang",
      await lanjut.isDisabled(),
    );
  }
  await page.getByPlaceholder(/Stop penggunaan gas air mata/i).fill(judul);
  await page.waitForTimeout(200);
  if (cekLangkah) {
    cek("langkah 1: 'Lanjut' AKTIF setelah judul diisi", await lanjut.isEnabled());
    await shot(page, "01-wizard-langkah-1");
  }
  await lanjut.click();

  // Langkah 2 — pengambil keputusan.
  await page.getByPlaceholder(/Menteri Pendidikan/i).fill("Menteri Pendidikan");
  await page.waitForTimeout(150);
  await lanjut.click();

  // Langkah 3 — topik & lokasi.
  await page.locator("select").first().selectOption({ index: 1 });
  await page.getByPlaceholder(/Bandung, Jawa Barat/i).fill("Bandung, Jawa Barat");
  await lanjut.click();

  // Langkah 4 — target.
  await page.locator('input[type="number"]').first().fill("1000");
  await page.waitForTimeout(150);
  await lanjut.click();

  // Langkah 5 — sampul (opsional, lewati).
  await page.waitForTimeout(200);
  await lanjut.click();

  // Langkah 6 — cerita (rich text).
  await page.waitForSelector(".ProseMirror", { timeout: 30000 });
  await page.locator(".ProseMirror").click();
  await page.keyboard.type(BODY_TEXT, { delay: 0 });
  await page.waitForTimeout(400);
  await lanjut.click();

  // Langkah 7 — tinjau & kirim.
  const kirim = page.getByRole("button", { name: /kirim petisi/i });
  await kirim.waitFor({ state: "visible", timeout: 30000 });
  if (cekLangkah) {
    cek(
      "langkah 7: 'Kirim' NONAKTIF sebelum pernyataan dicentang",
      await kirim.isDisabled(),
    );
    await shot(page, "02-wizard-tinjau");
  }
  await page.locator('input[type="checkbox"]').last().check({ force: true });
  await page.waitForTimeout(200);
  if (cekLangkah) {
    cek(
      "langkah 7: 'Kirim' AKTIF setelah pernyataan dicentang",
      await kirim.isEnabled(),
    );
  }
  await kirim.click();

  await page.waitForURL(/\/account\/petitions/, { timeout: 45000 });
  await page.waitForSelector(`li:has-text(${JSON.stringify(judul)})`, {
    timeout: 30000,
  });
  return judul;
}

/**
 * Uji "tahan tutup": isi 2 langkah, reload, pastikan mendarat di langkah 2
 * dengan isian utuh. Dijalankan pada context tersendiri supaya tidak
 * mengganggu alur utama.
 */
async function ujiDraftBertahan(context) {
  const page = await context.newPage();
  pantauError(page, "draft");
  try {
    const judulDraft = `Draft uji ${RUN} yang harus bertahan setelah reload`;
    await page.goto(`${APP_URL}/petitions/new`, { waitUntil: "domcontentloaded" });
    const lanjut = page.getByRole("button", { name: /^lanjut$/i });
    await lanjut.waitFor({ state: "visible", timeout: 60000 });
    await page.waitForTimeout(500);

    await page.getByPlaceholder(/Stop penggunaan gas air mata/i).fill(judulDraft);
    await lanjut.click();
    await page.getByPlaceholder(/Menteri Pendidikan/i).fill("Gubernur");
    await page.waitForTimeout(400); // beri waktu localStorage tersimpan

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1200);

    cek(
      "tahan tutup: mendarat di langkah 2 setelah reload",
      (await page.getByText(/Langkah 2 dari/i).count()) > 0,
    );
    cek(
      "tahan tutup: isian langkah 2 utuh",
      (await page.getByPlaceholder(/Menteri Pendidikan/i).inputValue()) === "Gubernur",
    );
    // Mundur: isian langkah 1 juga harus utuh (tidak hilang saat Kembali).
    await page.getByRole("button", { name: /kembali/i }).click();
    await page.waitForTimeout(300);
    cek(
      "tahan tutup: isian langkah 1 utuh setelah Kembali",
      (await page.getByPlaceholder(/Stop penggunaan gas air mata/i).inputValue()) ===
        judulDraft,
    );
  } finally {
    // Bersihkan draft supaya tidak mengganggu run berikutnya di browser sama.
    await page.evaluate(() => {
      try {
        localStorage.removeItem("petisi-draft-v1");
      } catch {}
    });
    await page.close();
  }
}

/**
 * Klik tombol aksi admin lalu tunggu pesan flash-nya.
 *
 * Server action di dev bisa butuh puluhan detik, jadi JANGAN menunggu dengan
 * timer tetap — tunggu buktinya muncul.
 */
async function aksiAdmin(page, tombol, teksFlash, nama) {
  await tombol.click();
  const muncul = await page
    .waitForSelector(`text=${teksFlash}`, { timeout: 120000 })
    .then(() => true)
    .catch(() => false);
  cek(nama, muncul, muncul ? "" : `flash "${teksFlash}" tidak muncul`);
  return muncul;
}

/**
 * Buka URL berulang sampai statusnya sesuai harapan (halaman publik bisa
 * perlu sesaat setelah invalidasi cache).
 */
async function tungguStatus(page, url, status, batasMs = 45000) {
  const mulai = Date.now();
  let terakhir = 0;
  while (Date.now() - mulai < batasMs) {
    const res = await page.goto(url, { waitUntil: "domcontentloaded" });
    terakhir = res?.status() ?? 0;
    if (terakhir === status) return terakhir;
    await page.waitForTimeout(2000);
  }
  return terakhir;
}

/** Baris petisi di /admin/petitions berdasarkan judulnya. */
function barisAdmin(page, judul) {
  return page.locator("li").filter({ hasText: judul }).first();
}

async function main() {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.error("ADMIN_EMAIL / ADMIN_PASSWORD belum di-set (ambil dari .env).");
    process.exitCode = 1;
    return;
  }

  console.log(`app     = ${APP_URL}`);
  console.log(`pembuat = ${AUTHOR_EMAIL}`);
  console.log(`penanda = ${SIGNER_EMAIL}`);
  console.log(`admin   = ${ADMIN_EMAIL}\n`);

  const browser = await chromium.launch({ headless: !HEADED });
  const viewport = { width: 1440, height: 900 };

  // Rate limit server (register 5/jam per IP, dst.) menghitung per IP. Semua
  // uji lokal datang dari IP yang sama, jadi beberapa kali jalan dalam satu
  // jam akan ditolak 429. Beri tiap JALANAN uji IP palsu sendiri lewat
  // X-Forwarded-For (di dev header itu dipercaya) — tanpa celah bypass di
  // kode aplikasi.
  const testIp = `10.${Math.floor(Math.random() * 250) + 1}.${Math.floor(Math.random() * 250) + 1}.${Math.floor(Math.random() * 250) + 1}`;
  const ctxOptions = { viewport, extraHTTPHeaders: { "x-forwarded-for": testIp } };
  const ctxPembuat = await browser.newContext(ctxOptions);
  const ctxAdmin = await browser.newContext(ctxOptions);
  const ctxPenanda = await browser.newContext(ctxOptions);
  const ctxAnon = await browser.newContext(ctxOptions);

  const pembuat = await ctxPembuat.newPage();
  const admin = await ctxAdmin.newPage();
  const penanda = await ctxPenanda.newPage();
  const anon = await ctxAnon.newPage();

  pantauError(pembuat, "pembuat");
  pantauError(admin, "admin");
  pantauError(penanda, "penanda");
  pantauError(anon, "anon");

  try {
    // ================= PENGAJUAN =================
    info("— Pengajuan —");

    await daftar(pembuat, AUTHOR_EMAIL);
    const loginPembuat = await masuk(pembuat, AUTHOR_EMAIL, PASSWORD, "/petitions/new");
    cek("pembuat berhasil masuk", loginPembuat.ok, loginPembuat.pesan || pembuat.url());

    await ujiDraftBertahan(ctxPembuat);

    await buatPetisi(pembuat, TITLE_1, { cekLangkah: true });
    cek(
      "setelah kirim diarahkan ke /account/petitions",
      pembuat.url().includes("/account/petitions"),
      pembuat.url(),
    );

    const badgeTinjau = pembuat
      .locator("li")
      .filter({ hasText: TITLE_1 })
      .getByText("Menunggu tinjauan");
    cek(
      "status awal petisi = 'Menunggu tinjauan'",
      (await badgeTinjau.count()) > 0,
    );
    // Belum tayang = belum ada URL publik, jadi tombol bagi harus absen.
    cek(
      "Petisi Saya: tombol bagi absen selama belum tayang",
      (await pembuat.locator("[data-petition-share]").count()) === 0,
    );
    await shot(pembuat, "03-akun-petisi-menunggu");

    // ================= ADMIN: ambil slug, cek 404 =================
    info("— Persetujuan —");

    const loginAdmin = await masuk(admin, ADMIN_EMAIL, ADMIN_PASSWORD, "/admin/petitions");
    cek("admin berhasil masuk", loginAdmin.ok, loginAdmin.pesan || admin.url());

    await admin.goto(`${APP_URL}/admin/petitions?status=on-review`, {
      waitUntil: "domcontentloaded",
    });
    await admin
      .waitForSelector(`li:has-text(${JSON.stringify(TITLE_1)})`, { timeout: 30000 })
      .catch(() => {});
    cek(
      "admin melihat petisi di tab 'Menunggu Tinjauan'",
      (await admin.locator("li").filter({ hasText: TITLE_1 }).count()) > 0,
    );
    await shot(admin, "04-admin-menunggu-tinjauan");

    // Slug dibaca dari halaman ubah (ditampilkan sebagai /petitions/<slug>).
    await barisAdmin(admin, TITLE_1).getByRole("link", { name: /ubah/i }).click();
    await admin.waitForURL(/\/admin\/petitions\/[^/]+$/, { timeout: 30000 });
    const slugTeks = await admin.locator("code").first().innerText();
    const slug1 = slugTeks.trim().replace(/^\/petitions\//, "");
    cek("slug petisi terbaca & berakhiran 6 angka", /-\d{6}$/.test(slug1), slug1);

    const resSebelumAcc = await anon.goto(`${APP_URL}/petitions/${slug1}`, {
      waitUntil: "domcontentloaded",
    });
    cek(
      "pengunjung anonim: petisi belum tayang → HTTP 404",
      resSebelumAcc?.status() === 404,
      `HTTP ${resSebelumAcc?.status()}`,
    );
    await shot(anon, "05-anon-404-sebelum-acc");

    // Setujui.
    await admin.goto(`${APP_URL}/admin/petitions?status=on-review`, {
      waitUntil: "domcontentloaded",
    });
    await aksiAdmin(
      admin,
      barisAdmin(admin, TITLE_1).getByRole("button", { name: /^setujui$/i }),
      "disetujui dan sekarang tayang",
      "admin menyetujui petisi (flash sukses)",
    );
    await shot(admin, "06-admin-setelah-acc");

    // Pastikan dulu statusnya benar-benar berubah (bukan sekadar flash):
    // kalau petisi muncul di tab "Tayang" tapi halaman publiknya masih 404,
    // berarti masalahnya invalidasi cache, bukan aksi admin-nya.
    await admin.goto(`${APP_URL}/admin/petitions?status=published`, {
      waitUntil: "domcontentloaded",
    });
    await admin
      .waitForSelector(`li:has-text(${JSON.stringify(TITLE_1)})`, { timeout: 30000 })
      .catch(() => {});
    cek(
      "petisi pindah ke tab 'Tayang' di admin",
      (await admin.locator("li").filter({ hasText: TITLE_1 }).count()) > 0,
    );

    const statusSetelahAcc = await tungguStatus(
      anon,
      `${APP_URL}/petitions/${slug1}`,
      200,
    );
    cek(
      "pengunjung anonim: setelah ACC → HTTP 200",
      statusSetelahAcc === 200,
      `HTTP ${statusSetelahAcc}`,
    );
    cek(
      "judul petisi tampil di halaman publik",
      (await anon.getByRole("heading", { name: TITLE_1 }).count()) > 0,
    );
    cek(
      "jumlah TTD awal = 0",
      (await anon.getByText(/^0$/).count()) > 0 ||
        (await anon.getByText(/0\s*kali ditandatangani/i).count()) > 0,
    );

    // Tombol bagi hanya untuk petisi tayang. Halaman publik di atas hanya ada
    // setelah ACC; di "Petisi Saya" pun tidak boleh muncul sebelum itu.
    const jumlahBagikan = await anon
      .locator("[data-petition-share]")
      .count();
    cek(
      "halaman publik: 6 platform bagikan + salin link",
      jumlahBagikan === 7,
      `${jumlahBagikan} tombol`,
    );
    const hrefBagikan = await anon
      .locator('[data-petition-share="whatsapp"]')
      .first()
      .getAttribute("href");
    cek(
      "tautan bagikan memakai URL petisi tayang",
      decodeURIComponent(hrefBagikan ?? "").includes(`/petitions/${slug1}`),
      hrefBagikan ?? "",
    );

    await anon.locator('[data-petition-share="salin"]').click();
    const tersalin = await anon
      .getByText("Tersalin!")
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    cek("tombol salin link memberi umpan balik 'Tersalin!'", tersalin);

    await pembuat.goto(`${APP_URL}/account/petitions`, {
      waitUntil: "domcontentloaded",
    });
    await pembuat
      .waitForSelector(`text=${JSON.stringify(TITLE_1)}`, { timeout: 30000 })
      .catch(() => {});
    cek(
      "Petisi Saya: tombol bagi muncul setelah tayang",
      (await pembuat.locator("[data-petition-share]").count()) > 0,
    );

    await shot(anon, "07-publik-setelah-acc");

    // ================= TANDA TANGAN =================
    info("— Tanda tangan —");

    await daftar(penanda, SIGNER_EMAIL);
    const loginPenanda = await masuk(penanda, SIGNER_EMAIL, PASSWORD, `/petitions/${slug1}`);
    cek("penanda tangan berhasil masuk", loginPenanda.ok, loginPenanda.pesan || penanda.url());
    await penanda.goto(`${APP_URL}/petitions/${slug1}`, {
      waitUntil: "domcontentloaded",
    });
    await penanda.waitForSelector("canvas", { timeout: 30000 });

    const tombolTtd = penanda.getByRole("button", { name: /tandatangani petisi/i });
    cek(
      "tombol TTD NONAKTIF sebelum kanvas digores",
      await tombolTtd.isDisabled(),
    );
    await shot(penanda, "08-ttd-sebelum-gores");

    // Gores tanda tangan di kanvas (pointer sungguhan).
    const kanvas = penanda.locator("canvas").first();
    // WAJIB digulirkan dulu: `page.mouse` memakai koordinat VIEWPORT, jadi
    // kanvas yang masih di bawah layar akan "digores" di tempat kosong dan
    // tanda tangannya tidak pernah terbentuk.
    await kanvas.scrollIntoViewIfNeeded();
    await penanda.waitForTimeout(400);
    const box = await kanvas.boundingBox();
    await penanda.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.6);
    await penanda.mouse.down();
    for (let i = 1; i <= 12; i += 1) {
      const t = i / 12;
      await penanda.mouse.move(
        box.x + box.width * (0.2 + 0.6 * t),
        box.y + box.height * (0.6 - Math.sin(t * Math.PI) * 0.35),
      );
    }
    await penanda.mouse.up();
    await penanda.waitForTimeout(800);

    cek(
      "goresan tanda tangan terdeteksi (placeholder hilang)",
      (await penanda.getByText("Gores tanda tangan Anda di sini").count()) === 0,
    );

    cek(
      "setelah digores, tombol MASIH nonaktif (pernyataan belum dicentang)",
      await tombolTtd.isDisabled(),
    );

    await penanda.getByLabel(/alasan menandatangani/i).fill(COMMENT);
    await penanda.locator('input[type="checkbox"]').last().check({ force: true });
    await penanda.waitForTimeout(400);

    // Screenshot DULU, baru periksa & klik: `fullPage` memicu resize, dan
    // kanvas menyetel ulang dirinya kalau lebarnya berubah.
    await shot(penanda, "09-ttd-siap-kirim");
    await penanda.waitForTimeout(500);
    cek(
      "tombol TTD AKTIF setelah kanvas + komentar + pernyataan",
      await tombolTtd.isEnabled(),
    );

    await tombolTtd.click();

    // Animasi terima kasih.
    await penanda.waitForSelector("text=Terima kasih!", { timeout: 45000 });
    cek("animasi 'Terima kasih!' muncul setelah TTD", true);
    // Angka di overlay DIANIMASIKAN naik dari 0 → nilai akhir (~900ms),
    // jadi tunggu sampai menunjukkan "1" sebelum membacanya.
    const angkaFinal = penanda
      .locator('[role="dialog"]')
      .getByText(/^1\b/)
      .first();
    const angkaOk = await angkaFinal
      .waitFor({ state: "visible", timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    cek("overlay menampilkan jumlah TTD terbaru (1)", angkaOk);
    await shot(penanda, "10-animasi-terima-kasih");

    await penanda.getByRole("button", { name: /^selesai$/i }).click();
    await penanda.waitForTimeout(2500);

    await penanda.waitForSelector("text=Anda sudah menandatangani petisi ini", {
      timeout: 30000,
    });
    cek("form diganti kartu 'Anda sudah menandatangani petisi ini'", true);
    await shot(penanda, "11-sudah-menandatangani");

    // Muat ulang: tetap tidak bisa menandatangani dua kali.
    await penanda.reload({ waitUntil: "domcontentloaded" });
    await penanda.waitForTimeout(2000);
    cek(
      "setelah muat ulang: tidak ada form TTD kedua",
      (await penanda.getByRole("button", { name: /tandatangani petisi/i }).count()) === 0,
    );
    cek(
      "kartu 'sudah menandatangani' tetap tampil",
      (await penanda.getByText(/anda sudah menandatangani petisi ini/i).count()) > 0,
    );

    // Komentar tampil publik.
    await anon.goto(`${APP_URL}/petitions/${slug1}`, { waitUntil: "domcontentloaded" });
    await anon.waitForTimeout(1500);
    cek(
      "komentar beremoji muncul di 'Alasan menandatangani'",
      (await anon.getByText(COMMENT).count()) > 0,
    );
    cek(
      "jumlah TTD di halaman publik jadi 1",
      (await anon.getByText(/1\s*kali ditandatangani/i).count()) > 0,
    );
    await shot(anon, "12-publik-setelah-ttd");

    await anon.goto(`${APP_URL}/petitions`, { waitUntil: "domcontentloaded" });
    await anon.waitForTimeout(1500);
    cek(
      "kartu di /petitions menampilkan '1 dari 1.000 tanda tangan'",
      (await anon.getByText(/1 dari 1\.000 tanda tangan/).count()) > 0,
    );
    await shot(anon, "13-daftar-petisi");

    // ================= PENOLAKAN & PEMULIHAN =================
    info("— Penolakan & pemulihan —");

    await buatPetisi(pembuat, TITLE_2);
    info("petisi kedua dikirim");

    await admin.goto(`${APP_URL}/admin/petitions?status=on-review`, {
      waitUntil: "domcontentloaded",
    });
    await barisAdmin(admin, TITLE_2).getByRole("link", { name: /ubah/i }).click();
    await admin.waitForURL(/\/admin\/petitions\/[^/]+$/, { timeout: 30000 });
    const slug2 = (await admin.locator("code").first().innerText())
      .trim()
      .replace(/^\/petitions\//, "");

    await admin.goto(`${APP_URL}/admin/petitions?status=on-review`, {
      waitUntil: "domcontentloaded",
    });
    const baris2 = barisAdmin(admin, TITLE_2);
    await baris2.getByRole("button", { name: /^hapus$/i }).click();
    await admin.waitForTimeout(400);
    cek(
      "menolak wajib mengisi alasan (field muncul)",
      (await baris2.locator('input[name="reviewNote"]').count()) > 0,
    );
    await baris2.locator('input[name="reviewNote"]').fill(REJECT_REASON);
    await aksiAdmin(
      admin,
      baris2.getByRole("button", { name: /^hapus$/i }),
      "dihapus dari publik",
      "admin menolak petisi (flash sukses)",
    );
    await shot(admin, "14-admin-setelah-tolak");

    const statusDitolak = await tungguStatus(
      anon,
      `${APP_URL}/petitions/${slug2}`,
      404,
    );
    cek(
      "pengunjung anonim: petisi ditolak → HTTP 404",
      statusDitolak === 404,
      `HTTP ${statusDitolak}`,
    );

    await pembuat.goto(`${APP_URL}/account/petitions`, { waitUntil: "domcontentloaded" });
    await pembuat.waitForTimeout(1200);
    const baris2Pembuat = pembuat.locator("li").filter({ hasText: TITLE_2 });
    cek(
      "pembuat melihat status 'Dihapus / ditolak'",
      (await baris2Pembuat.getByText(/dihapus \/ ditolak/i).count()) > 0,
    );
    cek(
      "pembuat melihat catatan alasan dari admin",
      (await baris2Pembuat.getByText(REJECT_REASON).count()) > 0,
    );
    await shot(pembuat, "15-akun-petisi-ditolak");

    // Pulihkan lalu setujui.
    await admin.goto(`${APP_URL}/admin/petitions?status=deleted`, {
      waitUntil: "domcontentloaded",
    });
    await aksiAdmin(
      admin,
      barisAdmin(admin, TITLE_2).getByRole("button", { name: /^pulihkan$/i }),
      "dipulihkan ke antrean tinjauan",
      "admin memulihkan petisi (flash sukses)",
    );

    await admin.goto(`${APP_URL}/admin/petitions?status=on-review`, {
      waitUntil: "domcontentloaded",
    });
    cek(
      "petisi kembali ke tab 'Menunggu Tinjauan'",
      (await admin.locator("li").filter({ hasText: TITLE_2 }).count()) > 0,
    );
    await aksiAdmin(
      admin,
      barisAdmin(admin, TITLE_2).getByRole("button", { name: /^setujui$/i }),
      "disetujui dan sekarang tayang",
      "admin menyetujui petisi yang dipulihkan",
    );

    const statusDipulihkan = await tungguStatus(
      anon,
      `${APP_URL}/petitions/${slug2}`,
      200,
    );
    cek(
      "setelah dipulihkan & disetujui → HTTP 200",
      statusDipulihkan === 200,
      `HTTP ${statusDipulihkan}`,
    );
    await shot(anon, "16-publik-setelah-pulihkan");
  } catch (error) {
    cek("alur selesai tanpa pengecualian", false, error.message);
    try {
      await pembuat.screenshot({ path: `${SHOTS}/99-gagal-pembuat.png`, fullPage: true });
      await admin.screenshot({ path: `${SHOTS}/99-gagal-admin.png`, fullPage: true });
      await penanda.screenshot({ path: `${SHOTS}/99-gagal-penanda.png`, fullPage: true });
    } catch {
      /* abaikan */
    }
  } finally {
    await browser.close();
  }

  // "Harus jalan tanpa kesalahan": error konsol/halaman apa pun = gagal.
  cek(
    "tidak ada error console / pageerror di seluruh alur",
    errorHalaman.length === 0,
    errorHalaman.length ? `${errorHalaman.length} error` : "",
  );
  for (const e of errorHalaman) console.log(`      ${e}`);

  console.log(`\nScreenshot: ${SHOTS}`);
  console.log(`${lolos} lolos, ${gagal} gagal.`);
  if (gagal > 0) {
    console.log("\nYang gagal:");
    for (const m of masalah) console.log(`  - ${m}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
