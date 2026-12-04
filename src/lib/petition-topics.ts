/**
 * Topik/kategori petisi — DAFTAR STATIS (bukan tabel database).
 *
 * Mengikuti pola `src/lib/site-tabs.ts`: isinya tidak sering berubah dan
 * tidak butuh CRUD sendiri, jadi tidak perlu tabel. Nilai `slug` yang
 * dikirim dari form WAJIB dicocokkan ke daftar ini di server — jangan
 * percaya nilai mentah dari client.
 */

export type PetitionTopic = {
  slug: string;
  label: string;
  /** Ikon lucide-react (PascalCase). */
  icon: string;
};

/** Topik bawaan kalau pilihan user tidak dikenal. */
export const DEFAULT_PETITION_TOPIC = "lainnya";

export const PETITION_TOPICS: PetitionTopic[] = [
  // Hak dan Kebebasan
  { slug: "hak-asasi-manusia", label: "Hak Asasi Manusia", icon: "Scale" },
  { slug: "kebebasan-berpendapat", label: "Kebebasan Berpendapat", icon: "MessageCircle" },
  { slug: "kebebasan-pers", label: "Kebebasan Pers & Media", icon: "Newspaper" },
  { slug: "hak-perempuan", label: "Hak Perempuan", icon: "Venus" },
  { slug: "hak-anak", label: "Hak Anak", icon: "Baby" },
  { slug: "hak-disabilitas", label: "Hak Penyandang Disabilitas", icon: "Accessibility" },
  { slug: "hak-pekerja", label: "Hak Pekerja & Buruh", icon: "HardHat" },
  { slug: "hak-konsumen", label: "Hak Konsumen", icon: "ShoppingBag" },
  { slug: "hak-masyarakat-adat", label: "Hak Masyarakat Adat", icon: "Users" },
  { slug: "privasi-data", label: "Privasi & Perlindungan Data", icon: "ShieldCheck" },

  // Hukum dan Pemerintahan
  { slug: "pemerintahan", label: "Pemerintahan", icon: "Landmark" },
  { slug: "politik-demokrasi", label: "Politik & Demokrasi", icon: "Vote" },
  { slug: "hukum-keadilan", label: "Hukum & Keadilan", icon: "Gavel" },
  { slug: "reformasi-birokrasi", label: "Reformasi Birokrasi", icon: "Building2" },
  { slug: "korupsi-kolusi-nepotisme", label: "Anti Korupsi & KKN", icon: "ShieldAlert" },
  { slug: "transparansi-publik", label: "Transparansi & Akuntabilitas Publik", icon: "Eye" },
  { slug: "pemilu-pilkada", label: "Pemilu & Pilkada", icon: "Vote" },
  { slug: "kebijakan-publik", label: "Kebijakan Publik", icon: "FileText" },
  { slug: "otonomi-daerah", label: "Otonomi Daerah", icon: "Map" },
  { slug: "pelayanan-publik", label: "Pelayanan Publik", icon: "Building" },
  { slug: "keamanan-ketertiban", label: "Keamanan & Ketertiban", icon: "Shield" },

  // Pendidikan dan Penelitian
  { slug: "pendidikan", label: "Pendidikan", icon: "GraduationCap" },
  { slug: "pendidikan-anak-usia-dini", label: "Pendidikan Anak Usia Dini", icon: "Baby" },
  { slug: "pendidikan-dasar-menengah", label: "Pendidikan Dasar & Menengah", icon: "School" },
  { slug: "pendidikan-tinggi", label: "Pendidikan Tinggi & Universitas", icon: "University" },
  { slug: "pendidikan-vokasi", label: "Pendidikan Vokasi & Kejuruan", icon: "BookOpen" },
  { slug: "beasiswa", label: "Beasiswa & Bantuan Pendidikan", icon: "Award" },
  { slug: "kesejahteraan-guru", label: "Kesejahteraan Guru & Dosen", icon: "Presentation" },
  { slug: "penelitian-inovasi", label: "Penelitian & Inovasi", icon: "FlaskConical" },
  { slug: "literasi", label: "Literasi & Minat Baca", icon: "BookMarked" },

  // Kesehatan dan Kesejahteraan
  { slug: "kesehatan", label: "Kesehatan", icon: "HeartPulse" },
  { slug: "kesehatan-mental", label: "Kesehatan Mental", icon: "Brain" },
  { slug: "kesehatan-ibu-anak", label: "Kesehatan Ibu & Anak", icon: "Baby" },
  { slug: "kesehatan-lansia", label: "Kesehatan Lansia", icon: "HeartHandshake" },
  { slug: "jaminan-kesehatan", label: "Jaminan Kesehatan & BPJS", icon: "Hospital" },
  { slug: "akses-obat", label: "Akses Obat & Layanan Medis", icon: "Pill" },
  { slug: "gizi-stunting", label: "Gizi & Pencegahan Stunting", icon: "Apple" },
  { slug: "kesejahteraan-sosial", label: "Kesejahteraan Sosial", icon: "HandHeart" },
  { slug: "kemiskinan", label: "Pengentasan Kemiskinan", icon: "HeartHandshake" },
  { slug: "perlindungan-sosial", label: "Perlindungan & Bantuan Sosial", icon: "HandCoins" },

  // Ekonomi dan Ketenagakerjaan
  { slug: "ekonomi-umkm", label: "Ekonomi & UMKM", icon: "Store" },
  { slug: "ketenagakerjaan", label: "Ketenagakerjaan", icon: "BriefcaseBusiness" },
  { slug: "upah-kesejahteraan-pekerja", label: "Upah & Kesejahteraan Pekerja", icon: "Wallet" },
  { slug: "pengangguran", label: "Pengangguran & Lapangan Kerja", icon: "UserSearch" },
  { slug: "ekonomi-digital", label: "Ekonomi Digital", icon: "MonitorSmartphone" },
  { slug: "pajak", label: "Pajak & Retribusi", icon: "Receipt" },
  { slug: "harga-kebutuhan-pokok", label: "Harga Kebutuhan Pokok", icon: "ShoppingBasket" },
  { slug: "investasi-industri", label: "Investasi & Industri", icon: "Factory" },
  { slug: "perdagangan", label: "Perdagangan & Distribusi", icon: "Truck" },
  { slug: "koperasi", label: "Koperasi", icon: "Handshake" },
  { slug: "ekonomi-kreatif", label: "Ekonomi Kreatif", icon: "Palette" },
  { slug: "keuangan-perbankan", label: "Keuangan & Perbankan", icon: "Landmark" },

  // Lingkungan dan Sumber Daya Alam
  { slug: "lingkungan", label: "Lingkungan Hidup", icon: "Leaf" },
  { slug: "perubahan-iklim", label: "Perubahan Iklim", icon: "CloudSun" },
  { slug: "deforestasi", label: "Deforestasi & Hutan", icon: "Trees" },
  { slug: "pencemaran", label: "Pencemaran Lingkungan", icon: "Factory" },
  { slug: "sampah-daur-ulang", label: "Sampah & Daur Ulang", icon: "Recycle" },
  { slug: "air-bersih", label: "Air Bersih & Sanitasi", icon: "Droplets" },
  { slug: "energi-terbarukan", label: "Energi Terbarukan", icon: "Sun" },
  { slug: "pertambangan", label: "Pertambangan & Mineral", icon: "Pickaxe" },
  { slug: "konservasi-satwa", label: "Konservasi Satwa & Flora", icon: "PawPrint" },
  { slug: "kelautan-pesisir", label: "Kelautan & Wilayah Pesisir", icon: "Waves" },
  { slug: "agraria-lahan", label: "Agraria & Pertanahan", icon: "Mountain" },

  // Infrastruktur dan Transportasi
  { slug: "infrastruktur", label: "Infrastruktur", icon: "Construction" },
  { slug: "transportasi-umum", label: "Transportasi Umum", icon: "Bus" },
  { slug: "jalan-jembatan", label: "Jalan & Jembatan", icon: "Route" },
  { slug: "perkeretaapian", label: "Perkeretaapian", icon: "TrainFront" },
  { slug: "penerbangan", label: "Penerbangan & Bandara", icon: "Plane" },
  { slug: "pelabuhan-pelayaran", label: "Pelabuhan & Pelayaran", icon: "Ship" },
  { slug: "perumahan", label: "Perumahan & Permukiman", icon: "House" },
  { slug: "tata-kota", label: "Tata Kota & Tata Ruang", icon: "Building2" },
  { slug: "telekomunikasi-internet", label: "Telekomunikasi & Internet", icon: "Wifi" },
  { slug: "listrik-energi", label: "Listrik & Energi", icon: "Zap" },

  // Sosial, Budaya, dan Masyarakat
  { slug: "sosial-kemasyarakatan", label: "Sosial & Kemasyarakatan", icon: "Users" },
  { slug: "agama-toleransi", label: "Agama & Toleransi", icon: "Handshake" },
  { slug: "budaya-tradisi", label: "Budaya & Tradisi", icon: "Landmark" },
  { slug: "seni-hiburan", label: "Seni & Hiburan", icon: "Palette" },
  { slug: "olahraga", label: "Olahraga", icon: "Trophy" },
  { slug: "kepemudaan", label: "Kepemudaan", icon: "UsersRound" },
  { slug: "keluarga-perkawinan", label: "Keluarga & Perkawinan", icon: "House" },
  { slug: "perlindungan-korban", label: "Perlindungan Korban Kekerasan", icon: "HeartHandshake" },
  { slug: "anti-diskriminasi", label: "Anti Diskriminasi", icon: "Scale" },
  { slug: "kerukunan-sosial", label: "Kerukunan & Persatuan", icon: "Handshake" },

  // Teknologi dan Masa Depan
  { slug: "teknologi-digital", label: "Teknologi & Transformasi Digital", icon: "Cpu" },
  { slug: "kecerdasan-buatan", label: "Kecerdasan Buatan (AI)", icon: "Bot" },
  { slug: "keamanan-siber", label: "Keamanan Siber", icon: "ShieldCheck" },
  { slug: "media-sosial", label: "Media Sosial & Platform Digital", icon: "Share2" },
  { slug: "inovasi-startup", label: "Startup & Inovasi", icon: "Rocket" },

  // Pertanian, Pangan, dan Peternakan
  { slug: "pertanian", label: "Pertanian", icon: "Wheat" },
  { slug: "ketahanan-pangan", label: "Ketahanan Pangan", icon: "Apple" },
  { slug: "peternakan", label: "Peternakan", icon: "Beef" },
  { slug: "perikanan", label: "Perikanan & Budidaya", icon: "Fish" },
  { slug: "kesejahteraan-petani", label: "Kesejahteraan Petani & Nelayan", icon: "Users" },
  { slug: "keamanan-pangan", label: "Keamanan & Kualitas Pangan", icon: "ShieldCheck" },

  // Keamanan dan Kemanusiaan
  { slug: "bencana-alam", label: "Bencana Alam & Mitigasi", icon: "HousePlug" },
  { slug: "bantuan-kemanusiaan", label: "Bantuan Kemanusiaan", icon: "HandHeart" },
  { slug: "keselamatan-publik", label: "Keselamatan Publik", icon: "ShieldCheck" },
  { slug: "perlindungan-hewan", label: "Perlindungan Hewan", icon: "PawPrint" },
  { slug: "perdamaian", label: "Perdamaian & Konflik Sosial", icon: "HeartHandshake" },

  // Lainnya
  { slug: DEFAULT_PETITION_TOPIC, label: "Lainnya", icon: "Megaphone" },
];
/** Cari topik berdasarkan slug. */
export function getPetitionTopic(
  slug: string | null | undefined,
): PetitionTopic | undefined {
  if (!slug) return undefined;
  return PETITION_TOPICS.find((topic) => topic.slug === slug);
}

/** Label topik (fallback ke slug apa adanya). */
export function petitionTopicLabel(slug: string | null | undefined): string {
  return getPetitionTopic(slug)?.label ?? slug ?? "";
}

/**
 * Normalisasi topik dari input user: hanya slug yang ada di daftar yang
 * lolos, sisanya jadi "lainnya".
 */
export function normalizePetitionTopic(value: unknown): string {
  const slug = String(value ?? "").trim();
  return getPetitionTopic(slug) ? slug : DEFAULT_PETITION_TOPIC;
}

/** Opsi untuk `<select>` di form. */
export function petitionTopicOptions(): { value: string; label: string }[] {
  return PETITION_TOPICS.map((topic) => ({
    value: topic.slug,
    label: topic.label,
  }));
}
