import type {
  DesignerProfile,
  PortfolioStat,
  PricingPackage,
  ProcessStep,
  Project,
  Service,
} from './portfolioData';

export const DESIGNER_PROFILE_ID: Partial<DesignerProfile> = {
  eyebrow: 'GRAPHIC DESIGNER & VISUAL ARTIST INDEPENDEN',
  tagline: 'shakdsgn — Visual yang Membuat Brand Anda Tak Terlupakan.',
  bio1: 'Saya adalah Graphic Designer & Visual Artist independen yang berdedikasi mengubah visi brand Anda menjadi estetika yang tajam dan mudah diingat. Karya saya memadukan disiplin tipografi dengan penceritaan visual yang bersih dan terstruktur.',
  bio2: 'Mulai dari founder visioner hingga brand yang sudah mapan, saya merancang brand identity menyeluruh, packaging yang berkarakter, serta sistem digital art yang menarik perhatian dan tahan lama.',
  availability: 'Tersedia untuk Proyek Terpilih (Q4 / 2026)',
  location: 'Remote Seluruh Dunia / GMT+7',
  whatsappUrl:
    'https://wa.me/6289687865737?text=Halo%20shak,%20saya%20ingin%20mendiskusikan%20proyek%20desain!',
};

export const MARQUEE_ITEMS_ID: string[] = [
  'BRAND IDENTITY',
  'LOGO DESIGN',
  'VISUAL SYSTEMS',
  'DIGITAL ART',
  'CREATIVE DIRECTION',
  'PACKAGING DESIGN',
  'EDITORIAL LAYOUT',
  'TYPOGRAPHY',
];

export const STATS_ID: Partial<PortfolioStat>[] = [
  {
    label: 'Tahun Berkarya',
    caption: 'Berfokus pada brand identity & sistem visual',
  },
  {
    label: 'Sistem Brand Dibangun',
    caption: 'Teknologi, arsitektur, gaya hidup & ritel',
  },
  {
    label: 'Rekomendasi Klien',
    caption: 'Kepuasan pasca-peluncuran & klien berulang',
  },
];

export const SERVICES_ID: Record<string, Partial<Service>> = {
  'brand-identity': {
    title: 'Brand Identity Design',
    description:
      'Sistem identitas menyeluruh meliputi logomark, hierarki tipografi, palet warna khusus, serta panduan brand lengkap.',
    deliverables: [
      'Logomark utama & sekunder',
      'Sistem tipografi & pasangan font',
      'Token warna & hierarki visual',
      'Brand book & panduan penggunaan',
    ],
    timeline: '3 - 6 Minggu',
  },
  'logo-visual-systems': {
    title: 'Logo & Visual Systems',
    description:
      'Logomark yang mudah diingat dan seimbang secara matematis, dilengkapi aset grafis modular, pola, dan kerangka vector dinamis.',
    deliverables: [
      'Lockup logo vector (SVG, EPS, AI)',
      'Pola geometris dinamis',
      'Set avatar media sosial',
      'File siap registrasi merek',
    ],
    timeline: '2 - 4 Minggu',
  },
  'packaging-design': {
    title: 'Packaging Design',
    description:
      'Desain packaging taktil, arsitektur unboxing, tata letak label khusus, dan mockup 3D fotorealistis siap produksi cetak.',
    deliverables: [
      'Rekayasa dieline & spesifikasi cetak',
      'Panduan foil, emboss & finishing',
      'Render visual packshot 3D',
      'Rekomendasi material cetak',
    ],
    timeline: '3 - 5 Minggu',
  },
  'social-media-design': {
    title: 'Social Media Design',
    description:
      'Template editorial khusus, sistem carousel, banner promosi, dan kit kampanye yang membuat kanal Anda tampil berbeda.',
    deliverables: [
      'Kit editable Figma / Illustrator',
      'Grid carousel feed & story',
      'Aset peluncuran kampanye',
      'Sistem komponen desain',
    ],
    timeline: '2 - 3 Minggu',
  },
  'digital-illustration': {
    title: 'Digital Illustration & Pixel Art',
    description:
      'Ilustrasi digital berkarakter kuat, komposisi isometrik, pixel art, dan karya editorial atmosferik untuk web maupun cetak.',
    deliverables: [
      'Ekspor raster & vector resolusi tinggi',
      'File sumber berlapis (layered)',
      'Hak lisensi editorial',
      'Varian palet warna khusus',
    ],
    timeline: '2 - 4 Minggu',
  },
  'creative-direction': {
    title: 'Creative Direction',
    description:
      'Arahan kreatif strategis, konsep pemotretan, benchmarking visual, dan keselarasan estetika di seluruh titik sentuh brand Anda.',
    deliverables: [
      'Moodboard art direction',
      'Brief fotografi & pencahayaan',
      'Audit estetika lintas kanal',
      'Sesi review kreatif',
    ],
    timeline: 'Berkelanjutan / Konsultasi',
  },
};

export const PROJECTS_ID: Record<string, Partial<Project>> = {
  'aurum-co': {
    clientPlaceholder: 'Placeholder Proyek Contoh',
    summary:
      'Brand identity mewah dengan emboss foil metalik, tipografi khusus, dan sistem stationery untuk studio arsitektur kontemporer.',
    description:
      'Merancang identitas yang timeless dengan memadukan proporsi geometris klasik dan aturan tata letak minimalis Swiss. Stationery taktilnya menggabungkan kertas slate gelap bertekstur dengan foil stamping metalik yang bersih.',
    deliverables: ['Full Brand Identity', 'Set Stationery Cetak', 'Sistem Tipografi', 'Brand Guidelines'],
  },
  'aromatica-alchemy': {
    clientPlaceholder: 'Placeholder Proyek Contoh',
    summary:
      'Botol parfum mewah minimalis dengan kaca matte gelap, tipografi tegas, dan pengalaman unboxing yang taktil.',
    description:
      'Menciptakan pengalaman unboxing yang berpusat pada finishing matte gelap dan label tipografi seimbang. Setiap botol memiliki detail label bernomor dan pita segel khusus.',
    deliverables: ['Paket Packaging', 'Arsitektur Label Botol', 'Dieline Produksi Cetak', 'Render Visual 3D'],
  },
  'synergy-visual-system': {
    clientPlaceholder: 'Placeholder Proyek Contoh',
    summary:
      'Identitas tipografi modular dan seri poster pameran yang mengeksplorasi struktur grid modern serta blok warna.',
    description:
      'Merancang sistem desain dinamis menggunakan grid Swiss 12 kolom, tipografi geometris berukuran besar, dan kontras terstruktur untuk menyatukan konferensi desain lintas kota.',
    deliverables: ['Logo & Sub-brand Marks', 'Seri Poster (6x)', 'Desain Wayfinding', 'Aset Layar Digital'],
  },
  'solaris-lumina': {
    clientPlaceholder: 'Placeholder Proyek Contoh',
    summary:
      'Struktur cahaya geometris abstrak yang menembus ruang gelap, mengeksplorasi luminansi dan dimensionalitas digital.',
    description:
      'Proyek seni generatif dan digital painting pribadi yang mengeksplorasi bagaimana cahaya memotong ruang gelap arsitektural. Dipamerkan di galeri digital dan dilisensikan untuk sampul album.',
    deliverables: ['Cetakan Edisi Terbatas', 'Wallpaper Digital 4K', 'Visual Loop Animasi', 'Set Komposisi Vector'],
  },
  'monolith-creative': {
    clientPlaceholder: 'Placeholder Proyek Contoh',
    summary:
      'Brand identity editorial dan kehadiran digital untuk studio arsitektur interior multidisiplin.',
    description:
      'Mengembangkan bahasa brand yang ringkas dan percaya diri dengan kontras tipografi tinggi serta tata letak fotografi editorial yang natural.',
    deliverables: ['Arah Brand', 'Sistem Logomark', 'Lookbook Editorial', 'Identitas Web'],
  },
  'nexus-telemetry': {
    clientPlaceholder: 'Placeholder Proyek Contoh',
    summary:
      'Sistem logo berkontras tinggi, kerangka ikonografi, dan bahasa visual untuk konsol telemetri real-time generasi baru.',
    description:
      'Merancang bahasa ikonografi dan simbol teknis yang dioptimalkan untuk layar beresolusi tinggi, lingkungan dark mode, dan keterbacaan instan.',
    deliverables: ['Logomark Utama', '120+ Ikon UI Khusus', 'Tema Antarmuka Gelap', 'Panduan Komponen'],
  },
};

export const PROCESS_STEPS_ID: Record<string, Partial<ProcessStep>> = {
  '01': {
    name: 'Riset',
    duration: 'Minggu 1',
    summary:
      'Menggali karakter otentik dan posisi pasar brand Anda melalui diskusi dan riset mendalam.',
    activities: [
      'Kuesioner discovery & sesi penyelarasan brand',
      'Audit visual kompetitor dan analisis peluang',
      'Definisi arketipe audiens target',
      'Moodboard estetika terkurasi & arah kreatif',
    ],
  },
  '02': {
    name: 'Konsep',
    duration: 'Minggu 2 - 3',
    summary:
      'Mengembangkan arah visual yang berbeda dengan mengeksplorasi tipografi, logomark, dan ritme komposisi.',
    activities: [
      '2 - 3 arah desain kreatif yang berbeda',
      'Studi logomark, tipografi & sistem warna',
      'Mockup dunia nyata (packaging, kartu, digital)',
      'Review kolaboratif & penentuan arah akhir',
    ],
  },
  '03': {
    name: 'Penyempurnaan',
    duration: 'Minggu 3 - 4',
    summary:
      'Menguji arah terpilih di berbagai titik sentuh fisik dan digital dengan ketelitian tinggi.',
    activities: [
      'Kerning tipografi, keseimbangan optis & geometri vector',
      'Kalibrasi ruang warna (CMYK, Pantone, RGB, HEX)',
      'Lockup sub-brand dan variasi responsif',
      'Dua putaran umpan balik dan penyempurnaan',
    ],
  },
  '04': {
    name: 'Serah Terima',
    duration: 'Minggu 4 - 5',
    summary:
      'Menyiapkan seluruh file produksi dan panduan lengkap agar brand Anda siap tampil prima sejak hari pertama.',
    activities: [
      'File master vector (AI, EPS, SVG, PDF, PNG)',
      'Spesifikasi siap cetak & panduan dieline',
      'Dokumen Brand Style Guide lengkap',
      'Dukungan kreatif 30 hari pasca-serah terima',
    ],
  },
};

export const PRICING_PACKAGES_ID: Record<string, Partial<PricingPackage>> = {
  starter: {
    tagline: 'Untuk bisnis kecil baru yang ingin tampil serius dan percaya diri.',
    priceLabel: 'Mulai dari',
    budgetOption: 'Starter — Mulai dari $89',
    ctaLabel: 'Pilih Starter',
    features: [
      'Primary Logo',
      'Mini Brand Guide',
      '1 kali revisi',
    ],
  },
  growth: {
    tagline: 'Nilai terbaik untuk brand berkembang yang siap tampil konsisten.',
    priceLabel: 'Mulai dari',
    budgetOption: 'Growth — Mulai dari $189',
    badge: 'Paling Populer',
    ctaLabel: 'Pilih Growth',
    features: [
      'Full Logo Suite',
      'Brand Identity',
      'Social Media Kit',
      '3 kali revisi',
    ],
  },
  premium: {
    tagline: 'Sistem brand lengkap dan eksklusif dengan dukungan prioritas.',
    priceLabel: 'Mulai dari',
    budgetOption: 'Premium — Mulai dari $449',
    ctaLabel: 'Pilih Premium',
    features: [
      'Full Brand Identity',
      'Complete Brand Book',
      'Mockups',
      'Dukungan Prioritas',
      'Revisi minor tanpa batas',
    ],
  },
};
