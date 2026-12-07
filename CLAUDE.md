# CLAUDE.md

Panduan kerja untuk proyek **Arsip Pitaloka**. Lihat `README.md` untuk gambaran umum, stack, dan cara menjalankan.

## Desain & design system (re-layout, branch `re-layout`)

**Aturan lama "desain harus cocok dengan PDF" dan "JANGAN ubah Hero/CtaBanner"
sudah DICABUT** (keputusan pengguna, 2026-12-07). Hero, banner CTA, halaman
auth, dan 404 sekarang **HTML sungguhan**; tidak ada lagi render PDF utuh,
overlay transparan, `PdfHero`, `OverlayLinks`, atau koordinat `contentLeft/Top`.
PDF `references/layouts/…` hanya referensi historis. Yang tetap berlaku dari
desain lama: **warna kunci** dan **salinan teks** (lihat di bawah).

### Warna & token (`src/app/globals.css`)

- Tiga warna kunci TIDAK berubah: maroon `#561a1a`, maroon-dark `#3a1012`,
  bookcover `#3d2b2e`. Semua turunan (`maroon-50/100/200`, `surface`, `line`)
  dihitung dengan `color-mix()` dari maroon yang sama — **jangan menambah hue baru**.
- Teks: `text-ink` (utama), `text-ink-soft`, `text-ink-mute` (semua lolos
  kontras AA di atas putih). **Jangan** pakai `neutral-*`, `text-black`, atau
  hex mentah di komponen baru.
- Radius: `rounded-control` (input/tombol kotak), `rounded-card` (kartu),
  `rounded-panel` (panel besar), `rounded-full` (pill). Bayangan: `shadow-card`,
  `shadow-card-hover`, `shadow-pop`.
- Font tetap Baloo 2 (judul, `font-heading`) + Inter.
- `.card-lift` (hover angkat 2px, hanya perangkat dengan hover), `.skeleton`,
  `.reveal` (+ komponen `Reveal`). **Satu penjaga global** `prefers-reduced-motion`
  di globals.css mematikan semua animasi/transisi — komponen tidak perlu
  memeriksanya sendiri. Ring fokus `:focus-visible` global.

### Komponen bersama (`src/components/ui/`)

`Button`/`ButtonLink`/`buttonClass()` (primary, secondary, ghost, danger; tinggi
`h-9/10/12`), `Badge`, `Card`, `Skeleton`/`GridSkeleton`, `Reveal`,
`EmptyState`, `Field`/`Input`, `Container`/`SectionHeading`, `cx()`.

- **Isi `Button`/`ButtonLink` jangan dibungkus `<span>`**: preflight Tailwind
  membuat `svg` `display:block`, jadi ikon di dalam span akan turun ke baris baru.
- Kartu mengikuti aturan "Tombol di dalam kartu" di bawah (`Card` sudah
  `flex h-full flex-col`).

### Header, footer, hero

- **Tepat SATU header per halaman publik**: `SiteHeader` (responsif desktop +
  HP). Dipasang per halaman (bukan root layout) dan **tanpa `SiteNav`** (sudah
  dihapus). `usePathname` hanya di `NavLinks` dalam `<Suspense>` supaya
  `cacheComponents` tetap membuat route statis. `/account` punya `AccountNav`,
  `/admin` punya `AdminNav`; petisi detail/wizard memakai header mini.
- `PageHero` (`src/components/layout/PageHero.tsx`) = hero halaman dalam.
- Hero beranda & banner CTA = `Hero.tsx`/`CtaBanner.tsx`, **teks/foto dari
  `SiteSetting`** (`home.hero.*`, `home.cta.*`, grup "Halaman Utama" di
  `/admin/profile`). Foto bawaan ada di Supabase: `site/hero-reading.jpg`,
  `site/cta-portrait.jpg` (dipakai bila setting gambar kosong).
- Footer maroon-dark 4 kolom (`Footer.tsx`); teks yang bukan tautan sengaja
  tampil redup, bukan seperti tautan.

### Salinan teks (tetap berlaku)

Teks mengikuti desain apa adanya, termasuk yang terlihat seperti salah tik:
**"Fotget password"**, **"Forget password"**, spasi ganda pada **"Reset  password"**,
dan judul/subjudul About ("Dont Miss Out - Millions Have Joined PITALOKA!",
"PIITALOKA… milliions… brigter"). Jangan "diperbaiki" tanpa persetujuan pengguna.
Klaim "600+ Books"/"millions" di About perlu ditinjau pengguna.

## Halaman auth (login / register / forgot) dan 404

Dibangun sebagai HTML sungguhan dengan layout split responsif (foto di kiri
dari Supabase, form di kanan). Tidak ada kunci posisi piksel. Verifikasi cukup
dengan Playwright: satu header, tanpa overflow-x, target tap ≥ 44px.

### Perilaku login

- **"Remember me"** benar-benar affects masa berlaku session: dicentang → 30
  hari, tidak dicentang → 1 hari (`src/auth.ts`, `SESSION_LONG`/`SESSION_SHORT`).
- **Pesan error** dibedakan setelah `signIn` gagal: `POST /api/auth/login-diagnostic`
  memberitahu kalau akun **terkunci** (kena pengaman 5× gagal → 15 menit) atau
  akun **dinonaktifkan**. Endpoint itu hanya membocorkan keadaan akun kalau
  password yang diketik **benar** — email tidak dikenal atau password salah
  dibalas pesan generik yang sama, supaya halaman login tidak bisa dipakai
  menebak email terdaftar (sama seperti aturan `/forgot-password`).

### Satu akun = satu perangkat

- Setiap login menerbitkan `activeSessionId` (UUID) baru di `User` dan
  menaruh salinannya sebagai `sid` di JWT. Callback `jwt` mengembalikan
  `null` kalau `sid` tidak lagi sama dengan `activeSessionId` di DB, jadi
  perangkat lama otomatis logout pada request berikutnya. Logout
  (`signOut`) mengosongkan kolom itu; reset password (lewat route publik
  maupun aksi admin) juga. Ganti password sendiri dari `/account` sengaja
  **tidak** mengosongkannya, supaya sesi yang sedang dipakai tidak ikut mati.
- `token.sessionExpiresAt` menyimpan batas mutlak sesi (30 hari dengan
  "Remember me", 1 hari tanpa) dan dipakai ulang saat JWT diterbitkan
  ulang, jadi sesi tidak bisa diperpanjang tanpa batas hanya karena aktif.
- `SessionRefresh` (client) memanggil `/api/auth/session` tiap 60 detik di
  shell `/admin`, `/account`, dan `/petitions/new`; sesi yang dicabut langsung
  mengarahkan user ke `/login`.
- Jalur API petisi ikut dijaga `src/proxy.ts`: `/api/petitions`,
  `/api/petitions/:path*`, dan `/api/uploads` ada di `config.matcher` dan
  gerbang area akun. Tanpa sesi balasannya `401` JSON (bukan redirect HTML),
  jadi memanggil endpoint itu langsung lewat curl/Postman sama-sama
  tertutup; validasi tiap route handler tetap lapis kedua.

## Cache gambar Next.js

Menimpa file di `public/images/` **tidak cukup** — optimizer tetap menyajikan versi lama, bahkan setelah `rm -rf .next/cache/images`. Yang berhasil:

```bash
pkill -f "next dev"; rm -rf .next; npm run dev
```

Selalu lakukan ini setelah mengganti gambar, sebelum verifikasi visual.

## Prisma 7

- `url` **tidak boleh** ada di `schema.prisma` — letakkan di `prisma.config.ts` pada `datasource.url`, dan `import "dotenv/config"` di atas file itu.
- Perintah seed harus `npx tsx prisma/seed.ts`; tanpa `npx` gagal `spawn tsx ENOENT`.
- Client digenerate ke `prisma/generated/prisma`, bukan `node_modules`. Import via `src/lib/prisma.ts`.
- `prisma/generated/` **di-gitignore** dan di-generate ulang otomatis oleh `postinstall` (`prisma generate`). Kalau `prisma.user` / enum undefined saat runtime → jalankan `./node_modules/.bin/prisma generate`.
- Nama delegate Prisma hanya menurunkan huruf pertama model: `TiktokPost` → `prisma.tiktokPost`, `TikTokPost` → `prisma.tikTokPost` (jangan-Jangan). Karena itu model ditulis `TiktokPost`.
- `DATABASE_URL` lokal memakai `sslmode=disable` (Postgres di Docker tidak punya TLS). Untuk DB remote (Prisma Postgres) tetap `sslmode=verify-full` — jangan turunkan ke `require`.
- Seed **idempotent**: pakai `upsert` dengan id deterministik (`seed-book-0`, dst). Jangan `deleteMany` Book — `OrderItem.book` memakai `onDelete: Restrict`.

## Cache Components (Next.js 16)

`cacheComponents: true` aktif. Setiap Server Component yang query database **wajib** punya `"use cache"` di baris pertama fungsi, kalau tidak build/prerender gagal dengan "uncached data during prerendering".

Jangan pakai `export const instant = false` — itu membuat route jadi blocking. Dengan `"use cache"`, route `/` tetap statis dengan revalidate 15 menit.

Halaman yang membaca cookie/params (area admin & area pembeli) **tidak** bisa memakai `"use cache"`. Polanya: komponen default synchronously membungkus isi dinamis dengan `<Suspense>`, lalu komponen async di dalamnya memanggil `await connection()`. Tanpa boundary itu build gagal dengan "uncached data during prerendering". `await connection()` di dalam boundary tetap wajib — `connection()` tidak bisa di-cache.

## Model konten (PENTING — berubah besar)

Tabel **`ContentTab` sudah DIHAPUS**. "Tab/kanal" sekarang **daftar statis** di
`src/lib/site-tabs.ts` (`SITE_TABS`), bukan data DB. Isi tiap kanal dipisah per
jenisnya:

| Kanal | Sumber data | Sifat |
| --- | --- | --- |
| E-Book | `Book` | Produk: ada harga, keranjang, checkout |
| Berita Terkini / Blog / UMKM | `Article` (`type`) | Artikel bebas baca — TANPA harga/keranjang |
| YouTube | `SocialMedia` (platform youtube) | Video |
| TikTok | `TiktokPost` | Video (diunggah di `/admin/tiktok`) |
| Dokumentasi | `Documentation` | Pola blog |

- `Book` **tidak punya** `tabId` lagi — semua buku adalah e-book
  (`BOOK_TAB_SLUG = "e-book"`). URL detail tetap `/books/e-book/<slug>`.
- `Article` dibaca di `/articles/<slug>` (`src/app/articles/[slug]`), isinya
  rich-text (Tiptap, `type: "richtext"` = editor seperti MS Word: heading,
  list, gambar, tautan, YouTube).
- `/books/<tab>` mengarahkan ke tampilan sesuai jenis kanal
  (`src/app/books/[tab]/page.tsx`): katalog buku, `ArticleCatalog`,
  `SocialMediaCatalog`/`TikTokCatalog`, atau redirect ke News & Views.
- `SocialMedia.contentTabId` diganti `articleId` (relasi ke `Article`).
- Buku **gratis** di kartu → tombol **Download** (`FreeDownloadButton`): klaim
  via `/api/checkout` (jadi order PAID → tercatat di `/account`), lalu buka
  `/api/read/<id>` di tab baru (PDF/gambar preview inline; format lain terunduh).
  Buku berbayar → Keranjang + Beli.
- Admin generik: tambah/ubah dibuka sebagai **halaman tersendiri**
  (`/admin/<entity>?create=1` dan `?edit=<id>`), bukan form inline.
- Menu admin dikelompokkan (`ADMIN_MENU` di `entities.ts`): Toko E-Book
  (Buku/Kategori/Order), Konten (Berita/Blog/UMKM/Dokumentasi), Media Sosial,
  User, Profil. Tidak ada menu "Tab Konten".

## Dashboard admin (Chart.js)

Semua laporan menyatu di **satu halaman** `/admin` — tidak ada route
`/laporan` terpisah. Semuanya berbasis **Chart.js** (`react-chartjs-2`),
bisa **filter tanggal** dan **ekspor Excel/CSV**:

| Route | Isi |
| --- | --- |
| `/admin` | Dashboard: 6 KPI, 20 grafik, tabel rinci, tabel transaksi |
| `/admin/export` | Route handler unduh file (bukan halaman) |

Isi `/admin` berurutan: filter periode → navbar antar-bagian (anchor) →
KPI → grafik → tabel (ringkasan periode, per buku, per kategori, pelanggan,
persediaan konten) → rincian transaksi (filter status + pencarian,
paginasi server).

### Default rentang

Default = **12 bulan terakhir, dikelompokkan per bulan** (`preset=12m`).
Preset lain: `30d`, `90d`, `ytd`, dan rentang bebas (`from`/`to`).
Query string: `from`, `to`, `g=daily|monthly`, `preset`, plus `status`/`q`/
`page`/`per` untuk tabel transaksi.

Logika rentang & zona waktu ada di `src/lib/admin/date-range.ts` —
semua tanggal dihitung dalam **WIB (UTC+7)** supaya "hari"/"bulan" sama
dengan yang dilihat admin di kalender.

### Komponen

| Berkas | Isi |
| --- | --- |
| `src/app/admin/page.tsx` | Orkestrasi halaman (server) |
| `src/components/admin/dashboard/DashboardCharts.tsx` | Semua `ChartCard` |
| `src/components/admin/dashboard/DashboardTables.tsx` | Tabel ringkasan & rinci |
| `src/components/admin/dashboard/TransactionTable.tsx` | Tabel transaksi + filter |
| `src/components/admin/dashboard/DateRangeFilter.tsx` | Kontrol periode (server) |
| `src/components/admin/dashboard/ExportButtons.tsx` | Tombol unduh |
| `src/components/admin/dashboard/SectionNav.tsx` | Anchor antar-bagian |
| `src/components/admin/dashboard/charts.tsx` | `LineChart`/`BarChart`/`DoughnutChart` |
| `src/components/admin/dashboard/ChartCard.tsx` | Kartu + alih Grafik/Tabel |

### Aturan penting

- **Agregasi selalu di server** (`src/lib/admin/stats.ts`) — halaman hanya
  menerima angka yang sudah diringkas, browser tidak pernah menarik ribuan
  baris order. Metrik berbasis `Order.createdAt` (bukan `paidAt`) supaya
  filter tanggal berlaku sama untuk semua grafik & tabel.
- **Klausa WHERE tabel transaksi & ekspor harus sama** — pakai
  `buildOrderWhere()` di `stats.ts`, bukan filter manual di memori.
- **Paginasi di server** (Prisma `skip`/`take` + `count`).
- **Warna tidak pernah sendirian membawa arti** — selalu ada label, legenda,
  atau tabel. Tiap `ChartCard` punya tombol alih **Grafik/Tabel** sebagai
  relieving wajib untuk kontras < 3:1 & pembaca layar.
- Palet (`src/components/admin/dashboard/palette.ts`) **tidak boleh diacak
  atau dirotasi**: slot 1 = nilai uang, slot 2 = jumlah, slot 3 = rata-rata.
- Kolom teks PDF & typo di desain **tidak boleh "diperbaiki"** tanpa
  persetujuan pengguna.

### Path admin yang tidak dikenal

`/admin/<segmen>` yang bukan entitas CRUD dan bukan route admin khusus
diarahkan ke `/admin` **di `src/proxy.ts`** (307). Alasannya: route generik
`/admin/[entity]` berada di dalam `<Suspense>` layout admin, dan
`notFound()` di dalam boundary itu menghasilkan **status 200 dengan halaman
404** — bukan 404 sungguhan. Di proxy, redirect-nya jadi 307 yang benar.

Route admin khusus yang harus didaftarkan di `ADMIN_PAGES` (`src/proxy.ts`):
`akun`, `export`, `media`, `newsletter`, `orders`, `profile`, `users`.
Route baru di area admin **wajib** ditambah ke sana, kalau tidak akan
diarahkan ke `/admin`.

### Tabel admin: urutan, bulk action, pratinjau

- **Urutan kolom** — klik header kolom mengurutkan (`?sort=<field>&dir=asc|desc`).
  Nama field dari URL divalidasi dulu oleh `parseSort()`
  (`src/lib/admin/entities.ts`) — daftar yang boleh diurutkan = kolom `list`
  kecuali richtext/gambar/file. Nilai mentah dari URL **tidak boleh** masuk
  ke `orderBy` Prisma.
- **Bulk action** — tabel admin punya checkbox per baris; tombol "Hapus
  terpilih" memanggil `bulkDeleteEntity()` (`src/lib/admin/actions.ts`).
  Baris yang gagal (mis. buku yang sudah pernah dipesan — FK Restrict)
  dilaporkan lewat query `flash=ok:<pesan>` / `flash=err:<pesan>`, bukan
  menggagalkan seluruh proses. Filter & urutan aktif ikut dibawa balik.
- **Pratinjau** — tombol "Pratinjau" di baris tabel membuka halaman publik
  dengan `?preview=1` (lihat bagian "Pratinjau sebelum tayang").

### Media & import CSV

- `/admin/media` — daftar gambar di **Supabase Storage** (prefix `uploads/`,
  `content/`, `seed/`; ListObjectsV2 via `listObjects()` di
  `src/lib/storage/supabase-s3.ts`), dengan pratinjau dan tombol hapus.
  `/api/admin/upload` menyimpan gambar ke `uploads/<yyyy>/<mm>/<uuid>.<ext>`
  di bucket — **tidak ada** lagi `public/uploads`. Berkas **PDF e-book**
  tetap di `storage/private` (bucket baca-publik, jadi e-book berbayar tidak
  boleh ditaruh di sana), hanya lewat `/api/read` & `/api/download`.
- `/admin/book/import` — impor buku dari CSV. Parser CSV sendiri di
  `src/lib/csv.ts` (tanpa dependensi baru): BOM UTF-8, CRLF/LF/CR, kolom
  berkutip, pemisah `,`/`;`/tab. Baris dengan slug yang sudah ada **dilewati**
  (bukan ditulis ulang) supaya impor bisa diulang dengan aman.
- `npm run preview:order-email` merender email order ke HTML **tanpa
  mengirim** — dipakai untuk cek isi email.

### Ekspor Excel/CSV

- `src/lib/admin/export.ts` menulis **XLSX asli** sendiri (paket zip berisi
  XML) memakai `fflate` — tanpa pustaka tambahan. Kolom uang/jumlah ditulis
  sebagai **angka** supaya bisa dijumlahkan di Excel.
- CSV pakai **BOM UTF-8** + line ending CRLF supaya Excel (Windows) tidak
  merusak karakter non-ASCII.
- Isi file unduhan dibangun dari `src/lib/admin/report-sheets.ts` — satu
  sumber untuk tabel di layar dan file Excel, jadi angkanya identik.
- `report=transactions|stats|products|customers|content|users|all`. CSV hanya
  bisa memuat satu tabel, jadi sheet pertama yang dipakai.
- `report=users` = daftar seluruh akun (termasuk admin), dipakai tombol
  "Unduh CSV / Unduh Excel" di `/admin/users`. Laporan ini **tidak**
  bergantung filter periode.

### Chart.js

- `src/components/admin/dashboard/charts.tsx` mendaftarkan Chart.js **di
  modul client** dan hanya mengimpor `chart.js` dari file "use client" —
  jangan pernah membawanya ke server component.
- Skala nilai uang memakai label ringkas ("1,2 jt"), bukan angka penuh.


## Seed konten (data NYATA)

Seed memakai konten sungguhan tentang **Rieke Diah Pitaloka** — nama lengkapnya
Rieke Diah Pitaloka Intan Purnamasari: anggota DPR RI, penulis, dan initiator
gerakan `#ViralForJustice`. Namanya sering keliru ditulis "Rikeu" atau
"Rieke Dyah" — pakai ejaan yang benar.

### Konten hidup di DB + Supabase Storage (BUKAN di repo)

Sejak 2026-12-07 **tidak ada** gambar konten maupun JSON data di repo —
`public/images/content`, `public/images/seed`, dan `prisma/data/` sudah
dihapus. Sumber kebenaran:

- **Data** (buku, artikel, video, TikTok, dokumentasi) → database.
  Kelola lewat `/admin`.
- **Gambar** → Supabase Storage, bucket `arsippitaloka`
  (`content/…`, `seed/…`, `uploads/…`). Kolom DB menyimpan URL publik
  Supabase lengkap.
- Atribusi lisensi gambar Wikimedia: `docs/asset-credits.md` **dan**
  `<figcaption>` tiap artikel. Jangan pakai gambar tanpa atribusi.
- `npm run assets:migrate` (`scripts/migrate-assets-to-supabase.ts`) —
  mengunggah gambar lokal ke bucket lalu menulis ulang semua kolom teks/json
  yang memuat `/images/content|seed/` ke URL Supabase. Idempotent, ada
  `--dry-run` dan `--backup=<file>`. Hanya berguna kalau ada yang
  mengembalikan gambar lokal lagi.

**PERINGATAN:** karena konten tidak lagi di-seed, `npm run db:wipe` /
`npm run db:reset` **menghapus konten secara permanen** — tidak bisa
dipulihkan dengan `db:seed`. Cadangkan DB dulu.

Berkas seed:

| Berkas | Isi |
| --- | --- |
| `prisma/seed.ts` | Hanya kategori, pengaturan situs default, akun admin |
| `scripts/reset-db.ts` | Mengosongkan semua tabel (`npm run db:reset`) — **termasuk konten** |

- **User seed** — 4 pembeli (`rizky.pratama@example.com`, `siti.aminah@example.com`,
  `budi.santoso@example.com`, `dewi.lestari@example.com`) dengan password
  `SEED_USER_PASSWORD` (default `Pitaloka2026!`). Admin tetap dari
  `ADMIN_EMAIL`/`ADMIN_PASSWORD` di `.env`.
- Seed **idempotent** (upsert). `db:seed` tidak lagi mengisi konten.

## Kontak / SMTP

Formulir kontak di `/contact` (`ContactForm` → `POST /api/contact` →
`src/lib/smtp.ts`, pakai `nodemailer`). Bisa di-on/off + dikonfigurasi dari
`/admin/profile` grup **"Kontak / SMTP"** (host/port/user/pass/from/to),
fallback ke env `SMTP_*`. Password SMTP bertipe `secret` (tidak pernah ke
browser).

**Nilai DB menang atas `.env`.** Jadi kalau `contact.smtp.host` di DB terisi,
`SMTP_HOST` di `.env` diabaikan. `contact.smtp.port` sudah terisi `587` dari
seed — kosongkan dari admin kalau mau port lain dipakai.

### Server SMTP yang dipakai

| Item | Nilai |
| --- | --- |
| Server | Exim 4.100.1 (rumahweb) `galaggara.iixcp.rumahweb.net` |
| Host | `202.10.43.86` (**alamat IP**, bukan hostname) |
| Port | `465` (implicit TLS / "Secure SSL/TLS") |
| Auth | `info@arsipitaloka.id` + password mailbox |
| Sertifikat | CN `cpcalendars.arsipitaloka.id` (SAN mencakup `mail.arsipitaloka.id`) |

- **DNS `mail.arsipitaloka.id` salah arah** (mengarah ke IP lain yang
  port 465/587-nya tidak terjangkau). Karena itu host diisi IP, dan
  `SMTP_SERVERNAME=mail.arsipitaloka.id` dipakai untuk SNI + verifikasi
  sertifikat TLS (setting DB: `contact.smtp.servername`). Tanpa itu, koneksi
  TLS ke IP ditolak.
- **Jangan pakai `pool: true`** di nodemailer — connection pool timeout saat
  setup koneksi ke Exim ini. Tiap email membuka koneksi sendiri, dikirim per
  batch 10 (`src/lib/newsletter.ts`).
- **Salam server lambat** (~24 detik, karena Exim melakukan reverse-DNS lookup
  IP klien). Timeout koneksi jadi 45 detik (`connectionTimeout`,
  `greetingTimeout`) — jangan diturunkan ke bawah 30 detik.
- Domain email yang bisa menerima: **`arsipitaloka.id`**. `arsippitaloka.com`
  tidak ada di DNS, jadi alamat email berakhiran domain itu tidak bisa
  menerima mail. Akun admin memakai `info@arsipitaloka.id` (sinkron dengan
  `ADMIN_EMAIL` di `.env`). Script bantu: `npx tsx scripts/list-users.ts`,
  `npx tsx scripts/update-user-email.ts <email>`.

## Newsletter (kabar baru ke pelanggan)

Pelanggan newsletter disimpan di tabel `NewsletterSubscriber` (email unik,
sumber langganan, status aktif). Email yang masuk dibungkus template bertema
maroon (`src/lib/mail/theme.ts` + `src/lib/mail/templates.ts`) — layout
tabel + style inline supaya rapi di Gmail/Outlook.

| Pemicu | Efek |
| --- | --- |
| Form subscribe di footer (`NewsletterForm`) | langganan + email-electron |
| Checkbox newsletter di `/register` | langganan otomatis (server-side, `source: "register"`) |
| Admin menyimpan buku / berita / artikel / dokumentasi **yang baru tayang atau isinya berubah** | email pengumuman ke semua pelanggan aktif + tautan ke detail konten |
| Admin kirim pengumuman manual (`/admin/newsletter`) | email bebas ke semua pelanggan |

- Route: `POST /api/newsletter/subscribe`, `GET /api/newsletter/unsubscribe`
  (link berhenti langganan di footer email, token HMAC).
- Pengaturan grup **"Newsletter"** di `/admin/profile`: aktif/nonaktif, nama
  pengirim, kirim email sambutan.
- Riwayat pengiriman disimpan di `NewsletterCampaign` (tampil di
  `/admin/newsletter`).
- Gambar sampul yang diunggah admin berupa data URL → **tidak** bisa dimuat
  email client, jadi dilewati (`absoluteMediaUrl`).
- User yang sudah ada bisa dimasukkan ke daftar sekaligus dengan
  `npm run db:backfill:newsletter` (balik: `--undo`).

## Email notifikasi order (transaksional)

Pembeli menerima **satu email** saat order-nya **lunas** (bukan saat order
dibuat) — supaya tidak ada dua email untuk satu order dan email yang masuk
adalah yang benar-benar berarti.

- Pemicu email: transisi status order ke `PAID`/`COMPLETED` — webhook
  Midtrans, callback browser, polling status, order buku gratis, dan admin
  menandai lunas manual di `/admin/orders`.
- **Tanpa kolom baru di DB.** Penanda "sudah kirim" = hasil `updateMany`
  bersyarat (`status notIn [PAID, COMPLETED]`), jadi webhook + callback yang
  jalan bersamaan hanya menghasilkan **satu** email.
- Email dikirim lewat `after()` Next.js (tidak menahan respons) — SMTP Exim
  lambat ±25 detik, dan callback Midtrans tidak boleh ikut melambat.
  Kegagalan kirim **tidak pernah** merusak pembayaran (try/catch + log).
- Pengaturan grup **"Order"** di `/admin/profile`: `order.email.enabled`,
  `order.email.fromName`.
- Template: `orderConfirmationMail()` di `src/lib/mail/templates.ts`,
  inti pengiriman di `src/lib/order-notification.ts`.
- Cek isi email tanpa mengirim: `npm run preview:order-email`.

## OTP reset password

`/forgot-password` dua tahap: (1) kirim email → server mengirim kode OTP 6
angka; (2) masukkan kode + password baru.

- Route: `POST /api/auth/forgot-password` (kirim kode),
  `POST /api/auth/reset-password` (verifikasi + ganti password).
- Kode berlaku **5 menit** (`auth.otp.expiryMinutes`) dan maksimal 5 percobaan
  (`auth.otp.maxAttempts`) — keduanya diatur dari `/admin/profile` grup
  "Autentikasi".
- Yang disimpan di `PasswordResetToken` hanya **hash** kode (sha256 +
  `AUTH_SECRET`), bukan kode-nya. Token lama dibuang saat kode baru dibuat,
  dan token dihapus setelah dipakai.
- Balasan `/api/auth/forgot-password` selalu sama untuk email terdaftar
  maupun tidak — supaya halaman ini tidak bisa dipakai menebak email yang
  punya akun.

## Uji coba email

Uji ke server sungguhan (butuh ~25 detik per email karena salam Exim lambat):

```bash
npm run test:newsletter   # subscribe + broadcast + OTP ke mailbox sungguhan
npm run test:otp          # alur reset password lewat HTTP (butuh dev server)
npm run db:check:smtp     # isi pengaturan SMTP di DB (tanpa menampilkan password)
npm run smtp:probe        # cek koneksi TLS + banner + sertifikat server SMTP
```

Kalau server SMTP produksi tidak bisa dijangkau, pakai SMTP sink lokal:

```bash
node scripts/smtp-sink.mjs 1025   # mencatat email ke /tmp/mailsink/outbox.jsonl
SMOKE_USE_OVERRIDE=1 npx tsx scripts/newsletter-smoke.ts   # pakai sink lokal
```

`SMTP_*` di `.env` dipakai kalau host/port di DB kosong.

## Dua area terpisah: admin vs pembeli

- **Area admin (`/admin`)** — back-office untuk mengelola konten: buku, kategori, tab konten, dokumentasi, TikTok, order, user, dan profil perusahaan. Guard: `src/proxy.ts` (lapis 1, JWT) + `requireAdmin()` (lapis 2, cek role ke DB).
- **Area pembeli (`/account`)** — untuk user yang login biasa: Pustaka Saya (buku yang sudah dibeli), Riwayat Order, dan Profil. Guard: `src/proxy.ts` mensyaratkan sesi (role apa pun), `requireUser()` memverifikasi user masih aktif.
- Setelah sign-in, pembeli diarahkan ke `/account` dan admin ke `/admin`
  (`src/components/auth/LoginForm.tsx`), kecuali ada `?callbackUrl=` eksplisit.

### Guard area privat: jangan melempar error di dalam `<Suspense>`

Layout admin (`src/app/admin/layout.tsx`) dan layout pembeli
(`src/app/account/layout.tsx`) membungkus seluruh shell + guard di dalam
`<Suspense>` (wajib, karena `cacheComponents` aktif dan guard membaca cookie).

**Di dalam boundary itu jangan pernah melempar error** — bukan `notFound()`,
bukan `throw`. Lemparan apa pun membuat route gagal dirender:

- status HTTP jadi **200** dengan shell kosong (halaman 404 tidak pernah
  terkirim), dan
- validasi "instant" (eksperimental Next.js) gagal → muncul di console dev:

  ```
  Route "/admin": Could not validate `instant` because the target segment
  was prevented from rendering, likely due to the following error.
  ```

Pakai `redirect()` saja (Next memperlakukannya sebagai navigasi, bukan error).
Karena itu guard memakai `resolveAdminAccess()` (`src/lib/admin/require-admin.ts`)
yang membedakan empat kondisi:

| Status | Arti | Tindakan |
| --- | --- | --- |
| `anonymous` | tidak ada sesi | `redirect("/login?callbackUrl=/admin")` |
| `forbidden` | user ada, role bukan ADMIN | `redirect("/account")` |
| `stale` | sesi menunjuk user yang sudah tidak ada di DB (mis. setelah `db:reset`) | `redirect("/login")` — **tanpa** `callbackUrl`, supaya tidak berputar antara `/login` dan `/admin` |
| `admin` | user ada, role ADMIN | render shell admin |

Sesi basi ini sering muncul setelah `npm run db:reset` — id admin di-seed
ulang, jadi JWT di browser menunjuk user yang sudah tidak ada. Gejalanya:
`/admin` tidak bisa dibuka dan console dev penuh error "instant". Solusinya:
logout lalu login ulang.

Kedua layout juga meng-export
`export const instant = { unstable_disableValidation: true }` supaya validasi
"instant" tidak dijalankan untuk area privat ini (area ini sepenuhnya dinamis,
tidak ada gunanya diuji "instan"). Route publik tetap divalidasi.

### Pustaka pembeli harus lengkap

`getLibrary()` (`src/lib/library.ts`) mengembalikan **semua** buku yang
relevan dengan user — tidak ada yang disembunyikan:

- semua item order apa pun statusnya (PAID/SHIPPED/PENDING/CANCELLED), digabung
  per buku jadi satu kartu + riwayat pembelanjaannya;
- buku gratis yang belum pernah dibeli (dan belum diarsipkan).

Status `SHIPPED` **memberi hak akses** — artinya sudah dibayar lalu dikirim.
Hanya PENDING (belum dibayar) dan CANCELLED yang belum memberi akses.
`ACCESS_STATUSES` di `src/lib/library.ts` adalah satu sumber kebenaran untuk
aturan ini; `canAccessBook()` memakainya untuk `/api/read` dan `/api/download`.

### Hak akses & larangan membeli ulang

Dua aturan yang ditegakkan **di server** (bukan hanya di UI):

1. **Buku yang sudah dibeli tidak bisa dibeli lagi.**
   - `POST /api/checkout` → `alreadyOwned: true` + arahkan ke `/account`.
   - `POST /api/cart` → status `owned` (ditolak, tidak ditambahkan).
   - `POST /api/cart/checkout` → item yang sudah dimiliki dibuang dari
     keranjang dan dilewati.
   - Kalau masih ada order **PENDING** untuk buku yang sama → `409`, supaya
     tidak ada pembayaran dobel.
2. **User yang belum beli tidak boleh preview/unduh lewat API.**
   - `GET /api/read/<bookId>` dan `GET /api/download/<bookId>` → `403`
     ("Buku ini belum Anda beli") kalau tidak punya order lunas.
   - Tanpa sesi → `401`.

**Buku gratis tidak otomatis bisa diakses.** Ia harus diklaim dulu:
`POST /api/checkout` membuat order `PAID` (gratis, tanpa gateway), baru
`/api/read` boleh melayani filenya. Klaim kedua → `alreadyOwned` (tidak ada
order baru). Buku gratis juga tidak boleh masuk keranjang (status `free`) —
mengunduh langsung dari halaman buku.

Ownership di tampilan (katalog, beranda, pustaka, keranjang):

- `getOwnedBookIds(userId)` → daftar id buku yang sudah dimiliki.
- `GET /api/library/owned` → endpoint untuk komponen client.
- `OwnedBooksProvider` (client) mengambil daftar itu sekali per halaman;
  `OwnedBookActions` menggantinya baris tombol "Beli/Keranjang" dengan
  "Baca" + "Pustaka", dan `OwnedBadge` memunculkan badge "Dimiliki".
  Pengecekan dilakukan di client supaya halaman publik tetap bisa di-cache
  (halaman katalog/beranda tidak membaca cookie di Server Component).

Uji otomatis: `npm run test:book-access` (18 pemeriksaan; butuh dev server
jalan di `http://localhost:3000`).

### Katalog publik & tab yang bisa diklik

URL katalog memakai **path**, bukan query string, dan detail buku hidup
**di bawah tabnya**:

| URL | Isi |
| --- | --- |
| `/books` | katalog semua buku |
| `/books/<slug-tab>` | katalog per tab (mis. `/books/berita-terkini`) |
| `/books/category/<slug>` | katalog per kategori (mis. `/books/category/biografi`) |
| `/books/<slug-tab>/<slug-buku>` | detail buku (metadata lengkap, tombol Baca/Unduh bila pemili, CTA Beli bila belum login) |

Route: `src/app/books/[tab]/page.tsx` (katalog tab),
`src/app/books/[tab]/[slug]/page.tsx` (detail buku),
`src/app/books/category/[slug]/page.tsx` (katalog kategori).
Kategori memakai prefiks `/books/category/` karena ada tab dan kategori yang
namanya sama ("blog", "e-book").

Tampilan katalog dipakai bersama oleh ketiga route lewat
`src/components/books/CatalogView.tsx` (server component) dan detail buku
dipindah ke `src/components/books/BookDetailView.tsx`. Paginasi tetap memakai
query `?page=` & `?per=` (aturan pagination proyek).

Tautan kartu buku selalu menyertakan tabnya — `BookCard` memakai field
`tabSlug` (opsional) untuk membentuk `/books/<tab>/<slug>`; kalau `tabSlug`
kosong, jatuh ke `/books/<slug>`.

URL lama ditangani:

- `/books?tab=…` dan `/books?kategori=…` → di-redirect (307) oleh
  `src/proxy.ts` ke path barunya (query `page`/`per` tetap dibawa).
- `/books/<slug-buku>` (detail buku versi lama) → pengalihan dari sisi klien
  (`src/components/books/RedirectTo.tsx`) ke `/books/<tab>/<slug-buku>`.
  **`redirect()` server tidak bisa dipakai di sini** karena halamannya sudah
  mulai di-stream (dynamic API dibaca di dalam Suspense) — hasilnya 404,
  bukan 307.

- Baris tab di beranda **bisa diklik**: `CoursesBrowser` (client) menyaring
  buku sesuai tab yang dipilih, dan menampilkan empty state kalau tabnya belum
  ada buku. Tab & kategori dikelola di admin → **Tab Konten** (`/admin/tab`) dan
  **Kategori** (`/admin/category`); buku diberi tab lewat field "Tab Konten"
  di `/admin/book`.
- Kartu kategori di beranda dan tautan "Browse" di footer menuju katalog
  (`/books/category/<slug>` / `/books/<slug-tab>`).
- Facet "Kategori" & "Tab Konten" di sidebar menghitung **buku + video**:
  - Buku ikut masuk kategori kalau `Book.category` cocok atau slug tabnya
    sama dengan slug kategori (mis. kategori "e-book" ikut berisi isi tab
    "e-book"). Buku tanpa kategori ditandai otomatis lewat
    `npm run db:tag-categories` (skrip `scripts/tag-book-categories.ts`).
  - Video ikut dihitung: `SocialMedia` → kategori "Social Media" + tab
    konten terkait (atau tab bukunya, atau tab default platform);
    `TiktokPost` → kategori "#ViralForJustice" + tab "TikTok"
    (`src/lib/catalog-counts.ts`).
  - Afiliasi video ke buku (`SocialMedia.bookId`) **tidak** memengaruhi
    hitungan facet — ia hanya memunculkan video sebagai section "Video
    terkait" di halaman katalog & detail buku.
- Dua kategori punya tampilan sendiri (bukan katalog buku):
  `/books/category/social-media` → `SocialMediaCatalog`, dan
  `/books/category/viral-for-justice` → `TikTokCatalog` (curate video TikTok).
- Overlay nav di `Hero.tsx` memakai href aktif: Home `/`, Books `/books`,
  About `/about`, News & Views `/news-and-views`, Sign In `/login`,
  Join Us `/register`. Yang berubah hanya `href` — render gambar tidak
  disentuh.

### Fixture pembeli

`npx tsx scripts/buyer-library-fixture.ts create` membuat pembeli sementara
dengan order PAID/SHIPPED/PENDING/CANCELLED + buku gratis, untuk menguji
kelengkapan pustaka. Bersihkan dengan `... cleanup`.

CRUD admin generik: konfigurasi entitas ada di `src/lib/admin/entities.ts` (satu sumber kebenaran untuk label, kolom tabel, field form). Server action generik di `src/lib/admin/actions.ts` — nama model wajib ada di allowlist `ENTITY_MODELS`, jangan pakai string model dari URL.

## Pratinjau sebelum tayang (preview)

Admin bisa melihat tampilan final sebuah konten **sebelum** konten itu
tayang, lewat halaman publiknya + `?preview=1`:

| Entitas | URL pratinjau |
| --- | --- |
| Artikel (berita/blog/UMKM) | `/articles/<slug>?preview=1` |
| Buku (semua e-book) | `/books/e-book/<slug>?preview=1` |
| Dokumentasi | `/documentation/<slug>?preview=1` |
| Video media sosial | `/social/<id>?preview=1` |

- **Gerbang admin di server.** Isi yang belum tayang (`Article.published`,
  `Documentation.published`, `SocialMedia.published` = false) tetap 404 untuk
  pengunjung. Halaman pratinjau hanya dirender kalau pemintanya admin
  (`requireAdmin()` → `resolveAdminAccess()`, cek role ke DB). Aturan
  visibilitasnya satu sumber: `canRenderContent()` di `src/lib/preview.ts`.
- **`?preview=1` tidak membuat halaman publik.** Pengunjung yang kebetulan
  membuka URL pratinjau tetap melihat perilaku normal (tanpa banner pratinjau).
- **Tidak jadi URL duplikat**: canonical tetap URL publik tanpa query string,
  dan halaman pratinjau diberi `noindex` (`buildMetadata({ noIndex: true })`).
- Banner "Pratinjau" dirender di atas konten (`src/components/preview/PreviewBanner.tsx`)
  dengan tautan kembali ke form ubah di admin.
- Tautan "Pratinjau" di area admin dibuat dari `previewPathForEntity()`
  (`src/lib/admin/preview.ts`) — dipakai di form ubah (`EntityForm`).
- `?preview=1` ikut dibaca `generateMetadata`, jadi metadata halaman
  di-cache per (slug + status pratinjau) — bukan per query string.

## Pembayaran (Midtrans Snap)

Pembayaran e-book memakai **Midtrans Snap** (REST, tanpa SDK — `fetch` langsung
ke `app.sandbox.midtrans.com` / `app.midtrans.com`). Helper: `src/lib/midtrans.ts`.

### Konfigurasi: HANYA dari `.env`

Sumber kebenaran konfigurasi Midtrans adalah **environment variable** — bukan
database dan bukan form admin. Grup "Midtrans" di `/admin/profile` sudah
dihapus (bersama key `payment.midtrans.*` di `SiteSetting`).

| Env | Arti |
| --- | --- |
| `MIDTRANS_ENABLED` | `true` / `1` → pembayaran online aktif |
| `MIDTRANS_MODE` | `sandbox` (default) atau `production` |
| `MIDTRANS_SERVER_KEY` | Rahasia, hanya dipakai di server |
| `MIDTRANS_CLIENT_KEY` | Boleh tampil di browser |

`getMidtransConfig()` (`src/lib/midtrans.ts`) sinkron dan **tidak** query DB.
Kalau key ditolak Midtrans (HTTP 401 `Unauthorized`), berarti key di `.env`
salah/expired — bukan bug aplikasi. Server key tidak pernah dikirim ke browser.

Host/url dasar situs diambil dari `src/lib/site-url.ts` (`siteUrl()`): urutan
`SITE_URL` → `NEXT_PUBLIC_SITE_URL` → `AUTH_URL` → `http://localhost:3000`.

### Route

- `POST /api/checkout` — body `{ bookId }`. Membuat order `PENDING` (harga
  sudah IDR, pajak ikut sebagai item terpisah karena Midtrans mensyaratkan
  jumlah `item_details` = `gross_amount`), lalu membuat transaksi Snap dan
  mengembalikan `redirectUrl`. Buku gratis → order langsung `PAID` tanpa
  gateway. Sudah punya akses → `alreadyOwned`.
- `GET /api/payment/callback/[finish|cancel|error]` — **callback browser**
  dari Snap. Midtrans mengarahkan pembeli kembali ke sini dan menambah query
  param status. Query param **tidak dipercaya**: status diverifikasi ulang ke
  API Midtrans (server key), lalu order diarahkan ke
  `/account/orders/<id>?pembayaran=berhasil|menunggu|gagal`. Kalau Midtrans tidak
  bisa dihubungi, order dibiarkan `PENDING` (webhook yang menutupinya).
- `POST /api/webhook/midtrans` — **notifikasi server-to-server**. Body resmi
  Midtrans (JSON) berisi `order_id`, `status_code`, `gross_amount` (bertitik,
  mis. `"10000.00"`), `transaction_status`, `fraud_status`, dan
  **`signature_key`** — bukan `signature`. Signature =
  `sha512(order_id + status_code + gross_amount + serverKey)`, dihitung dari
  nilai yang **persis dikirim** (jangan dibulatkan). Signature salah → 403.
  Body diterima JSON **dan** form-encoded. Order tak dikenal → dibalas 200
  (supaya Midtrans tidak mengulang notifikasi). `GET` = health check.
  Best practice Midtrans: transaksi dianggap lunas hanya kalau
  `status_code` 200 **dan** `fraud_status` = `accept` — kalau `fraud_status`
  lain (`challenge`/`reject`), order dibiarkan `PENDING`.
- `GET /api/payment/status/[orderId]` — cek status ke Midtrans (dipakai
  polling di `/account/orders/[id]`). Order hanya boleh dicek pemiliknya atau admin.

### URL webhook

URL notifikasi Midtrans didaftarkan di **dashboard Midtrans → SETTINGS →
CONFIGURATION → "Payment Notification URL"** (bisa beberapa URL, pisahkan
dengan koma):

```
https://<domain-produksi>/api/webhook/midtrans
```

- Produksi: `https://arsippitaloka.com/api/webhook/midtrans`
- Lokal (tunnel ngrok): `https://<subdomain-ngrok>/api/webhook/midtrans` —
  tunnel harus hidup saat Midtrans mengirim notifikasi.

Domain produksi belum online → pakai ngrok. Saat uji lewat ngrok, set
`SITE_URL` ke URL tunnel juga: callback `callbacks.finish` dikirim ke browser
pembeli, dan URL yang lebih publik lebih aman kalau Midtrans memvalidasi
jangkauan URL.

Perilaku balasan webhook (aturan Midtrans): **2XX = sukses, tanpa retry**.
400/404 → retry 2×, 500 → retry 1×, 503 → retry 4×, kode lain → retry 5×.
Karena itu order yang tidak dikenal dibalas 200 (bukan 404) supaya Midtrans
tidak mengulang notifikasi tanpa henti.

### Uji bayar di sandbox

Kartu tes Midtrans sandbox (untuk bayar manual lewat halaman Snap):

| Nama | Nilai |
| --- | --- |
| Nomor kartu | `4811 1111 1111 1114` |
| CVV | `123` |
| Exp month | bulan apa saja, format `MM` |
| Exp year | tahun depan, format `YYYY` |
| OTP / 3DS | `112233` |

### Uji coba

```bash
npm run test:midtrans                    # checkout + Snap + webhook + pustaka
PUBLIC_URL=https://<ngrok> npm run test:midtrans   # webhook diuji via URL publik
npm run db:check:midtrans                # status konfigurasi (dari .env)
npm run db:check:midtrans -- --bersihkan # hapus sisa baris payment.midtrans.* di DB
npm run probe:midtrans                   # cek key diterima sandbox/production
npm run probe:midtrans:auth              # buktikan header Authorization = base64("ServerKey:")
```

Untuk membandingkan request yang kita kirim dengan sampel resmi Midtrans,
jalankan dev server dengan `MIDTRANS_DEBUG=1` — body request (tanpa server
key) ditulis ke `/tmp/midtrans-request.json` (ubah lokasi dengan
`MIDTRANS_DEBUG_FILE`).

### Uji alur penuh tanpa akun Midtrans (mock gateway)

`npm run test:midtrans:mock` menjalankan **seluruh alur pembayaran** di
lokal: mock gateway Midtrans (`scripts/midtrans-mock-gateway.ts`) +
dev server terpisah (port 3100, `NEXT_DIST_DIR=.next-mock`), lalu Checkout →
Snap → bayar → **webhook server-to-server** → finish callback → order PAID →
buku masuk Pustaka Saya.

- Mock hanya aktif lewat `MIDTRANS_SNAP_ENDPOINT` / `MIDTRANS_API_ENDPOINT`,
  dan **diabaikan saat `NODE_ENV=production`** (`src/lib/midtrans.ts` →
  `endpoints()`), jadi aplikasi yang ter-deploy tidak pernah mengirim
  transaksi ke host lain.
- `NEXT_DIST_DIR` (lihat `next.config.ts`) supaya dev server uji tidak
  bentrok dengan dev server utama.

### Simulasi pembayaran lewat browser (Playwright)

Playwright **tidak** jadi dependency proyek — hanya ada di cache npx, jadi
skripnya disalin ke direktori cache tersebut (wrapper sudah menguruskannya):

```bash
npm run test:midtrans:server   # nyalakan mock gateway + dev server uji (port 3100)
npm run test:midtrans:browser  # jalankan browser: daftar → login → Beli → bayar → Pustaka
```

`scripts/pw-payment-sim.mjs` menjalankan alur pembeli sungguhan di Chromium:
daftar akun → login → buka buku berbayar → klik **Beli** → halaman pembayaran
terbuka → bayar → kembali ke `/account/orders/<id>?pembayaran=berhasil` (banner
"Pembayaran berhasil diterima", status Lunas) → buku ada di Pustaka Saya.
Screenshot disimpan ke `/tmp/pitaloka-assets/pw-*.png`.

- `MODE=mock` (default) → memakai mock gateway lokal.
- `MODE=real` → memakai halaman Snap **Midtrans sungguhan** (kartu tes
  `4811 1111 1111 1114`, CVV `123`, OTP/3DS `112233`). Butuh server key yang
  valid — cek dulu dengan `npm run probe:midtrans`.
- Data uji dibersihkan dengan `npm run db:cleanup:test-users`.

`scripts/midtrans-smoke.ts` membuat pembeli sementara, login, checkout,
membuka halaman Snap, menguji callback, mengirim notifikasi webhook (JSON +
form-encoded) dengan signature sah dari server key milik sendiri, memastikan
signature salah ditolak, lalu memastikan order jadi lunas dan bukunya masuk
Pustaka Saya. Kalau Midtrans menolak pembuatan transaksi (mis. key belum
benar), skrip **tetap menguji sisi penerimaan** dengan order `PENDING` lokal.
Data uji dibersihkan di akhir.

## Petisi (konten buatan USER)

Berbeda dari konten lain di situs ini, petisi **dibuat oleh user biasa**, lalu
dikumpulkan tanda tangannya oleh user lain. Karena itu alurnya moderasi, bukan
CRUD admin biasa.

| Route | Isi |
| --- | --- |
| `/petitions` | Daftar petisi tayang: filter topik, cari, urut, paginasi 12/24/48 |
| `/petitions/new` | Wizard pembuatan 7 langkah (wajib login) |
| `/petitions/<slug>` | Halaman petisi: putih, **tanpa navbar**, header & footer mini |
| `/account/petitions` | "Petisi Saya" — status + catatan admin |
| `/admin/petitions` | Moderasi: tab Menunggu Tinjauan / Tayang / Dihapus |
| `/admin/petitions/<id>` | Ubah petisi (editor MS Word) + tabel tanda tangan |
| `POST /api/petitions` | Buat petisi (status selalu `ON_REVIEW`) |
| `POST /api/petitions/<slug>/sign` | Tanda tangan |
| `POST /api/uploads` | Unggah gambar/audio user → Supabase Storage |

### Wizard pembuatan (7 langkah)

`/petitions/new` merender `src/components/petition/PetitionWizard.tsx`, bukan
satu form panjang: satu langkah per layar, dan **semua field hidup di satu
state** supaya mundur-maju tidak menghapus isian.

- Nama & email diambil dari sesi dan read-only; identitas tidak bisa diubah
  sendiri.
- "Lanjut" nonaktif sampai field wajib langkah itu valid; "Kirim" nonaktif
  sampai pernyataan dicentang.
- Draft disimpan ke `localStorage` (`petisi-draft-v1`, termasuk nomor
  langkah) supaya tab yang tertutup tak sengaja bisa dilanjutkan. Centang
  pernyataan sengaja tidak ikut disimpan.
- Transisi antar langkah memakai fade keluar-masuk (`FADE_MS = 200`) dan
  otomatis dilewati saat `prefers-reduced-motion: reduce`.

### Bagikan petisi

`src/components/petition/PetitionShare.tsx` (client) menyediakan WhatsApp,
Telegram, Facebook, X, LinkedIn, email, dan tombol **Salin link** berikon.
Komponen ini **hanya dirender untuk petisi `PUBLISHED`**: di `/petitions/<slug>`
(halaman itu sendiri 404 sebelum disetujui) dan di kartu "Petisi Saya".
URL lengkap baru ditempel setelah mount (`useEffect`) supaya markup server
dan render klien pertama identik; tombol salin punya fallback
`document.execCommand("copy")` untuk konteks non-secure.

### Status & 404 yang sungguhan

`PetitionStatus` = `ON_REVIEW` | `PUBLISHED` | `DELETED` (soft delete,
bisa dipulihkan). Petisi baru **selalu** `ON_REVIEW`.

`/petitions/<slug>` **wajib membalas HTTP 404 sungguhan** untuk petisi yang
belum tayang. Supaya itu terjadi, pencarian barisnya ada di **luar**
`<Suspense>` lewat `getPublishedPetition()` yang ber-`"use cache"`, dan
route-nya mengekspor **`export const instant = false`**.

Itu satu-satunya pengecualian dari larangan `instant = false` di dokumen ini.
Alasannya: membaca `params` di luar boundary memblokir prerender, sedangkan
memindahkannya ke dalam boundary membuat `notFound()` menghasilkan **status
200** dengan halaman 404 (persis seperti `/articles/<slug>`). Kalau nanti ada
yang memindahkan lookup itu ke dalam `<Suspense>`, 404-nya diam-diam berubah
jadi 200.

Konsekuensinya: **petisi tidak punya `?preview=1`**. Mode pratinjau butuh
`auth()` di luar boundary dan akan merusak 404 di atas. Admin melihat hasil
akhir di `/admin/petitions/<id>`, yang merender sanitizer & komponen yang sama.

### Tanda tangan

- **sha256 itu hash, bukan enkripsi.** `signatureHash` adalah HMAC-SHA256
  (`src/lib/petition-signature.ts`) atas petisi + user + email + waktu +
  komentar + goresan, dengan kunci `AUTH_SECRET`. Tujuannya integritas
  (tidak bisa dipalsukan/diubah tanpa terdeteksi), bukan kerahasiaan.
- **`createdAt` ditulis EKSPLISIT** oleh server dengan nilai yang sama persis
  dengan yang dihash. Kalau dibiarkan `@default(now())`, nilainya beda
  milidetik dan **semua verifikasi hash akan melaporkan rusak**.
- **Satu user = satu tanda tangan per petisi**, dijamin
  `@@unique([petitionId, userId])`. `P2002` tetap dibalas **409** supaya dua
  permintaan paralel hanya menghasilkan satu baris.
- Baris tanda tangan **tidak pernah di-update** — tidak ada route PATCH/PUT.
- **Goresan tanda tangan disimpan di Supabase** (folder `signature/`,
  `putSignaturePng()` di `src/lib/storage/supabase-s3.ts`); kolom DB
  `signatureImage` menyimpan URL-nya, bukan data URL. Folder bisa diubah
  lewat `SUPABASE_S3_SIGNATURE_PREFIX` (default `signature`). Catatan: bucket
  `arsippitaloka` baca-publik, jadi URL goresan tidak rahasia — tapi halaman
  publik tetap tidak menampilkan goresan, hanya `/admin/petitions/<id>`.
- Komentar maks **150 grafem** (`Intl.Segmenter`, emoji dihitung 1).
  **Jangan pakai `maxLength` pada `<textarea>`** — atribut itu menghitung
  unit UTF-16 dan memotong emoji di tengah surrogate pair.
- Komentar adalah **teks biasa**, dirender `{comment}` (React meng-escape).
  Jangan `dangerouslySetInnerHTML`, dan jangan `sanitizeRichText()` — ia akan
  membuang tanda `<` yang user maksudkan sebagai teks.
- Komentar kasar **disembunyikan** (`isPublic = false`), bukan dihapus —
  menghapus barisnya akan mengubah jumlah tanda tangan.

### Angka tanda tangan

`formatSignatureCount()` di `src/lib/number-format.ts`: di bawah 1 juta
ditulis penuh (`"100"`, `"1.000"`, `"10.000"`), mulai 1 juta diringkas
(`"1,2 jt"`). `formatNumber`/`formatCompactNumber` pindah ke berkas itu dan
di-re-export oleh `src/lib/admin/report-format.ts`.

### Unggah media (Supabase S3)

`src/lib/storage/supabase-s3.ts` menandatangani PutObject dengan **AWS SigV4
yang ditulis sendiri** (`node:crypto` + `fetch`) — tanpa dependensi baru.
Helper URL publik dipisah ke `src/lib/storage/public-url.ts` supaya
`sanitize-html.ts` tidak ikut menarik `node:crypto`.

- Env: `SUPABASE_S3_ENDPOINT`, `_BUCKET`, `_REGION`, `_ACCESS_KEY`, `_SECRET_KEY`.
- URL publik: `https://<ref>.supabase.co/storage/v1/object/public/<bucket>/<key>`,
  ref diturunkan dari endpoint (jangan ditulis literal).
- Host Supabase **wajib** ada di `images.remotePatterns` (`next.config.ts`),
  kalau tidak `<Image>` melempar error runtime begitu ada petisi bersampul.
- **Batas audio 9 MB, bukan 20 MB.** `experimental.proxyClientMaxBodySize`
  (512 MB) hanya berlaku untuk route di bawah matcher `proxy.ts`;
  `/api/uploads` di luar matcher jadi batas body-nya default (±10 MB).
- Objek publik dilayani lewat CDN Cloudflare — objek yang baru dihapus masih
  dibalas 200 dari cache. Tambahkan query string untuk cache-bust saat
  memeriksa.
- `npm run probe:storage` menguji SigV4 + baca publik + hapus.

### Cache & invalidasi

- **`/petitions/<slug>` TIDAK di-cache.** Dulu `getPublishedPetition()` memakai
  `"use cache"` + `cacheTag("petisi")`, dan akibatnya: begitu ada pengunjung
  membuka slug yang belum tayang, hasil "tidak ditemukan" ikut tersimpan —
  setelah admin menyetujui, halaman publiknya **tetap 404** padahal status di
  admin sudah Tayang. Route-nya memang sudah blocking (`instant = false`),
  jadi satu query ber-indeks per permintaan adalah harga yang murah untuk
  status tayang yang selalu benar. Jangan tambahkan `"use cache"` di situ.
- Daftar `/petitions` dan sitemap tetap memakai tag `"petisi"`.
- **Server action** (`src/app/admin/petitions/actions.ts`) memakai `updateTag("petisi")`.
- **Route handler** (`/api/petitions`, `/sign`) **harus** memakai
  `revalidateTag("petisi", { expire: 0 })` — `updateTag()` hanya sah di
  Server Action dan melempar error di route handler.
- Sanitasi isi petisi dilakukan **di dalam** `getPublishedPetition()`:
  `isomorphic-dompurify` memanggil `new Date()`, nilai tidak stabil yang
  membuat Next.js menolak mem-prerender kalau dipanggil di luar cache.
  Karena itu `PetitionBody` menerima `safeHtml` yang **sudah** bersih.
- `getPublishedPetition()` diawali `await connection()`. Tautan ke halaman
  petisi ikut di-prefetch (`partialPrefetching`), dan prefetch itu tetap
  mencoba merender route — tanpa `connection()` dev overlay mencatat
  `unstable value new Date() while prerendering`. Jangan hapus panggilan
  itu; route ini sudah blocking, jadi tidak ada shell statis yang hilang.

### Hal lain yang mudah terlewat

- **`"petisi"` wajib ada di `ADMIN_PAGES` (`src/proxy.ts`)** — route admin
  petisi bukan entitas CRUD generik, jadi tanpa entri itu `/admin/petitions`
  di-redirect 307 ke `/admin`.
- `/petitions/new` masuk `config.matcher` dan diperlakukan sebagai area akun.
- `childActive()` di `AdminNav.tsx` kini membandingkan `platform`, `type`,
  **dan** `status` (`CHILD_PARAMS`). Sebelumnya hanya `platform`, sehingga
  tiga anak menu grup "Konten" menyala bersamaan.
- Ikon menu admin diambil dari map **tertutup** `ICONS` di `AdminNav.tsx` —
  nama yang tidak terdaftar merender menu tanpa ikon, tanpa error.
- Petisi **tidak** masuk `SITE_TABS` (itu khusus kanal `/books/<tab>`).
- Topik petisi = daftar statis `src/lib/petition-topics.ts`. Nilai dari form
  selalu dilewatkan `normalizePetitionTopic()` sebelum disimpan.
- `pruneEmpty()` tidak dipakai di jalur petisi; `savePetition()` menulis
  `null` eksplisit supaya `reviewNote` bisa dikosongkan.

### Uji coba

```bash
npm run test:petition:unit     # 21 pemeriksaan unit (tanpa dev server)
npm run test:petition          # 28 pemeriksaan lewat HTTP/API (butuh dev server :3000)
npm run test:petition:browser  # 47 pemeriksaan end-to-end di browser (Playwright)
npm run probe:storage          # SigV4 + unggah + baca publik + hapus
npm run db:cleanup:petition-e2e  # hapus sisa akun uji browser (prefiks pw-petisi-)
npx tsx scripts/petition-fixture.ts create|cleanup   # data contoh untuk cek tampilan
```

`scripts/petition-unit.ts` menguji murni logika (tanpa server): slug, hitung
grafem komentar, hash/validasi tanda tangan, topik, format jumlah, validasi
isi petisi, dan pembersih HTML.

**`scripts/pw-petition-e2e.mjs`** menjalankan alur lengkap lewat UI sungguhan:
daftar → masuk → buat petisi → admin setujui → publik 200 → tombol bagi
(6 platform + salin link) → gores kanvas → tanda tangan → animasi terima kasih
→ tolak + alasan → pulihkan → setujui lagi. Dijalankan lewat `scripts/pw-petition-e2e.sh` karena Playwright hanya
ada di cache npx (pola sama dengan `pw-payment-sim.sh`). Akun admin diambil
dari `.env`; data uji dibersihkan otomatis (`KEEP=1` untuk menyimpannya,
`HEADED=1` untuk melihat browsernya).

Empat jebakan yang membuat uji browser ini mudah flaky — semuanya sudah
ditangani di skripnya, jangan dihapus:

1. **Tunggu React hydrate sebelum mengisi form.** Tombol submit dirender
   `disabled` oleh server. Kalau form diisi sebelum hydrate, React mengambil
   alih DOM dan nilainya hilang; submit lalu berjalan NATIVE sehingga
   `email`/`password` berakhir di query string (`/login?email=…&password=…`)
   dan server menerima kredensial kosong — gejalanya mirip "sandi salah".
   Penandanya: properti `__reactFiber$…` pada elemen form.
2. **Jangan menunggu `[role="alert"]`** sebagai tanda login selesai: form
   login punya elemen alert KOSONG yang selalu ada, jadi `Promise.race`
   langsung menang dan navigasi berikutnya membatalkan POST login. Tunggu
   respons `POST /api/auth/callback/credentials`.
3. **Gulirkan elemen ke viewport sebelum memakai `page.mouse`** — koordinat
   mouse relatif terhadap viewport, jadi kanvas tanda tangan yang masih di
   bawah layar akan "digores" di tempat kosong.
4. **Jangan percaya isian form masih utuh saat tombol diklik.** Next dev
   kadang mengirim full reload HMR (`reloadPage — "HMR hash mismatch"`)
   tepat setelah sebuah route baru selesai dikompilasi. Reload itu
   mengosongkan field dan memasang ulang handler React; Playwright menunggu
   tombol kembali enabled, mengklik dokumen BARU yang masih kosong, dan
   browser mengirim form tanpa kredensial (respons 200, tanpa cookie sesi,
   tanpa pesan error — terlihat seperti sandi salah). `isiHinggaUtuh()`
   mengisi field lalu membaca ulang nilainya dari DOM dan mengulang kalau
   terhapus; `masuk()`/`daftar()` mengulang seluruh langkah bila tidak ada
   `POST /api/auth/callback/credentials`. Jangan diganti dengan `fill()`
   sekali lalu `click()`.

Server action admin di dev bisa butuh **>20 detik**, jadi pemeriksaan setelah
klik menunggu teks flash-nya muncul, bukan timer tetap.

`scripts/petition-smoke.ts` sadar-cache: tiap keadaan diuji memakai petisi
dengan slug yang **belum pernah diambil**, supaya yang diukur adalah aturan
visibilitas, bukan perilaku cache. Tiga pemeriksaan terakhirnya menguji
**satu akun = satu perangkat**: login kedua mencabut sesi pertama, sesi
terbaru tetap sah, dan cookie sesi lama ditolak `401` oleh `POST /api/petitions`.

## Konvensi URL (bahasa Inggris)

Segmen route memakai bahasa Inggris, huruf kecil, kebab-case, kata benda
jamak untuk koleksi. Pemetaannya:

| Sekarang | Dulu |
| --- | --- |
| `/books`, `/books/[tab]`, `/books/[tab]/[slug]`, `/books/category/[slug]` | `/buku`, `/buku/kategori/…` |
| `/articles/[slug]`, `/documentation/[slug]` | `/artikel`, `/dokumentasi` |
| `/social`, `/search`, `/cart`, `/contact` | `/sosmed`, `/cari`, `/keranjang`, `/kontak` |
| `/petitions`, `/petitions/new`, `/petitions/[slug]` | `/petisi`, `/petisi/buat` |
| `/account`, `/account/orders`, `/account/petitions`, `/account/profile` | `/akun`, `/akun/petisi`, `/akun/profil` |
| `/admin/account`, `/admin/petitions`, `/api/petitions/…` | `/admin/akun`, `/admin/petisi`, `/api/petisi/…` |

- URL lama **tetap hidup**: `LEGACY_REDIRECTS` di `next.config.ts` mengalihkan
  semuanya dengan **308** (method + query ikut, jadi `POST` ke API lama tetap
  sampai). Jangan dihapus — tautan lama ada di email terkirim, indeks mesin
  pencari, dan bookmark. Aturan yang lebih spesifik harus di atas yang umum.
- `src/proxy.ts`: `ADMIN_PAGES` memakai `account` dan `petitions`;
  `config.matcher` memakai path baru.
- **Bukan bagian rename** (data/slug, bukan route): slug kanal di `SITE_TABS`
  (`berita-terkini`, `e-book`, `dokumentasi`), nilai query
  (`?pembayaran=berhasil`), tag cache `"petisi"`, dan copy UI. Jangan
  disamakan dengan segmen route.
- Pola 404 sungguhan tetap berlaku untuk `/petitions/<slug>` (lihat bagian
  Petisi) — pindah folder tidak mengubahnya.

## Keamanan (hardening)

Semua lapisan di bawah dites oleh `npm run test:security:unit` (murni, tanpa
server), `npm run test:password:unit`, dan `npm run test:security` (HTTP, butuh
dev server).

- **Header** (`next.config.ts` → `SECURITY_HEADERS`): CSP, `X-Frame-Options: DENY`,
  `nosniff`, `Referrer-Policy`, `Permissions-Policy`, CORP, HSTS (produksi).
  CSP **menegakkan**: `object-src 'none'`, `base-uri/form-action 'self'`,
  `frame-ancestors 'none'`, `frame-src` hanya YouTube/TikTok, `img-src` hanya
  Supabase/ytimg/negara.co.id. **Kompromi:** `script-src` masih `'unsafe-inline'`
  (Next menyisipkan skrip inline; halaman statis tidak bisa pakai nonce). Langkah
  lanjut: hash/SRI atau nonce lewat proxy. Tambah sumber eksternal baru →
  daftarkan di `contentSecurityPolicy()`, jangan melonggarkan `default-src`.
- **Rate limit** (`src/lib/rate-limit.ts`, tabel `RateLimit`): `limitRequest()` /
  `rateLimit()`, fixed-window atomik (`INSERT … ON CONFLICT`). Terpasang di
  register, forgot/reset-password (per IP + per email lintas IP), contact,
  newsletter, login-diagnostic, uploads, checkout, tanda tangan petisi. Gagal
  **terbuka** bila DB bermasalah (dicatat). Balasan 429 + `Retry-After`.
- **login-diagnostic** dibatasi 5/15 menit per email lintas IP + 20/15 menit per IP,
  dan menjawab generik (401) saat batas habis — jangan dijadikan 429 (membocorkan
  keberadaan akun). Tanpa batas ini ia jadi oracle tebak-password yang melewati lockout.
- **Sanitizer rich-text** (`sanitize-html.ts`): `style` difilter ke `text-align`/
  `width`/`min-width` saja; `<img>` hanya dari Supabase/`/uploads`/raster data URI
  (bukan SVG); iframe hanya `https` YouTube `/embed/<id>` + `sandbox`; `target`
  memaksa `rel="noopener noreferrer nofollow ugc"`. Semua `dangerouslySetInnerHTML`
  WAJIB lewat `sanitizeRichText()`.
- **Upload**: jenis berkas ditentukan dari **isi** (`src/lib/storage/sniff.ts`),
  bukan `file.type` klien; ekstensi & Content-Type tersimpan berasal dari hasil deteksi.
- **callbackUrl** (`src/lib/callback-url.ts`): menolak `//`, `\`, karakter kontrol,
  lalu verifikasi ulang via `URL`. Satu implementasi — `requireUser()` memakainya.
- **e-book `fileUrl`** (`resolveBookFile`): path lokal harus tetap di dalam root,
  tautan eksternal hanya HTTPS. **TikTok**: `pickTikTokUrl()` (parse `URL` +
  allow-list host + cek host akhir setelah redirect) — jangan kembali ke regex `/tiktok\.com/`.
- **Password**: scrypt `N=2^15, r=8, p=3` (setara OWASP, memori 32 MiB); hash lama
  tetap valid dan di-upgrade saat login berhasil (`passwordNeedsRehash`).
  Signature webhook Midtrans dibandingkan dengan `timingSafeEqual`.

## Infinite scroll (halaman publik & area pembeli)

Semua daftar data di halaman **publik** dan **area pembeli** (`/account`) memakai
infinite scroll, **bukan** tombol paginasi: 5 item pertama dirender server,
lalu tiap scroll memuat 5 lagi (`INFINITE_PAGE_SIZE` di
`src/lib/pagination.ts`).

- Komponen: `src/components/InfiniteList.tsx` (client). `IntersectionObserver`
  **plus** cek posisi saat event scroll — IO saja tidak terpicu kalau
  pengguna melompati sentinel (tombol End / scroll cepat). Ada tombol
  "Muat lagi" sebagai cadangan.
- Muat-berikutnya = **server action yang mengembalikan kartu yang sudah
  dirender** (`{ items, count }`), jadi komponen kartu dipakai ulang apa
  adanya. Action ada di `src/components/{books,petition,account,infinite}/load-more.tsx`.
- Query untuk render awal & muat-berikutnya **satu sumber** (`findCatalogBooks`,
  `findPetitions`, `findArticles`, `findSocialPosts`, `findTiktokPosts`,
  `findDocs`, `findUserOrders`, `findMyPetitions`, `findPublicSignatures`,
  `filterLibrary`) dengan `id` sebagai pemecah seri supaya offset stabil.
- Argumen action datang dari klien → **selalu divalidasi** (daftar tertutup,
  `parseOffset`). Action area pembeli mengambil user dari **sesi**, bukan
  argumen, dan menolak akun nonaktif. `loadMoreSignatures` hanya melayani
  petisi `PUBLISHED`.
- Ganti filter → beri `key` baru pada `InfiniteList` supaya mulai dari awal.
- Tab beranda (`CoursesBrowser`) memotong data yang sudah dikirim server per
  5 (beranda tetap statis); daftar lengkap lewat "View More".

## Pagination (admin)

Setiap tabel/list di area **admin** wajib memakai komponen
`src/components/Pagination.tsx` (query `?page=` dan `?per=`). Ukuran baris per
halaman: **5, 10, 25, 50** (default 10, minimal 5 — nilai lain diabaikan).
Helper parsing ada di `src/lib/pagination.ts` (`parsePage`, `parsePerPage`,
`clampPage`).

Paginasi dilakukan di server (Prisma `skip`/`take` + `count`), bukan di client.
Halaman yang sudah punya filter harus meneruskan filter itu ke `Pagination`
lewat prop `params` supaya tidak hilang saat pindah halaman. Baris yang sedang
diedit diambil terpisah dengan `findUnique` — bukan dari daftar baris halaman
sekarang — supaya edit tetap jalan walau barisnya ada di halaman lain.

Prisma `orderBy` menerima `{ field, dir }`, bukan `{ [field]: dir }` — ubah dulu sebelum meneruskan ke Prisma.

Hak akses file e-book (`/api/download/[bookId]`, `/api/read/[bookId]`): user harus punya order berstatus **PAID/SHIPPED/COMPLETED** untuk buku tersebut — tidak ada pengecualian untuk buku gratis (harus diklaim dulu, lihat "Hak akses & larangan membeli ulang"). File e-book hasil upload disimpan di `storage/private/` (di luar `public/`) supaya tidak bisa diakses langsung lewat URL — hanya lewat route di atas.

## CRUD admin generik

Definisi entitas ada di `src/lib/admin/entities.ts` — satu sumber kebenaran
label, kolom tabel, dan field form. Field bertipe khusus:

- `icon` — picker lucide-react (`src/components/admin/IconPicker.tsx`). Nilai
  disimpan PascalCase (mis. `BookOpen`). Resolusi nama ikon pakai
  `resolveIconName` di `src/lib/icon.ts`; nama kanonik lucide memakai
  kebab-case dan **bisa mengandung angka** (`building-2`), jadi konversi
  Pascal→kebab wajib memecah angka (`Building2` → `building-2`).
- `category` — kartu kategori + ikon (`src/components/admin/CategoryPicker.tsx`).
- `tiktok` — textarea + preview iframe (`src/components/admin/TikTokField.tsx`).

Field `slugFrom` diisi otomatis dari field sumber (live saat mengetik) dan
dibuat unik di server (`src/lib/admin/actions.ts` → `slugTaken`, suffix `-2`,
`-3`). Field `auto`/`autoFrom` terisi dari file yang diunggah: `format`,
`size`, `words`, `pages` (parser PDF tanpa dependency: `src/lib/pdf-meta.ts`).

Kolom yang **wajib di DB** harus punya `defaultValue` di definisi field,
dan `pruneEmpty` membuang nilai `null` supaya kolom wajib tidak gagal
disimpan. Contoh: `Category.order`, `ContentTab.order`, `Book.readCount`
wajib `defaultValue: 0`.

## Konten halaman utama dari konfigurasi admin

Teks/konten beranda (judul section, tombol, paragraf #ViralForJustice, isi
footer, dan lain-lain) **bukan hardcoded** — diambil dari tabel `SiteSetting`
lewat `getSettings()` di `src/lib/site-settings.ts`.

- Nilai bawaan ada di `src/lib/site-settings-defaults.ts` (sengaja tanpa
  import `next/cache`/Prisma supaya bisa dipakai `prisma/seed.ts` juga).
  Kalau nilai di DB kosong, halaman publik memakai nilai bawaan.
- Tambah key baru → tambahkan **di `DEFAULT_SETTINGS` sekaligus di
  `SETTINGS_SCHEMA`** (form admin membaca `SETTINGS_SCHEMA`).
- Setelah simpan di admin, `updateTag("content")` meng-invalidate cache →
  beranda langsung ikut berubah.
- Katalog ikon lucide hanya boleh dimuat di client. Resolusi nama ikon
  (`Building2` → `building-2`) ada di `src/components/icons/CatalogIcon.tsx`
  (komponen client). `src/lib/icon.ts` hanya berisi helper string, aman
  dipakai di Server Component.

## Video TikTok di beranda

Section `#ViralForJustice` (`src/components/home/ViralForJustice.tsx`) memuat
maksimal **3** video TikTok dari tabel `TiktokPost`:

- hanya baris `published = true`, urut `order` lalu `createdAt` terbaru;
- tiap slot menampilkan `<iframe src="https://www.tiktok.com/embed/v2/{videoId}">`
  + overlay caption (judul/author) yang menuju `https://www.tiktok.com/@i/video/{videoId}`;
- slot yang tidak terisi memakai poster `home.viral.image` dari SiteSetting.

Peng administeringannya lewat `/admin/tiktok` (CRUD generik, entitas `tiktok`).
Admin cukup menempelkan share link atau kode embed; `videoId`, `judul`, dan
`author` diambil otomatis (`src/lib/tiktok-oembed.ts` → `checkTikTokVideo`).
`TiktokPost` **tidak di-seed** — id video asli milik Pitaloka.

Pengecekan keberadaan video bersifat *best effort*: TikTok sering membatasi
akses (balasan 5xx / halaman shell), jadi statusnya bisa `unknown` — posting
tetap disimpan dan admin diberi tahu videonya belum bisa dicek. Hanya status
`notfound` (TikTok jelas menyatakan video tidak ada) yang ditolak.

Tambahan: field boolean pada CRUD admin generik harus dibaca dengan
`formData.getAll()` — memakai `get()` selalu mengembalikan hidden `"0"` dan
checkbox jadi selalu tersimpan `false`.

## SEO

Semua halaman publik punya metadata + structured data. Satu sumber
kebenarannya: **`src/lib/seo.ts`**.

| Berkas | Isi |
| --- | --- |
| `src/lib/seo.ts` | `buildMetadata()`, `absoluteUrl()`, `metaDescription()`, `breadcrumbJsonLd()`, `organizationJsonLd()`, `websiteJsonLd()` |
| `src/components/seo/JsonLd.tsx` | Komponen server `<JsonLd data={…} />` (JSON di-escape) |
| `src/components/seo/SiteJsonLd.tsx` | JSON-LD `Organization` + `WebSite` (SearchAction) — dipasang di root layout |
| `src/app/sitemap.ts` | Sitemap XML dinamis (beranda, katalog, kanal, kategori, buku, artikel, dokumentasi, media sosial) |
| `src/app/robots.ts` | robots.txt (area privat & auth ditutup; sitemap didaftarkan) |

Aturan wajib:

- **Judul halaman TIDAK memuat nama situs** — root layout memakai
  `title.template` (`"%s — Arsip Pitaloka"`). Menulis nama situs lagi akan
  jadi dobel ("… — Arsip Pitaloka — Arsip Pitaloka").
- **Canonical** selalu absolut (`absoluteUrl(path)`) dan **tanpa query
  string** — filter/paginasi katalog tidak boleh jadi URL terpisah.
- **Halaman auth, `/search`, dan 404** → `noIndex: true`.
- **`generateMetadata` untuk halaman dinamis** memakai pola `"use cache"`
  (params-driven) — lihat `src/app/social/[id]/page.tsx`. Halaman yang
  membaca cookie/searchParams **tidak** boleh memakai `"use cache"`.
- **JSON-LD per jenis konten**: `Book` (detail buku), `Article` (artikel &
  dokumentasi), `VideoObject` (media sosial), `CollectionPage` + `ItemList`
  (katalog/beranda), `AboutPage`, `ContactPage`, `BreadcrumbList` (semua
  halaman detail).
- **Pengecekan kepemilikan di UI tetap client-side** (lihat bagian "Hak
  akses & larangan membeli ulang") supaya halaman publik tetap bisa
  di-cache.

Perubahan metadata harus tetap lolos: `./node_modules/.bin/tsc --noEmit`
dan `npm run build`.

## Tailwind v4

Token tema didefinisikan di `src/app/globals.css` (`:root` + `@theme inline`). Hati-hati tabrakan nama dengan utilitas bawaan — token bernama `cover` menghasilkan `bg-cover` yang bentrok dengan `background-size: cover`. Itu sebabnya token warna sampul bernama `bookcover`, dan kartu buku memakai nilai literal `bg-[#3d2b2e]`.

Warna kunci: maroon `#561a1a`, maroon gelap `#3a1012`, sampul buku `#3d2b2e`.

## Layout mobile (penting)

- Mobile-first, gutter 16px (`px-4`), tanpa scroll horizontal di halaman mana pun.
- Target tap ≥ 44px (`h-11`/`min-h-11`) untuk ikon header, chip filter, tombol
  paginasi; tombol aksi kartu tetap `h-9`. Tautan inline di dalam kalimat dikecualikan.
- Header HP: ikon cari/keranjang/akun/hamburger; menu panel menampilkan tautan
  utama + kanal (`SITE_TABS`) + aksi auth, bisa ditutup dengan Escape.
- Tab beranda bisa digulir ke samping di HP; grid kartu 1 kolom (HP) → 2 → 3.
- Footer 2 kolom di HP (Browse + Platform berdampingan).

## Tombol di dalam kartu (sejajar & rapi)

Semua tombol aksi di dalam satu kartu harus **sejajar**: satu baris, tinggi
sama, menempel di dasar kartu.

- **Tinggi tetap `h-9`** (36px) untuk semua tombol aksi kartu: `AddToCartButton`,
  `BuyButton`, `FreeDownloadButton`, "Lihat Detail", "Baca selengkapnya →",
  "Lihat di TikTok", "Lihat buku", "Detail".
- **Tiap komponen tombol menerima `className` (untuk `<button>`) dan
  `wrapperClassName` (untuk pembungkus)**. Kartu mengatur lebar lewat
  `wrapperClassName="min-w-0 flex-1"` + `className="w-full"` — label di dalam
  `<span className="truncate">`, jadi teks panjang tidak memaksa tombol melebar.
- **Pembungkus konsisten**: `AddToCartButton` dibungkus `<div>`, jadi
  `BuyButton`/`FreeDownloadButton` juga harus dibungkus `<div>` — kalau tidak,
  tinggi baris tidak seragam.
- **Kartu sempit (2 kolom, ~173px di 390px)** — `ProductCard` memakai
  `AddToCartButton iconOnly` (ikon saja, `w-9`, ada `title`/`aria-label`)
  + `BuyButton label="Beli"` lebar penuh. Label "Keranjang" tidak muat di
  lebar segitu dan sempat membuat tombol terbelah ke dua baris.
- **Label tombol tidak boleh berubah panjang** (mis. "Keranjang" →
  "✓ Ditambahkan"): pakai label pendek supaya lebar tombol tidak meloncat.
- **Kartu wajib `flex h-full flex-col`** dengan badan `flex flex-1 flex-col`,
  dan baris harga/aksi memakai `mt-auto` — supaya tinggi antar-kartu sama dan
  tombol antar-kartu pada satu baris grid tidak bergeser.
- **Harga buku gratis** ditampilkan sebagai "Gratis", bukan `Rp0`.

Verifikasialignment cukup dengan mengukur `getBoundingClientRect()` tiap
tombol dalam satu kartu: `top` dan `height` harus sama.

## Verifikasi visual

Hook `rtk` di lingkungan ini rusak (`rtk: No such file or directory`), jadi panggil binary lokal langsung: `./node_modules/.bin/prisma`, `./node_modules/.bin/tsc`.

Screenshot halaman penuh pakai Playwright. Playwright **tidak** terpasang sebagai dependency proyek — hanya ada di cache npx, jadi script harus dijalankan dari dalam direktori cache itu (Node me-resolve `node_modules` dari lokasi script):

```bash
PW=$(find ~/.npm/_npx -maxdepth 4 -type d -name playwright | head -1)/../..
cp /tmp/pitaloka-assets/shot.mjs "$PW/shot.mjs"
(cd "$PW" && node shot.mjs http://localhost:3000)
rm -f "$PW/shot.mjs"
```

Script `shot.mjs` (viewport 1440×900, `fullPage: true`; set semua `.reveal` ke `data-visible="true"` dan ubah `img[loading=lazy]` jadi eager sebelum screenshot, jangan menggulir — menggulir memicu infinite scroll memuat semuanya) menulis hasil ke `/tmp/pitaloka-assets/fullpage.png`. Kalau browser-nya belum ada, install versi yang cocok dari dalam direktori itu: `node node_modules/playwright-core/cli.js install chromium-headless-shell`.

Build bisa gagal dengan `Module not found: @vercel/turbopack-next/internal/font/google/font` setelah banyak rebuild beruntun — itu rate-limit unduhan Google Fonts, bukan bug kode. Tunggu sebentar lalu build ulang.

Patokan tinggi halaman beranda sudah usang (layout dirombak). Ukur ulang dengan skrip screenshot bila perlu pembanding; jangan memakai angka lama.

## Setelah mengubah UI

1. `./node_modules/.bin/tsc --noEmit`
2. `npm run build`
3. Restart dev bersih, screenshot 390px & 1440px — pastikan satu header, tanpa
   overflow-x, ring fokus terlihat. Jika dev menampilkan `Element type is
   invalid … undefined` padahal kode benar, itu cache Turbopack basi (setelah
   banyak perubahan beruntun): `pkill -f "next dev"; rm -rf .next; npm run dev`.
4. Cek log dev server bersih dari warning (`sizes` pada `<Image fill>`, dll.)
5. `npm run test:security:unit` dan `npm run test:security`

## Database

DB dev = PostgreSQL 16 di Docker, container `postgres-local`, **host port 5433** →
container 5432. Database: `riekeu_dyah_pitaloka_dev`, user `postgres`, password `postgres`.

```bash
docker ps                       # pastikan postgres-local jalan
./node_modules/.bin/prisma migrate dev   # apply migration
./node_modules/.bin/prisma db seed       # isi data + admin
npm run db:seed:admin           # seed/reset akun admin saja (idempotent)
npm run db:check                # tampilkan user + verifikasi hash password admin
npm run db:sample-book          # pasang file contoh ke seed-book-0 (unduh/baca)
npm run test:login-admin        # uji login admin lewat HTTP (csrf → callback → /admin)
```

Penting: **password admin harus selalu sinkron dengan `ADMIN_PASSWORD` di `.env`**.
Kalau hash di DB tidak cocok dengan `.env`, login gagal dengan `CredentialsSignin`
(lihat `scripts/check-db.ts` → bagian "UJI LOGIN ADMIN"). Perbaikan:
`npm run db:seed:admin` (membaca `.env`) — atau `npm run db:seed:admin -- --password=...`
kalau ingin password lain (perintah ini menimpa isi `.env`, jadi samakan keduanya).

`prisma/seed-admin.ts` membuat atau memperbarui satu akun ADMIN tanpa menyentuh
data lain. Urutan nilai: argumen CLI (`--email`, `--password`, `--name`,
`--keep-password`) → env `ADMIN_EMAIL`/`ADMIN_PASSWORD`. Password di-reset hashed
baru (format `scrypt$N$r$p$salt$hash`) kecuali `--keep-password` dipakai.

Kredensial di `.env` (gitignored). Salinan tanpa nilai rahasia di `.env.example` (di-commit).

`prisma migrate dev`, `prisma db seed`, dan `prisma db push` menghapus/menulis data.
DB ini **milik sendiri** (bukan shared), jadi boleh dijalankan tanpa izin — tapi kalau
nanti `DATABASE_URL` diarahkan ke DB remote/shared, izin pengguna dulu.

## Bahasa

Komunikasi dengan pengguna memakai Bahasa Indonesia. Identifier kode tetap bahasa Inggris. Copy di UI mengikuti PDF persis (campuran Indonesia–Inggris).
