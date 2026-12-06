/**
 * Uji end-to-end fitur petisi lewat browser sungguhan (Playwright).
 *
 * Semua langkah dijalankan seperti manusia memakai UI — tidak ada jalan
 * pintas ke database dan tidak ada panggilan API langsung. Yang diuji:
 *
 *   PENGAJUAN
 *    1. pembuat daftar akun & masuk
 *    2. /petisi/buat — tombol kirim NONAKTIF sebelum pernyataan dicentang
 *    3. isi form (termasuk editor rich-text) → kirim
 *    4. /akun/petisi menampilkan status "Menunggu tinjauan"
 *    5. pengunjung anonim membuka slug-nya → HTTP 404 sungguhan
 *
 *   PERSETUJUAN (ACC)
 *    6. admin masuk → /admin/petisi?status=on-review → "Setujui"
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
 *   15. jumlah TTD ikut naik di daftar /petisi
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
 * Daftar akun baru lewat halaman /register.
 *
 * Tombol "Create an account" baru aktif kalau KEDUA checkbox (terms &
 * newsletter) dicentang — lihat `allChecked` di `RegisterForm.tsx`.
 */
async function daftar(page, email) {
  await page.goto(`${APP_URL}/register`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('input[name="email"]', { timeout: 60000 });
  await tungguHydrate(page, "form");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', PASSWORD);
  await page.fill('input[name="confirmPassword"]', PASSWORD);
  await page.locator('input[name="terms"]').check({ force: true });
  await page.locator('input[name="newsletter"]').check({ force: true });

  const tombol = page.getByRole("button", { name: /create an account/i });
  await tombol.waitFor({ state: "visible", timeout: 30000 });
  await tombol.click();
  await page.waitForTimeout(3000);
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

  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('input[name="email"]', { timeout: 60000 });

  // TUNGGU HYDRATE DULU, baru isi form.
  //
  // Tombol "Login" dirender `disabled` oleh server dan baru aktif setelah
  // React hydrate. Kalau form diisi sebelum itu, React mengambil alih DOM
  // dan nilai yang sudah diketik HILANG — submit lalu mengirim kredensial
  // kosong, server membalas 200 dalam ~5 ms tanpa memasang cookie sesi, dan
  // gejalanya terlihat seperti "password salah" padahal bukan. Ini yang
  // membuat uji ini flaky saat dev server sedang lambat.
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

  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);

  // Nilai yang BENAR-BENAR ada di form saat dikirim (bukan yang kita kira).
  const emailTerkirim = await page.inputValue('input[name="email"]');
  const sandiTerkirim = await page.inputValue('input[name="password"]');

  // Tunggu respons POST kredensialnya, BUKAN kemunculan `[role="alert"]`:
  // form login punya elemen alert kosong yang selalu ada, jadi menunggu
  // selector itu selesai seketika dan langkah berikutnya menavigasi pergi
  // sebelum login selesai — permintaannya ikut dibatalkan.
  const posKredensial = page
    .waitForResponse((r) => r.url().includes("/api/auth/callback/credentials"), {
      timeout: 45000,
    })
    .catch(() => null);


  await tombolMasuk.click();
  const resKredensial = await posKredensial;

  await page
    .waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 45000 })
    .catch(() => {});
  await page.waitForTimeout(1500);

  // Pesan form DIBACA SEBELUM navigasi — kalau dibaca setelahnya, halaman
  // sudah berganti dan buktinya hilang.
  const pesanForm = (
    await page.locator('[role="alert"]').allInnerTexts().catch(() => [])
  )
    .map((t) => t.trim())
    .filter(Boolean)
    .join(" | ");

  const cookies = (await page.context().cookies()).map((c) => c.name).join(",");
  info(
    `login ${email.split("@")[0]}: POST ${resKredensial?.status() ?? "—"} → ` +
      `${page.url()} | form=${JSON.stringify(emailTerkirim)}/${sandiTerkirim.length} ` +
      `| cookie=[${cookies}]`,
  );

  if (tujuan) {
    await page.goto(`${APP_URL}${tujuan}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1200);
  }

  const pesan = pesanForm;
  const ok = !page.url().includes("/login");
  if (!ok) {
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
        `tombol disabled=${nonaktif}, pesan="${pesan}"`,
    );
  }

  return { ok, pesan };
}

/** Isi form pembuatan petisi dan kirim. Mengembalikan judulnya. */
async function buatPetisi(page, judul, { cekTombolNonaktif = false } = {}) {
  await page.goto(`${APP_URL}/petisi/buat`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".ProseMirror", { timeout: 60000 });
  await tungguHydrate(page, "form");

  const tombol = page.getByRole("button", { name: /kirim petisi/i });

  await page.getByLabel(/^Judul petisi/).fill(judul);
  await page.getByLabel(/^Pengambil keputusan/).fill("Menteri Pendidikan");
  await page.getByLabel(/^Kategori \/ topik/).selectOption({ index: 1 });
  await page.getByLabel(/^Lokasi/).fill("Bandung, Jawa Barat");
  await page.getByLabel(/^Target tanda tangan/).fill("1000");

  // Editor rich-text (Tiptap) — diketik seperti di MS Word.
  await page.locator(".ProseMirror").click();
  await page.keyboard.type(BODY_TEXT, { delay: 0 });
  await page.waitForTimeout(500);

  if (cekTombolNonaktif) {
    cek(
      "tombol 'Kirim petisi' NONAKTIF sebelum pernyataan dicentang",
      await tombol.isDisabled(),
    );
    await shot(page, "01-form-sebelum-centang");
  }

  // Checkbox pernyataan kebenaran data.
  await page.locator('input[type="checkbox"]').last().check({ force: true });
  await page.waitForTimeout(300);

  if (cekTombolNonaktif) {
    cek(
      "tombol 'Kirim petisi' AKTIF setelah pernyataan dicentang",
      await tombol.isEnabled(),
    );
    await shot(page, "02-form-setelah-centang");
  }

  await tombol.click();
  await page.waitForURL(/\/akun\/petisi/, { timeout: 45000 });
  // Halaman akun dirender di dalam <Suspense>, jadi tunggu isinya muncul.
  await page.waitForSelector(`li:has-text(${JSON.stringify(judul)})`, {
    timeout: 30000,
  });
  return judul;
}

/**
 * Klik tombol aksi admin lalu tunggu pesan flash-nya.
 *
 * Server action di dev bisa butuh puluhan detik (kompilasi + revalidate),
 * jadi JANGAN menunggu dengan timer tetap — tunggu buktinya muncul.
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
 * Buka URL berulang sampai statusnya sesuai harapan.
 *
 * Halaman petisi publik di-cache (`"use cache"` + tag "petisi") dan
 * invalidasinya dari server action tidak selalu terlihat pada permintaan
 * berikutnya persis. Memeriksa sekali saja membuat uji ini flaky.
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

/** Baris petisi di /admin/petisi berdasarkan judulnya. */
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

  const ctxPembuat = await browser.newContext({ viewport });
  const ctxAdmin = await browser.newContext({ viewport });
  const ctxPenanda = await browser.newContext({ viewport });
  const ctxAnon = await browser.newContext({ viewport });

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
    const loginPembuat = await masuk(pembuat, AUTHOR_EMAIL, PASSWORD, "/petisi/buat");
    cek("pembuat berhasil masuk", loginPembuat.ok, loginPembuat.pesan || pembuat.url());

    await buatPetisi(pembuat, TITLE_1, { cekTombolNonaktif: true });
    cek(
      "setelah kirim diarahkan ke /akun/petisi",
      pembuat.url().includes("/akun/petisi"),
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
    await shot(pembuat, "03-akun-petisi-menunggu");

    // ================= ADMIN: ambil slug, cek 404 =================
    info("— Persetujuan —");

    const loginAdmin = await masuk(admin, ADMIN_EMAIL, ADMIN_PASSWORD, "/admin/petisi");
    cek("admin berhasil masuk", loginAdmin.ok, loginAdmin.pesan || admin.url());

    await admin.goto(`${APP_URL}/admin/petisi?status=on-review`, {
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

    // Slug dibaca dari halaman ubah (ditampilkan sebagai /petisi/<slug>).
    await barisAdmin(admin, TITLE_1).getByRole("link", { name: /ubah/i }).click();
    await admin.waitForURL(/\/admin\/petisi\/[^/]+$/, { timeout: 30000 });
    const slugTeks = await admin.locator("code").first().innerText();
    const slug1 = slugTeks.trim().replace(/^\/petisi\//, "");
    cek("slug petisi terbaca & berakhiran 6 angka", /-\d{6}$/.test(slug1), slug1);

    const resSebelumAcc = await anon.goto(`${APP_URL}/petisi/${slug1}`, {
      waitUntil: "domcontentloaded",
    });
    cek(
      "pengunjung anonim: petisi belum tayang → HTTP 404",
      resSebelumAcc?.status() === 404,
      `HTTP ${resSebelumAcc?.status()}`,
    );
    await shot(anon, "05-anon-404-sebelum-acc");

    // Setujui.
    await admin.goto(`${APP_URL}/admin/petisi?status=on-review`, {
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
    await admin.goto(`${APP_URL}/admin/petisi?status=published`, {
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
      `${APP_URL}/petisi/${slug1}`,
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
    await shot(anon, "07-publik-setelah-acc");

    // ================= TANDA TANGAN =================
    info("— Tanda tangan —");

    await daftar(penanda, SIGNER_EMAIL);
    const loginPenanda = await masuk(penanda, SIGNER_EMAIL, PASSWORD, `/petisi/${slug1}`);
    cek("penanda tangan berhasil masuk", loginPenanda.ok, loginPenanda.pesan || penanda.url());
    await penanda.goto(`${APP_URL}/petisi/${slug1}`, {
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
    const angkaOverlay = await penanda
      .locator('[role="dialog"]')
      .getByText(/^\d/)
      .first()
      .innerText()
      .catch(() => "");
    cek(
      "overlay menampilkan jumlah TTD terbaru",
      angkaOverlay.trim().startsWith("1"),
      angkaOverlay.trim(),
    );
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
    await anon.goto(`${APP_URL}/petisi/${slug1}`, { waitUntil: "domcontentloaded" });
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

    await anon.goto(`${APP_URL}/petisi`, { waitUntil: "domcontentloaded" });
    await anon.waitForTimeout(1500);
    cek(
      "kartu di /petisi menampilkan '1 dari 1.000 tanda tangan'",
      (await anon.getByText(/1 dari 1\.000 tanda tangan/).count()) > 0,
    );
    await shot(anon, "13-daftar-petisi");

    // ================= PENOLAKAN & PEMULIHAN =================
    info("— Penolakan & pemulihan —");

    await buatPetisi(pembuat, TITLE_2);
    info("petisi kedua dikirim");

    await admin.goto(`${APP_URL}/admin/petisi?status=on-review`, {
      waitUntil: "domcontentloaded",
    });
    await barisAdmin(admin, TITLE_2).getByRole("link", { name: /ubah/i }).click();
    await admin.waitForURL(/\/admin\/petisi\/[^/]+$/, { timeout: 30000 });
    const slug2 = (await admin.locator("code").first().innerText())
      .trim()
      .replace(/^\/petisi\//, "");

    await admin.goto(`${APP_URL}/admin/petisi?status=on-review`, {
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
      `${APP_URL}/petisi/${slug2}`,
      404,
    );
    cek(
      "pengunjung anonim: petisi ditolak → HTTP 404",
      statusDitolak === 404,
      `HTTP ${statusDitolak}`,
    );

    await pembuat.goto(`${APP_URL}/akun/petisi`, { waitUntil: "domcontentloaded" });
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
    await admin.goto(`${APP_URL}/admin/petisi?status=deleted`, {
      waitUntil: "domcontentloaded",
    });
    await aksiAdmin(
      admin,
      barisAdmin(admin, TITLE_2).getByRole("button", { name: /^pulihkan$/i }),
      "dipulihkan ke antrean tinjauan",
      "admin memulihkan petisi (flash sukses)",
    );

    await admin.goto(`${APP_URL}/admin/petisi?status=on-review`, {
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
      `${APP_URL}/petisi/${slug2}`,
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
