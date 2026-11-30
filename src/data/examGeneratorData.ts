import { EducationLevel, TargetAI } from '../types';

export type ExamCurriculumId = 'merdeka' | 'kbc' | 'k13' | 'hybrid';
export type ExamSchoolStage = 'PAUD' | 'SD' | 'SMP' | 'SMA' | 'SMK';
export type ExamLanguage = 'indonesia' | 'inggris' | 'arab' | 'banjar' | 'bilingual';
export type ReferenceMaterialMode = 'none' | 'pdf' | 'txt' | 'manual';

export interface QuestionTypeCounts {
  pg: number;
  isian: number;
  essay: number;
  pgKompleks: number;
  benarSalah: number;
  menjodohkan: number;
  urutan: number;
  isiTabel: number;
  sebabAkibat: number;
}

export interface VisualMultimediaCounts {
  ilustrasi: number;
  diagram: number;
  petaKonsep: number;
}

export interface DifficultyProportions {
  mudah: number;
  sedang: number;
  sulit: number;
}

export type KopLogoLayout = 'left-logo' | 'dual-logo' | 'center-logo';
export type KopBorderStyle = 'double' | 'thick' | 'clean';

export interface KopSoalConfig {
  enabled: boolean;
  institutionLine1: string;
  institutionLine2: string;
  schoolAddress: string;
  examHeaderTitle: string;
  academicYear: string;
  durationText: string;
  logoDataUrl: string;
  secondaryLogoDataUrl: string;
  kopLayout: KopLogoLayout;
  borderStyle: KopBorderStyle;
}

export type VisualRenderTheme =
  | 'canva-edu'
  | 'paper-craft'
  | 'nusantara'
  | 'anime'
  | 'flat-vector'
  | 'storytelling'
  | 'motion-info'
  | '3d-render'
  | '3d-iso'
  | 'claymation'
  | 'low-poly'
  | 'gamified'
  | 'infographic'
  | 'chalkboard'
  | 'sketchnotes'
  | 'watercolor'
  | 'comic'
  | 'pixel-art'
  | 'pop-art'
  | 'scifi'
  | 'botanical'
  | 'batik'
  | 'kawaii'
  | 'vintage'
  | 'blueprint'
  | 'bento'
  | 'glass'
  | 'monochrome'
  | 'treasure-map'
  | 'magazine'
  | 'scrapbook'
  | 'dark-mode'
  | 'origami'
  | 'crayon'
  | 'lab';

export interface VisualDesignStyleOption {
  index: number;
  id: string;
  label: string;
  renderTheme: VisualRenderTheme;
  bgHex: string;
  accentHex: string;
  borderHex: string;
  textHex: string;
  promptDirective: string;
}

export type SheetLayoutMode = 'illustrated-lks' | 'formal-exam';
export type ExamPaperSize = 'A4' | 'Legal' | 'Folio';
export type SheetCountMode = 'auto' | 'manual';

export interface ExamPaperSpec {
  id: ExamPaperSize;
  label: string;
  fullLabel: string;
  dimensionsLabel: string;
  widthMm: number;
  heightMm: number;
  widthPt: number;
  heightPt: number;
  widthPx: number;
  minHeightPx: number;
  cssPageSize: string;
  autoFirstPageBudget: number;
  autoFormalFirstBudget: number;
  autoNextPageBudget: number;
  autoMaxPerPageFirst: number;
  autoMaxPerPageNext: number;
}

export const EXAM_PAPER_SIZES: Record<ExamPaperSize, ExamPaperSpec> = {
  A4: {
    id: 'A4',
    label: 'A4',
    fullLabel: 'A4 (210 × 297 mm)',
    dimensionsLabel: '210 × 297 mm',
    widthMm: 210,
    heightMm: 297,
    widthPt: 595.3,
    heightPt: 841.9,
    widthPx: 794,
    minHeightPx: 1123,
    cssPageSize: 'A4 portrait',
    autoFirstPageBudget: 5.9,
    autoFormalFirstBudget: 7.0,
    autoNextPageBudget: 8.4,
    autoMaxPerPageFirst: 7,
    autoMaxPerPageNext: 8,
  },
  Legal: {
    id: 'Legal',
    label: 'Legal',
    fullLabel: 'Legal (216 × 356 mm)',
    dimensionsLabel: '216 × 356 mm',
    widthMm: 215.9,
    heightMm: 355.6,
    widthPt: 612,
    heightPt: 1008,
    widthPx: 816,
    minHeightPx: 1344,
    cssPageSize: '215.9mm 355.6mm',
    autoFirstPageBudget: 7.5,
    autoFormalFirstBudget: 8.6,
    autoNextPageBudget: 10.4,
    autoMaxPerPageFirst: 9,
    autoMaxPerPageNext: 10,
  },
  Folio: {
    id: 'Folio',
    label: 'Folio (F4)',
    fullLabel: 'Folio / F4 (215 × 330 mm)',
    dimensionsLabel: '215 × 330 mm',
    widthMm: 215,
    heightMm: 330,
    widthPt: 609.4,
    heightPt: 935.4,
    widthPx: 813,
    minHeightPx: 1247,
    cssPageSize: '215mm 330mm',
    autoFirstPageBudget: 6.9,
    autoFormalFirstBudget: 8.0,
    autoNextPageBudget: 9.6,
    autoMaxPerPageFirst: 8,
    autoMaxPerPageNext: 9,
  },
};

export function getExamPaperSpec(paperSize?: ExamPaperSize): ExamPaperSpec {
  if (paperSize && EXAM_PAPER_SIZES[paperSize]) {
    return EXAM_PAPER_SIZES[paperSize];
  }
  return EXAM_PAPER_SIZES.A4;
}

export interface ExamGeneratorConfig {
  curriculum: ExamCurriculumId;
  teacherName: string;
  schoolName: string;
  schoolStage: ExamSchoolStage;
  gradeLabel: string;
  subject: string;
  topic: string;
  learningObjective: string;
  language: ExamLanguage;
  referenceMode: ReferenceMaterialMode;
  referenceText: string;
  referenceFileName?: string;
  assessmentType: string;
  pgOptionsCount: 3 | 4 | 5;
  approach: string;
  balanceAnswerKey: boolean;
  questionCounts: QuestionTypeCounts;
  difficulty: DifficultyProportions;
  cognitiveLevels: string[];
  visualCounts: VisualMultimediaCounts;
  imageDesignStyle: string;
  sheetLayoutMode: SheetLayoutMode;
  paperSize: ExamPaperSize;
  sheetCountMode: SheetCountMode;
  manualSheetCount: number;
  kopSoal: KopSoalConfig;
  includeKisiKisi: boolean;
  includeAnswerKey: boolean;
  includeDynamicImages: boolean;
  includeScoringRubric: boolean;
  targetAI: TargetAI;
}

export interface ExamCurriculumOption {
  id: ExamCurriculumId;
  title: string;
  subtitle: string;
  descTitle: string;
  description: string;
  tags: string[];
  accentBg: string;
  accentBorder: string;
  accentText: string;
}

export const EXAM_CURRICULUMS: ExamCurriculumOption[] = [
  {
    id: 'merdeka',
    title: 'Merdeka',
    subtitle: 'Deep Learning',
    descTitle: 'Kurikulum Merdeka',
    description:
      'Pendekatan Pembelajaran Mendalam (Deep Learning) berbasis Capaian Pembelajaran & Profil Lulusan (8 Dimensi). Sesuai Permendikdasmen No. 13 Tahun 2025.',
    tags: [
      'HOTS (C4–C6)',
      'Capaian Pembelajaran (CP)',
      'Profil Lulusan (8 Dimensi)',
      'Pembelajaran Mendalam',
      'Asesmen Formatif & Sumatif',
    ],
    accentBg: 'bg-indigo-50/80',
    accentBorder: 'border-indigo-200',
    accentText: 'text-indigo-900',
  },
  {
    id: 'kbc',
    title: 'KBC',
    subtitle: 'Madrasah',
    descTitle: 'Kurikulum Berbasis Cinta (Madrasah)',
    description:
      'Kurikulum Kemenag RI untuk RA/MI/MTs/MA yang memadukan penguasaan akademik, literasi keagamaan, akhlak mulia, moderasi beragama, serta integrasi sains & nilai Islam.',
    tags: [
      'Nilai Akhlak & Cinta',
      'Moderasi Beragama',
      'Literasi Keagamaan',
      'Integrasi Sains & Islam',
      'Asesmen Madrasah',
    ],
    accentBg: 'bg-emerald-50/80',
    accentBorder: 'border-emerald-200',
    accentText: 'text-emerald-900',
  },
  {
    id: 'k13',
    title: 'K13',
    subtitle: 'Kurikulum 2013',
    descTitle: 'Kurikulum 2013 (Revisi)',
    description:
      'Berbasis Kompetensi Inti (KI-1 s.d. KI-4) dan Kompetensi Dasar (KD) dengan pendekatan saintifik 5M (Mengamati, Menanya, Mengumpulkan Info, Menalar, Mengomunikasikan).',
    tags: [
      'Kompetensi Inti & KD',
      'Pendekatan Saintifik 5M',
      'Pengetahuan & Keterampilan',
      'Penilaian Autentik',
      'KKM Terukur',
    ],
    accentBg: 'bg-amber-50/80',
    accentBorder: 'border-amber-200',
    accentText: 'text-amber-900',
  },
  {
    id: 'hybrid',
    title: 'Hybrid',
    subtitle: 'Gabungan',
    descTitle: 'Kurikulum Hybrid (Gabungan)',
    description:
      'Integrasi fleksibel antara Kurikulum Merdeka Deep Learning, penguatan konten esensial K13, serta pembinaan karakter lintas jenjang & kesiapan ujian terstandar.',
    tags: [
      'CP/TP + KD Esensial',
      'Adaptif Semua Jenjang',
      'Literasi & Numerasi',
      'Kesiapan TKA & ANBK',
      'Evaluasi Diferensiasi',
    ],
    accentBg: 'bg-purple-50/80',
    accentBorder: 'border-purple-200',
    accentText: 'text-purple-900',
  },
];

export interface SchoolStageConfig {
  id: ExamSchoolStage;
  label: string;
  classes: string[];
  defaultClass: string;
  defaultPgOptions: 3 | 4 | 5;
  subjects: string[];
  madrasahSubjects: string[];
  mapEducationLevel: (gradeLabel: string) => EducationLevel;
}

export const EXAM_SCHOOL_STAGES: Record<ExamSchoolStage, SchoolStageConfig> = {
  PAUD: {
    id: 'PAUD',
    label: 'TK / PAUD / RA',
    classes: [
      'Kelompok Bermain (Usia 3–4 Tahun)',
      'TK A (Usia 4–5 Tahun)',
      'TK B (Usia 5–6 Tahun)',
      'RA / BA (Raudhatul Athfal)',
    ],
    defaultClass: 'TK B (Usia 5–6 Tahun)',
    defaultPgOptions: 3,
    subjects: [
      'Dasar-Dasar Literasi & STEAM',
      'Jati Diri (Sosial Emosional & Fisik)',
      'Nilai Agama dan Budi Pekerti',
      'Bahasa Banjar',
      'Seni Budaya & Daerah',
      'Mengenal Angka & Bentuk (Pra-Matematika)',
    ],
    madrasahSubjects: [
      'Nilai Agama, Doa Harian & Adab Islam (RA)',
      'Mengenal Huruf Hijaiyah & Iqra Dasar',
      'Kisah Teladan Nabi & Akhlak Mulia',
    ],
    mapEducationLevel: () => 'PAUD',
  },
  SD: {
    id: 'SD',
    label: 'SD / MI',
    classes: [
      'Kelas 1',
      'Kelas 2',
      'Kelas 3',
      'Kelas 4',
      'Kelas 5',
      'Kelas 6',
    ],
    defaultClass: 'Kelas 4',
    defaultPgOptions: 4,
    subjects: [
      'Matematika',
      'Bahasa Indonesia',
      'IPAS (Ilmu Pengetahuan Alam & Sosial)',
      'Pendidikan Pancasila',
      'Bahasa Inggris',
      'Bahasa Banjar',
      'Seni Budaya & Daerah',
      'PABP (Pendidikan Agama)',
      'PJOK',
      'Literasi & Numerasi (TKA / ANBK SD)',
    ],
    madrasahSubjects: [
      "Al-Qur'an Hadits (MI)",
      'Aqidah Akhlak (MI)',
      'Fiqih (MI)',
      'Sejarah Kebudayaan Islam / SKI (MI)',
      'Bahasa Arab (MI)',
    ],
    mapEducationLevel: (gradeLabel: string) => {
      const n = parseInt(gradeLabel.replace(/\D+/g, ''), 10) || 4;
      if (n <= 2) return 'SD_FASE_A';
      if (n <= 4) return 'SD_FASE_B';
      return 'SD_FASE_C';
    },
  },
  SMP: {
    id: 'SMP',
    label: 'SMP / MTs',
    classes: ['Kelas 7', 'Kelas 8', 'Kelas 9'],
    defaultClass: 'Kelas 8',
    defaultPgOptions: 4,
    subjects: [
      'Bahasa Indonesia',
      'Matematika',
      'IPA (Ilmu Pengetahuan Alam)',
      'IPS (Ilmu Pengetahuan Sosial)',
      'Bahasa Inggris',
      'Pendidikan Pancasila',
      'Informatika',
      'Bahasa Banjar',
      'Seni Budaya & Daerah',
      'PABP (Pendidikan Agama)',
      'PJOK',
      'Literasi & Numerasi (TKA / ANBK SMP)',
    ],
    madrasahSubjects: [
      "Al-Qur'an Hadits (MTs)",
      'Aqidah Akhlak (MTs)',
      'Fiqih (MTs)',
      'Sejarah Kebudayaan Islam / SKI (MTs)',
      'Bahasa Arab (MTs)',
    ],
    mapEducationLevel: () => 'SMP_FASE_D',
  },
  SMA: {
    id: 'SMA',
    label: 'SMA / MA',
    classes: ['Kelas 10', 'Kelas 11', 'Kelas 12'],
    defaultClass: 'Kelas 11',
    defaultPgOptions: 5,
    subjects: [
      'Matematika',
      'Matematika Lanjut',
      'Bahasa Indonesia',
      'Bahasa Inggris',
      'Biologi',
      'Fisika',
      'Kimia',
      'Ekonomi',
      'Sosiologi',
      'Geografi',
      'Sejarah',
      'Pendidikan Pancasila',
      'Informatika',
      'Bahasa Banjar',
      'Seni Budaya & Daerah',
      'TKA Saintek / Soshum / Literasi SMA',
    ],
    madrasahSubjects: [
      "Al-Qur'an Hadits (MA)",
      'Aqidah Akhlak (MA)',
      'Fiqih & Ushul Fiqih (MA)',
      'Sejarah Kebudayaan Islam / SKI (MA)',
      'Bahasa Arab (MA)',
    ],
    mapEducationLevel: (gradeLabel: string) => {
      const n = parseInt(gradeLabel.replace(/\D+/g, ''), 10) || 11;
      return n === 10 ? 'SMA_FASE_E' : 'SMA_FASE_F';
    },
  },
  SMK: {
    id: 'SMK',
    label: 'SMK / MAK',
    classes: ['Kelas 10 SMK', 'Kelas 11 SMK', 'Kelas 12 SMK'],
    defaultClass: 'Kelas 11 SMK',
    defaultPgOptions: 5,
    subjects: [
      'Dasar Kejuruan / Produktif',
      'Projek Kreatif dan Kewirausahaan (PKK)',
      'Matematika Terapan',
      'Bahasa Indonesia',
      'Bahasa Inggris Komunikasi Bisnis',
      'Informatika & Pemrograman',
      'K3LH & Etika Profesi',
      'Pendidikan Pancasila',
      'Bahasa Banjar',
      'Seni Budaya & Daerah',
      'TKA Vokasi & Kebekerjaan SMK',
    ],
    madrasahSubjects: [
      'Fiqih Muamalah & Ekonomi Syariah (MAK)',
      'Aqidah Akhlak & Etika Kerja Islami',
      'Bahasa Arab',
    ],
    mapEducationLevel: () => 'SMK',
  },
};

export interface AssessmentTypeOption {
  id: string;
  label: string;
  levels: ExamSchoolStage[];
  primaryStage: ExamSchoolStage | 'ALL';
  categoryGroupId: string;
}

export interface AssessmentCategoryGroup {
  id: string;
  emoji: string;
  title: string;
  badgeText: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  activeRing: string;
  items: AssessmentTypeOption[];
}

// Diurutkan PERSIS sesuai foto referensi dengan desain kategori menarik:
// PAUD / TK -> SLB -> Kurikulum Merdeka -> K13 / Umum -> Madrasah -> ANBK / Asesmen Nasional -> Lainnya
export const ASSESSMENT_GROUPED_CATALOG: AssessmentCategoryGroup[] = [
  {
    id: 'paud-tk',
    emoji: '🧸',
    title: 'PAUD / TK',
    badgeText: 'Usia Dini',
    accentBg: 'bg-rose-50/75',
    accentBorder: 'border-rose-200',
    accentText: 'text-rose-900',
    activeRing: 'border-rose-500 bg-rose-50 text-rose-950',
    items: [
      {
        id: 'paud-ceklis',
        label: 'Asesmen Ceklis Perkembangan',
        levels: ['PAUD'],
        primaryStage: 'PAUD',
        categoryGroupId: 'paud-tk',
      },
      {
        id: 'paud-anekdot',
        label: 'Asesmen Catatan Anekdot',
        levels: ['PAUD'],
        primaryStage: 'PAUD',
        categoryGroupId: 'paud-tk',
      },
      {
        id: 'paud-hasil-karya',
        label: 'Asesmen Hasil Karya',
        levels: ['PAUD'],
        primaryStage: 'PAUD',
        categoryGroupId: 'paud-tk',
      },
      {
        id: 'paud-laporan-semester',
        label: 'Laporan Perkembangan Semester',
        levels: ['PAUD'],
        primaryStage: 'PAUD',
        categoryGroupId: 'paud-tk',
      },
    ],
  },
  {
    id: 'slb-khusus',
    emoji: '♿',
    title: 'SLB / Pendidikan Khusus',
    badgeText: 'Inklusif & Adaptif',
    accentBg: 'bg-sky-50/75',
    accentBorder: 'border-sky-200',
    accentText: 'text-sky-900',
    activeRing: 'border-sky-500 bg-sky-50 text-sky-950',
    items: [
      {
        id: 'slb-diagnostik',
        label: 'Asesmen Diagnostik (Kebutuhan Khusus)',
        levels: ['PAUD', 'SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'slb-khusus',
      },
      {
        id: 'slb-formatif',
        label: 'Asesmen Formatif Adaptif',
        levels: ['PAUD', 'SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'slb-khusus',
      },
      {
        id: 'slb-sumatif',
        label: 'Asesmen Sumatif Adaptif',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'slb-khusus',
      },
    ],
  },
  {
    id: 'kurikulum-merdeka',
    emoji: '📗',
    title: 'Kurikulum Merdeka',
    badgeText: 'CP & TP',
    accentBg: 'bg-emerald-50/75',
    accentBorder: 'border-emerald-200',
    accentText: 'text-emerald-900',
    activeRing: 'border-emerald-600 bg-emerald-50 text-emerald-950',
    items: [
      {
        id: 'km-diagnostik',
        label: 'Asesmen Diagnostik (Awal Pembelajaran)',
        levels: ['PAUD', 'SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'kurikulum-merdeka',
      },
      {
        id: 'km-sumatif-harian',
        label: 'Sumatif Harian',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'kurikulum-merdeka',
      },
      {
        id: 'km-sts',
        label: 'Sumatif Tengah Semester (STS)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'kurikulum-merdeka',
      },
      {
        id: 'km-sas',
        label: 'Sumatif Akhir Semester (SAS)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'kurikulum-merdeka',
      },
      {
        id: 'km-sat',
        label: 'Sumatif Akhir Tahun (SAT)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'kurikulum-merdeka',
      },
    ],
  },
  {
    id: 'k13-umum',
    emoji: '📘',
    title: 'K13 / Umum',
    badgeText: 'KD & KKM',
    accentBg: 'bg-blue-50/75',
    accentBorder: 'border-blue-200',
    accentText: 'text-blue-900',
    activeRing: 'border-blue-600 bg-blue-50 text-blue-950',
    items: [
      {
        id: 'k13-uh',
        label: 'Ulangan Harian (UH)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'k13-umum',
      },
      {
        id: 'k13-pts',
        label: 'Penilaian Tengah Semester (PTS)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'k13-umum',
      },
      {
        id: 'k13-pas',
        label: 'Penilaian Akhir Semester (PAS)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'k13-umum',
      },
      {
        id: 'k13-pat',
        label: 'Penilaian Akhir Tahun (PAT)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'k13-umum',
      },
    ],
  },
  {
    id: 'madrasah',
    emoji: '🕌',
    title: 'Madrasah',
    badgeText: 'Kemenag / KBC',
    accentBg: 'bg-teal-50/75',
    accentBorder: 'border-teal-200',
    accentText: 'text-teal-900',
    activeRing: 'border-teal-600 bg-teal-50 text-teal-950',
    items: [
      {
        id: 'mad-uh',
        label: 'Ulangan Harian Madrasah',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'madrasah',
      },
      {
        id: 'mad-pts',
        label: 'Penilaian Tengah Semester Madrasah (PTS)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'madrasah',
      },
      {
        id: 'mad-pas',
        label: 'Penilaian Akhir Semester Madrasah (PAS)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'madrasah',
      },
      {
        id: 'mad-pat',
        label: 'Penilaian Akhir Tahun Madrasah (PAT)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'madrasah',
      },
      {
        id: 'mad-um',
        label: 'Ujian Madrasah (UM)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'madrasah',
      },
      {
        id: 'mad-am',
        label: 'Asesmen Madrasah (AM)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'madrasah',
      },
    ],
  },
  {
    id: 'anbk-nasional',
    emoji: '📊',
    title: 'ANBK / Asesmen Nasional',
    badgeText: 'AKM & TKA',
    accentBg: 'bg-indigo-50/75',
    accentBorder: 'border-indigo-200',
    accentText: 'text-indigo-900',
    activeRing: 'border-indigo-600 bg-indigo-50 text-indigo-950',
    items: [
      {
        id: 'anbk-akm-literasi',
        label: 'ANBK - AKM Literasi',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'anbk-nasional',
      },
      {
        id: 'anbk-akm-numerasi',
        label: 'ANBK - AKM Numerasi',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'anbk-nasional',
      },
      {
        id: 'tka-sd',
        label: 'TKA SD / MI (Tes Kemampuan Akademik SD)',
        levels: ['SD'],
        primaryStage: 'SD',
        categoryGroupId: 'anbk-nasional',
      },
      {
        id: 'tka-smp',
        label: 'TKA SMP / MTs (Tes Kemampuan Akademik SMP)',
        levels: ['SMP'],
        primaryStage: 'SMP',
        categoryGroupId: 'anbk-nasional',
      },
      {
        id: 'tka-sma',
        label: 'TKA SMA / MA (Tes Kemampuan Akademik SMA)',
        levels: ['SMA', 'SMK'],
        primaryStage: 'SMA',
        categoryGroupId: 'anbk-nasional',
      },
    ],
  },
  {
    id: 'lainnya',
    emoji: '📋',
    title: 'Lainnya',
    badgeText: 'Evaluasi Khusus',
    accentBg: 'bg-amber-50/75',
    accentBorder: 'border-amber-200',
    accentText: 'text-amber-900',
    activeRing: 'border-amber-600 bg-amber-50 text-amber-950',
    items: [
      {
        id: 'lain-us',
        label: 'Ujian Sekolah (US)',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'lainnya',
      },
      {
        id: 'lain-praktik',
        label: 'Ujian Praktik',
        levels: ['PAUD', 'SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'lainnya',
      },
      {
        id: 'lain-tryout',
        label: 'Try Out',
        levels: ['SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'lainnya',
      },
      {
        id: 'lain-latihan-kuis',
        label: 'Latihan Soal / Kuis',
        levels: ['PAUD', 'SD', 'SMP', 'SMA', 'SMK'],
        primaryStage: 'ALL',
        categoryGroupId: 'lainnya',
      },
    ],
  },
];

export const ALL_ASSESSMENT_TYPES: AssessmentTypeOption[] =
  ASSESSMENT_GROUPED_CATALOG.flatMap((g) => g.items);

export function getAssessmentTypesGroupedByStage(_selectedStage: ExamSchoolStage): {
  groupLabel: string;
  items: AssessmentTypeOption[];
}[] {
  return ASSESSMENT_GROUPED_CATALOG.map((g) => ({
    groupLabel: `${g.emoji} ${g.title}`,
    items: g.items,
  }));
}

// 36 Pilihan Gaya Visual / Gaya Desain Gambar Lengkap
export const VISUAL_DESIGN_STYLES_36: VisualDesignStyleOption[] = [
  {
    index: 1,
    id: 'canva-edukasi',
    label: 'Canva Edukasi (Ceria, Ilustratif, Ramah Anak)',
    renderTheme: 'canva-edu',
    bgHex: '#f0f9ff',
    accentHex: '#0284c7',
    borderHex: '#7dd3fc',
    textHex: '#0c4a6e',
    promptDirective: 'Canva educational illustration style, cheerful pastel colors, clean rounded shapes, child-friendly labels, crisp print-ready A4 contrast',
  },
  {
    index: 2,
    id: 'karton-paper-craft',
    label: 'Gaya Desain Karton & Paper Craft (Tekstur Karton Lipat / Diorama)',
    renderTheme: 'paper-craft',
    bgHex: '#fffbeb',
    accentHex: '#d97706',
    borderHex: '#fcd34d',
    textHex: '#78350f',
    promptDirective: 'Layered paper craft & cardboard diorama style, subtle drop shadows, tactile folded paper edges, warm craft aesthetic',
  },
  {
    index: 3,
    id: 'kartun-edukatif-nusantara',
    label: 'Gaya Desain Kartun Edukatif Nusantara (Ceria & Ekspresif)',
    renderTheme: 'nusantara',
    bgHex: '#ecfdf5',
    accentHex: '#059669',
    borderHex: '#6ee7b7',
    textHex: '#064e3b',
    promptDirective: 'Indonesian Nusantara educational cartoon style, expressive characters in Indonesian school context, warm bright colors, clean ink outlines',
  },
  {
    index: 4,
    id: 'anime-manga-edukasi',
    label: 'Gaya Desain Anime & Manga Edukasi (Visual Jepang Modern)',
    renderTheme: 'anime',
    bgHex: '#eef2ff',
    accentHex: '#4f46e5',
    borderHex: '#a5b4fc',
    textHex: '#312e81',
    promptDirective: 'Modern educational anime & manga style, crisp cel-shading, expressive characters, clean panel framing and readable labels',
  },
  {
    index: 5,
    id: '2d-flat-vector',
    label: 'Gaya Desain 2D Flat Vector Minimalis (Bersih & Tajam)',
    renderTheme: 'flat-vector',
    bgHex: '#f8fafc',
    accentHex: '#2563eb',
    borderHex: '#93c5fd',
    textHex: '#1e3a8a',
    promptDirective: 'Minimalist 2D flat vector illustration, geometric clarity, high legibility for A4 printing, crisp edges without clutter',
  },
  {
    index: 6,
    id: '2d-karakter-storytelling',
    label: 'Gaya Desain 2D Karakter Ilustratif & Storytelling',
    renderTheme: 'storytelling',
    bgHex: '#fdf2f8',
    accentHex: '#db2777',
    borderHex: '#f9a8d4',
    textHex: '#831843',
    promptDirective: '2D narrative storybook character illustration, engaging visual scene showing action and context for problem-solving questions',
  },
  {
    index: 7,
    id: '2d-motion-infografis',
    label: 'Gaya Desain 2D Motion Infografis Modern',
    renderTheme: 'motion-info',
    bgHex: '#ecfeff',
    accentHex: '#0891b2',
    borderHex: '#67e8f9',
    textHex: '#164e63',
    promptDirective: 'Modern 2D motion infographic style, dynamic directional arrows, bold icon callouts, structured data blocks',
  },
  {
    index: 8,
    id: '3d-render-ceria',
    label: 'Gaya Desain 3D Render Ceria (Ala Animasi Pixar / Disney)',
    renderTheme: '3d-render',
    bgHex: '#f5f3ff',
    accentHex: '#7c3aed',
    borderHex: '#c4b5fd',
    textHex: '#4c1d95',
    promptDirective: 'Cheerful 3D Pixar-style educational render, soft studio lighting, smooth clay-like glossy materials, friendly depth of field',
  },
  {
    index: 9,
    id: '3d-isometric',
    label: 'Gaya Desain 3D Isometric Ruang & Diagram Sains',
    renderTheme: '3d-iso',
    bgHex: '#eff6ff',
    accentHex: '#1d4ed8',
    borderHex: '#93c5fd',
    textHex: '#1e3a8a',
    promptDirective: 'Clean 3D isometric science & spatial diagram, 30-degree orthographic projection, precise cutaway labels and dimensions',
  },
  {
    index: 10,
    id: '3d-claymation',
    label: 'Gaya Desain 3D Claymation / Plastisin Taktil Lucu',
    renderTheme: 'claymation',
    bgHex: '#fff7ed',
    accentHex: '#ea580c',
    borderHex: '#fdba74',
    textHex: '#7c2d12',
    promptDirective: 'Tactile 3D claymation / plasticine style, soft rounded handcrafted forms, playful matte texture, bright classroom palette',
  },
  {
    index: 11,
    id: '3d-low-poly',
    label: 'Gaya Desain 3D Low Poly Geometris Modern',
    renderTheme: 'low-poly',
    bgHex: '#f0fdfa',
    accentHex: '#0d9488',
    borderHex: '#5eead4',
    textHex: '#134e4a',
    promptDirective: 'Modern 3D low-poly geometric style, crisp faceted polygons, clean gradient shading, contemporary STEM textbook look',
  },
  {
    index: 12,
    id: 'ppt-interaktif-gamifikasi',
    label: 'PowerPoint Interaktif Gamifikasi (Kuis & Navigasi Tombol Slide)',
    renderTheme: 'gamified',
    bgHex: '#fefce8',
    accentHex: '#ca8a04',
    borderHex: '#fde047',
    textHex: '#713f12',
    promptDirective: 'Gamified educational UI card style, badge counters, mission progress icons, clear interactive question prompt framing',
  },
  {
    index: 13,
    id: 'infografis-modern',
    label: 'Infografis Modern & Minimalis Profesional',
    renderTheme: 'infographic',
    bgHex: '#f8fafc',
    accentHex: '#0f766e',
    borderHex: '#99f6e4',
    textHex: '#134e4a',
    promptDirective: 'Clean professional educational infographic, balanced hierarchy, statistical callouts, vector icons and crisp typography',
  },
  {
    index: 14,
    id: 'storytelling-maskot',
    label: 'Storytelling Berkarakter / Maskot Petualangan Kelas',
    renderTheme: 'storytelling',
    bgHex: '#f0fdf4',
    accentHex: '#16a34a',
    borderHex: '#86efac',
    textHex: '#14532d',
    promptDirective: 'Classroom adventure mascot storytelling illustration, friendly guide character pointing to concept clues',
  },
  {
    index: 15,
    id: 'papan-tulis-kapur',
    label: 'Papan Tulis Kapur (Chalkboard Classroom Klasik)',
    renderTheme: 'chalkboard',
    bgHex: '#143326',
    accentHex: '#fde047',
    borderHex: '#2e6b50',
    textHex: '#f8fafc',
    promptDirective: 'Classic green chalkboard illustration with crisp white and pastel yellow chalk drawings, hand-lettered educational diagrams',
  },
  {
    index: 16,
    id: 'sketchnotes-doodle',
    label: 'Buku Catatan & Doodle Sketsa Tangan (Sketchnotes Aesthetic)',
    renderTheme: 'sketchnotes',
    bgHex: '#fefce8',
    accentHex: '#334155',
    borderHex: '#cbd5e1',
    textHex: '#0f172a',
    promptDirective: 'Hand-drawn sketchnotes & notebook doodle aesthetic on subtle grid paper, marker highlights, clear arrows and visual notes',
  },
  {
    index: 17,
    id: 'cat-air-watercolor',
    label: 'Cat Air Artistik (Watercolor Storybook Lembut)',
    renderTheme: 'watercolor',
    bgHex: '#fdf4ff',
    accentHex: '#a21caf',
    borderHex: '#f0abfc',
    textHex: '#701a75',
    promptDirective: 'Soft artistic watercolor storybook illustration, gentle pigment washes, delicate ink linework, warm educational charm',
  },
  {
    index: 18,
    id: 'komik-strip-dialog',
    label: 'Komik Strip & Panel Cerita Bergambar Berdialog',
    renderTheme: 'comic',
    bgHex: '#fffbeb',
    accentHex: '#b45309',
    borderHex: '#fbbf24',
    textHex: '#78350f',
    promptDirective: 'Educational 3-panel comic strip with bold panel borders, expressive characters, clear speech bubbles for reading comprehension',
  },
  {
    index: 19,
    id: 'pixel-art-8bit',
    label: 'Pixel Art 8-Bit / Retro Video Game Misi Belajar',
    renderTheme: 'pixel-art',
    bgHex: '#1e1b4b',
    accentHex: '#38bdf8',
    borderHex: '#818cf8',
    textHex: '#e0e7ff',
    promptDirective: 'Crisp 8-bit pixel art educational quest illustration, retro game sprite icons, clean grid alignment and bright contrast',
  },
  {
    index: 20,
    id: 'pop-art-edukatif',
    label: 'Pop Art Edukatif Penuh Warna Kontras & Enerjik',
    renderTheme: 'pop-art',
    bgHex: '#fef08a',
    accentHex: '#dc2626',
    borderHex: '#1e293b',
    textHex: '#0f172a',
    promptDirective: 'Energetic educational Pop Art style, halftone dot textures, bold black outlines, vibrant primary contrast colors',
  },
  {
    index: 21,
    id: 'sains-futuristik-scifi',
    label: 'Sains Futuristik, AI & Hologram Sci-Fi',
    renderTheme: 'scifi',
    bgHex: '#0f172a',
    accentHex: '#22d3ee',
    borderHex: '#0891b2',
    textHex: '#ecfeff',
    promptDirective: 'Futuristic STEM & sci-fi hologram diagram style, glowing cyan wireframe projections on clean dark blueprint backdrop',
  },
  {
    index: 22,
    id: 'alam-botani-ekologi',
    label: 'Alam, Botani & Ekologi Natural (Green Earthy Tone)',
    renderTheme: 'botanical',
    bgHex: '#f0fdf4',
    accentHex: '#15803d',
    borderHex: '#86efac',
    textHex: '#14532d',
    promptDirective: 'Natural botanical & ecological field-guide illustration, earthy greens, detailed flora/fauna anatomy labels',
  },
  {
    index: 23,
    id: 'kearifan-lokal-batik',
    label: 'Kearifan Lokal & Ornamen Batik Nusantara Kontemporer',
    renderTheme: 'batik',
    bgHex: '#fffbeb',
    accentHex: '#92400e',
    borderHex: '#d97706',
    textHex: '#451a03',
    promptDirective: 'Contemporary Indonesian Batik & cultural heritage ornamental style, warm sogan gold/brown accents, authentic local motifs',
  },
  {
    index: 24,
    id: 'pastel-kawaii-stiker',
    label: 'Pastel Kawaii & Stiker Buku Harian Siswa',
    renderTheme: 'kawaii',
    bgHex: '#fdf2f8',
    accentHex: '#ec4899',
    borderHex: '#f9a8d4',
    textHex: '#831843',
    promptDirective: 'Pastel kawaii sticker-sheet educational illustration, cute white die-cut borders, soft candy palette, friendly rounded icons',
  },
  {
    index: 25,
    id: 'vintage-ensiklopedia',
    label: 'Vintage / Klasik Ensiklopedia & Dokumenter Sejarah',
    renderTheme: 'vintage',
    bgHex: '#fef3c7',
    accentHex: '#78350f',
    borderHex: '#b45309',
    textHex: '#451a03',
    promptDirective: 'Classic vintage encyclopedia & historical engraving illustration, warm parchment background, fine crosshatching & serif labels',
  },
  {
    index: 26,
    id: 'blueprint-teknik-stem',
    label: 'Blueprint Teknik, Skema & Arsitektur (Khusus STEM / SMK)',
    renderTheme: 'blueprint',
    bgHex: '#0c4a6e',
    accentHex: '#7dd3fc',
    borderHex: '#38bdf8',
    textHex: '#f0f9ff',
    promptDirective: 'Technical engineering blueprint schematic on Prussian blue grid paper, crisp white dimension lines, orthographic measurements',
  },
  {
    index: 27,
    id: 'bento-grid-modern',
    label: 'Bento Grid Layout Modern (Gaya Tech Deck Rapi)',
    renderTheme: 'bento',
    bgHex: '#f1f5f9',
    accentHex: '#4f46e5',
    borderHex: '#cbd5e1',
    textHex: '#0f172a',
    promptDirective: 'Modern Bento Grid modular visual cards, clean rounded rectangles, structured comparative metrics and icons',
  },
  {
    index: 28,
    id: 'glassmorphism-gradien',
    label: 'Glassmorphism & Gradien Lembut Kontemporer',
    renderTheme: 'glass',
    bgHex: '#eef2ff',
    accentHex: '#6366f1',
    borderHex: '#c7d2fe',
    textHex: '#1e1b4b',
    promptDirective: 'Contemporary soft gradient glassmorphism diagram, translucent layered panels, smooth modern educational aesthetic',
  },
  {
    index: 29,
    id: 'monokrom-elegan',
    label: 'Monokrom Elegan & Tipografi Tegas (Fokus Akademik SMA/SMK)',
    renderTheme: 'monochrome',
    bgHex: '#ffffff',
    accentHex: '#0f172a',
    borderHex: '#475569',
    textHex: '#0f172a',
    promptDirective: 'High-contrast monochrome academic diagram, razor-sharp black ink typography and linework ideal for black-and-white A4 exam printing',
  },
  {
    index: 30,
    id: 'peta-petualangan-treasure',
    label: 'Peta Petualangan & Treasure Hunt (Pos Misi Kelas)',
    renderTheme: 'treasure-map',
    bgHex: '#fef3c7',
    accentHex: '#b45309',
    borderHex: '#d97706',
    textHex: '#78350f',
    promptDirective: 'Adventure treasure hunt map illustration with dashed route paths, milestone checkpoints, compass rose and quest landmarks',
  },
  {
    index: 31,
    id: 'majalah-sains-populer',
    label: 'Majalah Sains Populer (Gaya Editorial National Geographic)',
    renderTheme: 'magazine',
    bgHex: '#fffbeb',
    accentHex: '#ca8a04',
    borderHex: '#eab308',
    textHex: '#0f172a',
    promptDirective: 'Popular science editorial magazine style, bold yellow accent frame, annotated cross-section callouts and factual captions',
  },
  {
    index: 32,
    id: 'scrapbook-kolase',
    label: 'Scrapbook, Washi Tape & Kolase Visual Kreatif',
    renderTheme: 'scrapbook',
    bgHex: '#fdf2f8',
    accentHex: '#be185d',
    borderHex: '#f472b6',
    textHex: '#500724',
    promptDirective: 'Creative scrapbook visual collage with decorative washi tape corners, pinned photo frames and handwritten annotation labels',
  },
  {
    index: 33,
    id: 'dark-mode-kontras',
    label: 'Dark Mode Kontras Tinggi (Nyaman di Layar Proyektor Kelas)',
    renderTheme: 'dark-mode',
    bgHex: '#020617',
    accentHex: '#34d399',
    borderHex: '#334155',
    textHex: '#f8fafc',
    promptDirective: 'High-contrast dark mode visual diagram, vibrant emerald/cyan accents on deep slate backdrop for clear screen & projector legibility',
  },
  {
    index: 34,
    id: 'origami-lipat-kertas',
    label: 'Origami & Seni Lipat Kertas Geometris',
    renderTheme: 'origami',
    bgHex: '#f0f9ff',
    accentHex: '#0284c7',
    borderHex: '#38bdf8',
    textHex: '#0c4a6e',
    promptDirective: 'Geometric folded paper origami art style, crisp crease shadows, clean triangular planes and bright paper colors',
  },
  {
    index: 35,
    id: 'krayon-lukisan-anak',
    label: 'Krayon & Lukisan Anak Ceria (Khusus PAUD / SD Fase A)',
    renderTheme: 'crayon',
    bgHex: '#fffbeb',
    accentHex: '#e11d48',
    borderHex: '#fda4af',
    textHex: '#881337',
    promptDirective: 'Cheerful children crayon & pastel drawing style, warm textured strokes, simple friendly shapes ideal for PAUD & early elementary',
  },
  {
    index: 36,
    id: 'simulasi-laboratorium',
    label: 'Simulasi Laboratorium & Langkah Eksperimen Visual',
    renderTheme: 'lab',
    bgHex: '#ecfeff',
    accentHex: '#0e7490',
    borderHex: '#22d3ee',
    textHex: '#164e63',
    promptDirective: 'Step-by-step science laboratory experiment diagram, glassware beakers, measurement scales, numbered observation steps',
  },
];

export function getVisualDesignStyleByLabel(label: string): VisualDesignStyleOption {
  return (
    VISUAL_DESIGN_STYLES_36.find((s) => s.label === label) || VISUAL_DESIGN_STYLES_36[0]
  );
}


export interface ExamApproachOption {
  id: string;
  emoji: string;
  label: string;
  subtitle: string;
  primary: boolean;
}

export const EXAM_APPROACH_OPTIONS: ExamApproachOption[] = [
  {
    id: 'standar',
    emoji: '📝',
    label: 'Standar / Kurikuler',
    subtitle: 'Selaras CP/TP & KI-KD materi kelas',
    primary: true,
  },
  {
    id: 'literasi-akm',
    emoji: '📖',
    label: 'Literasi (AKM)',
    subtitle: 'Stimulus bacaan, infografis & inferensi teks',
    primary: true,
  },
  {
    id: 'numerasi-akm',
    emoji: '📊',
    label: 'Numerasi (AKM)',
    subtitle: 'Konteks tabel data, grafik & penalaran hitung',
    primary: true,
  },
  {
    id: 'hots',
    emoji: '🧠',
    label: 'HOTS & Penalaran Kritis (C4–C6)',
    subtitle: 'Analisis, evaluasi & pemecahan masalah tingkat lanjut',
    primary: false,
  },
  {
    id: 'kontekstual',
    emoji: '🌍',
    label: 'Kontekstual Kehidupan Sehari-hari',
    subtitle: 'Studi kasus nyata di lingkungan sekitar siswa',
    primary: false,
  },
  {
    id: 'ramah-anak',
    emoji: '🎨',
    label: 'Ramah Anak, Bergambar & Menyenangkan',
    subtitle: 'Bahasa komunikatif dengan ilustrasi visual ceria',
    primary: false,
  },
  {
    id: 'saintifik',
    emoji: '🔬',
    label: 'Pendekatan Saintifik & Eksperimen',
    subtitle: 'Mengamati, hipotesis, analisis hasil percobaan',
    primary: false,
  },
];

export const EXAM_APPROACHES: string[] = EXAM_APPROACH_OPTIONS.map((o) => o.label);

export const EXAM_LANGUAGES: { id: ExamLanguage; label: string; flag: string; hint?: string }[] = [
  { id: 'indonesia', label: 'Indonesia (Bawaan)', flag: '🇮🇩' },
  { id: 'inggris', label: 'Inggris (English)', flag: '🇬🇧' },
  {
    id: 'arab',
    label: 'Arab (Full Huruf Hijaiyah)',
    flag: '🇸🇦',
    hint: 'Pilih "Arab" agar seluruh soal, pilihan ganda, dan teks bacaan ditulis full huruf Hijaiyah.',
  },
  { id: 'banjar', label: 'Bahasa Banjar (Konteks Lokal)', flag: '🏝️' },
  { id: 'bilingual', label: 'Bilingual (Indonesia – Inggris)', flag: '🌐' },
];

export interface QuickPresetDefinition {
  id: string;
  label: string;
  count: number;
  iconKey:
    | 'book'
    | 'bar-chart'
    | 'zap'
    | 'layers'
    | 'file-text'
    | 'smile'
    | 'moon'
    | 'image'
    | 'award-sd'
    | 'award-smp'
    | 'award-sma';
  colorClasses: string;
  patch: Partial<ExamGeneratorConfig>;
}

export const EXAM_QUICK_PRESETS: QuickPresetDefinition[] = [
  {
    id: 'tka-sd',
    label: 'TKA SD',
    count: 20,
    iconKey: 'award-sd',
    colorClasses: 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100',
    patch: {
      curriculum: 'merdeka',
      schoolStage: 'SD',
      gradeLabel: 'Kelas 6',
      subject: 'Literasi & Numerasi (TKA / ANBK SD)',
      topic: 'Pemahaman Bacaan Informatif, Pecahan, Bangun Datar & Penalaran Kontekstual SD',
      language: 'indonesia',
      assessmentType: 'TKA SD / MI (Tes Kemampuan Akademik SD)',
      pgOptionsCount: 4,
      approach: 'Literasi (AKM)',
      balanceAnswerKey: true,
      questionCounts: {
        pg: 12,
        isian: 3,
        essay: 2,
        pgKompleks: 2,
        benarSalah: 1,
        menjodohkan: 0,
        urutan: 0,
        isiTabel: 0,
        sebabAkibat: 0,
      },
      difficulty: { mudah: 25, sedang: 50, sulit: 25 },
      cognitiveLevels: ['C2', 'C3', 'C4', 'C5'],
      visualCounts: { ilustrasi: 2, diagram: 2, petaKonsep: 0 },
    },
  },
  {
    id: 'tka-smp',
    label: 'TKA SMP',
    count: 25,
    iconKey: 'award-smp',
    colorClasses: 'bg-indigo-50 border-indigo-300 text-indigo-900 hover:bg-indigo-100',
    patch: {
      curriculum: 'merdeka',
      schoolStage: 'SMP',
      gradeLabel: 'Kelas 9',
      subject: 'Literasi & Numerasi (TKA / ANBK SMP)',
      topic: 'Analisis Teks Kritis, Aljabar, Teorema Pythagoras, Statistika & Penalaran IPA SMP',
      language: 'indonesia',
      assessmentType: 'TKA SMP / MTs (Tes Kemampuan Akademik SMP)',
      pgOptionsCount: 4,
      approach: 'HOTS & Penalaran Kritis (C4–C6)',
      balanceAnswerKey: true,
      questionCounts: {
        pg: 15,
        isian: 2,
        essay: 2,
        pgKompleks: 3,
        benarSalah: 2,
        menjodohkan: 1,
        urutan: 0,
        isiTabel: 0,
        sebabAkibat: 0,
      },
      difficulty: { mudah: 20, sedang: 50, sulit: 30 },
      cognitiveLevels: ['C3', 'C4', 'C5'],
      visualCounts: { ilustrasi: 1, diagram: 3, petaKonsep: 1 },
    },
  },
  {
    id: 'tka-sma',
    label: 'TKA SMA',
    count: 30,
    iconKey: 'award-sma',
    colorClasses: 'bg-purple-50 border-purple-300 text-purple-900 hover:bg-purple-100',
    patch: {
      curriculum: 'merdeka',
      schoolStage: 'SMA',
      gradeLabel: 'Kelas 12',
      subject: 'TKA Saintek / Soshum / Literasi SMA',
      topic: 'Penalaran Analitis, Pemecahan Masalah Sains/Sosial, Kalkulus Dasar & Evaluasi Data',
      language: 'indonesia',
      assessmentType: 'TKA SMA / MA (Tes Kemampuan Akademik SMA)',
      pgOptionsCount: 5,
      approach: 'HOTS & Penalaran Kritis (C4–C6)',
      balanceAnswerKey: true,
      questionCounts: {
        pg: 18,
        isian: 2,
        essay: 3,
        pgKompleks: 3,
        benarSalah: 0,
        menjodohkan: 0,
        urutan: 0,
        isiTabel: 1,
        sebabAkibat: 3,
      },
      difficulty: { mudah: 15, sedang: 45, sulit: 40 },
      cognitiveLevels: ['C3', 'C4', 'C5', 'C6'],
      visualCounts: { ilustrasi: 1, diagram: 3, petaKonsep: 1 },
    },
  },
  {
    id: 'anbk-literasi-smp',
    label: 'ANBK Literasi SMP',
    count: 20,
    iconKey: 'book',
    colorClasses: 'bg-teal-50 border-teal-300 text-teal-900 hover:bg-teal-100',
    patch: {
      curriculum: 'merdeka',
      schoolStage: 'SMP',
      gradeLabel: 'Kelas 8',
      subject: 'Bahasa Indonesia',
      topic: 'Literasi Teks Informasi, Opini vs Fakta & Inferensi Bacaan Kontekstual',
      language: 'indonesia',
      assessmentType: 'ANBK - AKM Literasi',
      pgOptionsCount: 4,
      approach: 'Literasi (AKM)',
      balanceAnswerKey: true,
      questionCounts: {
        pg: 8,
        isian: 3,
        essay: 2,
        pgKompleks: 4,
        benarSalah: 2,
        menjodohkan: 1,
        urutan: 0,
        isiTabel: 0,
        sebabAkibat: 0,
      },
      difficulty: { mudah: 20, sedang: 50, sulit: 30 },
      cognitiveLevels: ['C2', 'C3', 'C4', 'C5'],
      visualCounts: { ilustrasi: 2, diagram: 1, petaKonsep: 0 },
    },
  },
  {
    id: 'anbk-numerasi-sd',
    label: 'ANBK Numerasi SD',
    count: 12,
    iconKey: 'bar-chart',
    colorClasses: 'bg-cyan-50 border-cyan-300 text-cyan-900 hover:bg-cyan-100',
    patch: {
      curriculum: 'merdeka',
      schoolStage: 'SD',
      gradeLabel: 'Kelas 5',
      subject: 'Matematika',
      topic: 'Operasi Hitung Pecahan, Perbandingan Skala & Penyajian Data Diagram Batang',
      language: 'indonesia',
      assessmentType: 'ANBK - AKM Numerasi',
      pgOptionsCount: 4,
      approach: 'Numerasi (AKM)',
      balanceAnswerKey: true,
      questionCounts: {
        pg: 5,
        isian: 2,
        essay: 1,
        pgKompleks: 2,
        benarSalah: 1,
        menjodohkan: 1,
        urutan: 0,
        isiTabel: 0,
        sebabAkibat: 0,
      },
      difficulty: { mudah: 25, sedang: 50, sulit: 25 },
      cognitiveLevels: ['C2', 'C3', 'C4'],
      visualCounts: { ilustrasi: 1, diagram: 3, petaKonsep: 0 },
    },
  },
  {
    id: 'smoke-test',
    label: 'Smoke Test',
    count: 5,
    iconKey: 'zap',
    colorClasses: 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100',
    patch: {
      curriculum: 'merdeka',
      schoolStage: 'SD',
      gradeLabel: 'Kelas 4',
      subject: 'IPAS (Ilmu Pengetahuan Alam & Sosial)',
      topic: 'Tumbuhan, Sumber Kehidupan di Bumi (Fotosintesis & Bagian Tumbuhan)',
      language: 'indonesia',
      assessmentType: 'Sumatif Harian',
      pgOptionsCount: 4,
      approach: 'Standar / Kurikuler',
      balanceAnswerKey: true,
      questionCounts: {
        pg: 5,
        isian: 0,
        essay: 0,
        pgKompleks: 0,
        benarSalah: 0,
        menjodohkan: 0,
        urutan: 0,
        isiTabel: 0,
        sebabAkibat: 0,
      },
      difficulty: { mudah: 40, sedang: 40, sulit: 20 },
      cognitiveLevels: ['C2', 'C3', 'C4'],
      visualCounts: { ilustrasi: 0, diagram: 0, petaKonsep: 0 },
    },
  },
  {
    id: 'semua-tipe-soal',
    label: 'Semua Tipe Soal',
    count: 18,
    iconKey: 'layers',
    colorClasses: 'bg-violet-50 border-violet-300 text-violet-900 hover:bg-violet-100',
    patch: {
      curriculum: 'hybrid',
      schoolStage: 'SMP',
      gradeLabel: 'Kelas 8',
      subject: 'IPA (Ilmu Pengetahuan Alam)',
      topic: 'Usaha, Energi, Pesawat Sederhana & Penerapan dalam Kehidupan',
      language: 'indonesia',
      assessmentType: 'Sumatif Tengah Semester (STS)',
      pgOptionsCount: 4,
      approach: 'HOTS & Penalaran Kritis (C4–C6)',
      balanceAnswerKey: true,
      questionCounts: {
        pg: 2,
        isian: 2,
        essay: 2,
        pgKompleks: 2,
        benarSalah: 2,
        menjodohkan: 2,
        urutan: 2,
        isiTabel: 2,
        sebabAkibat: 2,
      },
      difficulty: { mudah: 30, sedang: 50, sulit: 20 },
      cognitiveLevels: ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'],
      visualCounts: { ilustrasi: 2, diagram: 2, petaKonsep: 1 },
    },
  },
  {
    id: 'sumatif-sma-lengkap',
    label: 'Sumatif SMA Lengkap',
    count: 15,
    iconKey: 'file-text',
    colorClasses: 'bg-blue-50 border-blue-300 text-blue-900 hover:bg-blue-100',
    patch: {
      curriculum: 'merdeka',
      schoolStage: 'SMA',
      gradeLabel: 'Kelas 11',
      subject: 'Biologi',
      topic: 'Metabolisme Sel: Katabolisme (Respirasi Sel) & Anabolisme (Fotosintesis)',
      language: 'indonesia',
      assessmentType: 'Sumatif Akhir Semester (SAS)',
      pgOptionsCount: 5,
      approach: 'HOTS & Penalaran Kritis (C4–C6)',
      balanceAnswerKey: true,
      questionCounts: {
        pg: 8,
        isian: 0,
        essay: 3,
        pgKompleks: 2,
        benarSalah: 0,
        menjodohkan: 0,
        urutan: 0,
        isiTabel: 0,
        sebabAkibat: 2,
      },
      difficulty: { mudah: 20, sedang: 50, sulit: 30 },
      cognitiveLevels: ['C2', 'C3', 'C4', 'C5'],
      visualCounts: { ilustrasi: 1, diagram: 2, petaKonsep: 1 },
    },
  },
  {
    id: 'tk-paud',
    label: 'TK / PAUD',
    count: 5,
    iconKey: 'smile',
    colorClasses: 'bg-rose-50 border-rose-300 text-rose-900 hover:bg-rose-100',
    patch: {
      curriculum: 'merdeka',
      schoolStage: 'PAUD',
      gradeLabel: 'TK B (Usia 5–6 Tahun)',
      subject: 'Dasar-Dasar Literasi & STEAM',
      topic: 'Mengenal Angka 1–10, Warna Dasar & Bentuk Geometri di Sekitar Kita',
      language: 'indonesia',
      assessmentType: 'Asesmen Ceklis Perkembangan',
      pgOptionsCount: 3,
      approach: 'Ramah Anak, Bergambar & Menyenangkan',
      balanceAnswerKey: true,
      questionCounts: {
        pg: 2,
        isian: 0,
        essay: 0,
        pgKompleks: 0,
        benarSalah: 1,
        menjodohkan: 2,
        urutan: 0,
        isiTabel: 0,
        sebabAkibat: 0,
      },
      difficulty: { mudah: 60, sedang: 30, sulit: 10 },
      cognitiveLevels: ['C1', 'C2'],
      visualCounts: { ilustrasi: 5, diagram: 0, petaKonsep: 0 },
    },
  },
  {
    id: 'madrasah-arab',
    label: 'Madrasah (Arab)',
    count: 8,
    iconKey: 'moon',
    colorClasses: 'bg-emerald-50 border-emerald-400 text-emerald-950 hover:bg-emerald-100',
    patch: {
      curriculum: 'kbc',
      schoolStage: 'SMP',
      gradeLabel: 'Kelas 8',
      subject: 'Bahasa Arab (MTs)',
      topic: 'المفردات اليومية والحوار في المدرسة (Kosakata & Percakapan di Sekolah)',
      language: 'arab',
      assessmentType: 'Asesmen Madrasah (AM)',
      pgOptionsCount: 4,
      approach: 'Standar / Kurikuler',
      balanceAnswerKey: true,
      questionCounts: {
        pg: 4,
        isian: 2,
        essay: 0,
        pgKompleks: 0,
        benarSalah: 0,
        menjodohkan: 2,
        urutan: 0,
        isiTabel: 0,
        sebabAkibat: 0,
      },
      difficulty: { mudah: 30, sedang: 50, sulit: 20 },
      cognitiveLevels: ['C1', 'C2', 'C3'],
      visualCounts: { ilustrasi: 2, diagram: 0, petaKonsep: 0 },
    },
  },
  {
    id: 'soal-bergambar',
    label: 'Soal Bergambar',
    count: 6,
    iconKey: 'image',
    colorClasses: 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100',
    patch: {
      curriculum: 'merdeka',
      schoolStage: 'SD',
      gradeLabel: 'Kelas 5',
      subject: 'IPAS (Ilmu Pengetahuan Alam & Sosial)',
      topic: 'Harmoni dalam Ekosistem (Rantai Makanan & Jaring-Jaring Makanan)',
      language: 'indonesia',
      assessmentType: 'Sumatif Harian',
      pgOptionsCount: 4,
      approach: 'Ramah Anak, Bergambar & Menyenangkan',
      balanceAnswerKey: true,
      questionCounts: {
        pg: 3,
        isian: 1,
        essay: 1,
        pgKompleks: 0,
        benarSalah: 0,
        menjodohkan: 1,
        urutan: 0,
        isiTabel: 0,
        sebabAkibat: 0,
      },
      difficulty: { mudah: 30, sedang: 50, sulit: 20 },
      cognitiveLevels: ['C2', 'C3', 'C4'],
      visualCounts: { ilustrasi: 3, diagram: 2, petaKonsep: 1 },
    },
  },
];

export const COGNITIVE_LEVEL_OPTIONS = [
  { id: 'C1', label: 'Mengingat' },
  { id: 'C2', label: 'Memahami' },
  { id: 'C3', label: 'Menerapkan' },
  { id: 'C4', label: 'Menganalisis' },
  { id: 'C5', label: 'Mengevaluasi' },
  { id: 'C6', label: 'Mencipta' },
];

export const DEFAULT_EXAM_CONFIG: ExamGeneratorConfig = {
  curriculum: 'merdeka',
  teacherName: '',
  schoolName: '',
  schoolStage: 'SD',
  gradeLabel: 'Kelas 4',
  subject: 'IPAS (Ilmu Pengetahuan Alam & Sosial)',
  topic: 'Tumbuhan, Sumber Kehidupan di Bumi (Fotosintesis & Bagian Tumbuhan)',
  learningObjective:
    'Melalui asesmen berbasis stimulus visual, peserta didik Kelas 4 mampu memahami dan menganalisis materi "Tumbuhan, Sumber Kehidupan di Bumi" dengan tepat.',
  language: 'indonesia',
  referenceMode: 'none',
  referenceText: '',
  referenceFileName: '',
  assessmentType: 'Sumatif Harian',
  pgOptionsCount: 4,
  approach: 'Standar / Kurikuler',
  balanceAnswerKey: true,
  questionCounts: {
    pg: 5,
    isian: 0,
    essay: 0,
    pgKompleks: 0,
    benarSalah: 0,
    menjodohkan: 0,
    urutan: 0,
    isiTabel: 0,
    sebabAkibat: 0,
  },
  difficulty: { mudah: 30, sedang: 50, sulit: 20 },
  cognitiveLevels: ['C2', 'C3', 'C4'],
  visualCounts: { ilustrasi: 0, diagram: 0, petaKonsep: 0 },
  imageDesignStyle: 'Canva Edukasi (Ceria, Ilustratif, Ramah Anak)',
  sheetLayoutMode: 'illustrated-lks',
  paperSize: 'A4',
  sheetCountMode: 'auto',
  manualSheetCount: 2,
  kopSoal: {
    enabled: true,
    institutionLine1: 'PEMERINTAH KABUPATEN / KOTA SETEMPAT',
    institutionLine2: 'DINAS PENDIDIKAN DAN KEBUDAYAAN',
    schoolAddress: 'Jl. Pendidikan No. 1 · Telp. (0511) 000000 · Laman: sekolah.sch.id',
    examHeaderTitle: 'NASKAH SOAL ASESMEN PEMBELAJARAN',
    academicYear: '2026 / 2027',
    durationText: '90 Menit',
    logoDataUrl: '',
    secondaryLogoDataUrl: '',
    kopLayout: 'left-logo',
    borderStyle: 'double',
  },
  includeKisiKisi: true,
  includeAnswerKey: true,
  includeDynamicImages: true,
  includeScoringRubric: true,
  targetAI: 'claude',
};

export function sumQuestionCounts(counts: QuestionTypeCounts): number {
  return (
    counts.pg +
    counts.isian +
    counts.essay +
    counts.pgKompleks +
    counts.benarSalah +
    counts.menjodohkan +
    counts.urutan +
    counts.isiTabel +
    counts.sebabAkibat
  );
}

export function splitItemsIntoExamSheets<T>(
  items: T[],
  getWeight: (item: T, idx: number) => number,
  options: {
    paperSize?: ExamPaperSize;
    sheetCountMode?: SheetCountMode;
    manualSheetCount?: number;
    sheetLayoutMode?: SheetLayoutMode;
    includeKisiOnFirstPage?: boolean;
  }
): T[][] {
  if (items.length === 0) return [];
  const paperSpec = getExamPaperSpec(options.paperSize);

  if (options.sheetCountMode === 'manual') {
    const requested = Math.max(1, Math.round(options.manualSheetCount || 1));
    const targetSheets = Math.min(requested, items.length);
    if (targetSheets === 1) {
      return [items.slice()];
    }
    const n = items.length;
    const base = Math.floor(n / targetSheets);
    const rem = n % targetSheets;
    // Place remainder items onto later pages so Sheet 1 (which carries Kop & Identitas) stays spacious
    const pages: T[][] = [];
    let cursor = 0;
    for (let s = 0; s < targetSheets; s++) {
      const extra = s >= targetSheets - rem ? 1 : 0;
      const count = base + extra;
      pages.push(items.slice(cursor, cursor + count));
      cursor += count;
    }
    return pages;
  }

  const isIllustrated = (options.sheetLayoutMode || 'illustrated-lks') === 'illustrated-lks';
  const firstPageBudget =
    isIllustrated && options.includeKisiOnFirstPage
      ? paperSpec.autoFirstPageBudget
      : paperSpec.autoFormalFirstBudget;
  const nextPageBudget = paperSpec.autoNextPageBudget;

  const pages: T[][] = [];
  let currentPage: T[] = [];
  let currentWeight = 0;
  let budget = firstPageBudget;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const w = getWeight(item, i);
    const maxPerPage =
      pages.length === 0 ? paperSpec.autoMaxPerPageFirst : paperSpec.autoMaxPerPageNext;
    if (
      currentPage.length > 0 &&
      (currentWeight + w > budget || currentPage.length >= maxPerPage)
    ) {
      pages.push(currentPage);
      currentPage = [item];
      currentWeight = w;
      budget = nextPageBudget;
    } else {
      currentPage.push(item);
      currentWeight += w;
    }
  }
  if (currentPage.length > 0) {
    pages.push(currentPage);
  }
  return pages;
}

export interface IllustratedSheetPromptItem {
  sheetNumber: number;
  totalSheets: number;
  questionRangeLabel: string;
  promptText: string;
}

export function buildIllustratedSheetPrompts(
  config: ExamGeneratorConfig
): IllustratedSheetPromptItem[] {
  const totalQuestions = Math.max(sumQuestionCounts(config.questionCounts), 1);
  const styleObj = getVisualDesignStyleByLabel(config.imageDesignStyle);
  const paperSpec = getExamPaperSpec(config.paperSize);
  const schoolTitle = config.schoolName.trim() || 'SD NEGERI / MADRASAH NUSANTARA';
  const inst1 = config.kopSoal?.institutionLine1 || 'PEMERINTAH KABUPATEN / KOTA SETEMPAT';
  const inst2 = config.kopSoal?.institutionLine2 || 'DINAS PENDIDIKAN DAN KEBUDAYAAN';
  const address = config.kopSoal?.schoolAddress || 'Jl. Pendidikan No. 1';
  const examTitle = config.kopSoal?.examHeaderTitle || config.assessmentType;
  const academicYear = config.kopSoal?.academicYear || '2026 / 2027';

  const numbers = Array.from({ length: totalQuestions }, (_, i) => i + 1);
  const partitioned = splitItemsIntoExamSheets(numbers, () => 1.0, {
    paperSize: config.paperSize,
    sheetCountMode: config.sheetCountMode,
    manualSheetCount: config.manualSheetCount,
    sheetLayoutMode: config.sheetLayoutMode,
    includeKisiOnFirstPage: config.includeKisiKisi,
  });

  const ranges = partitioned.map((chunk) => ({
    start: chunk[0],
    end: chunk[chunk.length - 1],
  }));

  return ranges.map((r, idx) => {
    const sheetNumber = idx + 1;
    const totalSheets = ranges.length;
    const isFirst = sheetNumber === 1;
    const isLast = sheetNumber === totalSheets;
    const questionRangeLabel = `Soal No. ${r.start} – ${r.end}`;

    const headerSpec = isFirst
      ? `- **TOP HEADER (KIRI)**: Kop Sekolah Resmi berwarna biru-putih dengan logo pendidikan di kiri, tulisan "${inst1}", "${inst2}", nama sekolah tebal "${schoolTitle}", alamat "${address}", banner biru dongker bertuliskan "${examTitle} Tahun Ajaran ${academicYear}", serta kotak info "Mata Pelajaran: ${config.subject} | Kelas: ${config.gradeLabel} | Waktu: ${config.kopSoal?.durationText || '90 Menit'} | Guru: ${config.teacherName || '-'}".
- **TOP HEADER (KANAN)**: Kartu biru berjudul "★ Identitas Peserta Didik" dengan baris isian Nama, Kelas, No. Absen, Tanggal, dan Skor/Nilai.
- **BAGIAN A (ATAS)**: Tabel rapi berjudul "A. Kisi-Kisi Penyusunan Soal" dengan header biru-putih dan 7 kolom (No Soal, Tujuan Pembelajaran / Indikator, Materi Pokok, Bentuk Soal, Level Kognitif, Tingkat Kesulitan, Gaya Desain & Jenis Stimulus Visual).`
      : `- **TOP CONTINUATION HEADER**: Header ringkas halaman lanjutan bertuliskan "LEMBAR ${sheetNumber} DARI ${totalSheets} — ${examTitle} | ${schoolTitle} | ${config.subject} (${config.gradeLabel}) | Nama Siswa: _______________ | Skor: ____".`;

    const footerSpec = isLast
      ? `- **FOOTER POJOK KANAN BAWAH**: Ilustrasi maskot siswa ramah anak + kotak motivasi berwarna lembut bertuliskan "★ Selamat Mengerjakan! Raih Prestasi dengan Jujur dan Percaya Diri!" di atas latar ilustrasi alam/edukasi lembut.`
      : `- **FOOTER HALAMAN**: Penanda halaman rapi di bagian bawah bertuliskan "Halaman ${sheetNumber} dari ${totalSheets} — Lanjut ke Lembar Berikutnya ➔".`;

    const promptText = `Buatlah GAMBAR DESAIN LEMBAR SOAL JADI SIAP CETAK UKURAN ${paperSpec.fullLabel.toUpperCase()} PORTRAIT (3:4), gaya visual "${styleObj.index}. ${styleObj.label}" (${styleObj.promptDirective}), meniru tata letak LKS/Workbook Sekolah Bergambar Indonesia modern yang super rapi, jelas terbaca, dan penuh warna edukatif:

[IDENTITAS HALAMAN: LEMBAR ${sheetNumber} DARI ${totalSheets} (${questionRangeLabel})]
${headerSpec}
- **ISI UTAMA (LAYOUT 2 KOLOM RAPI)**: "B. Naskah Soal (${questionRangeLabel} dari total ${totalQuestions} soal)" dengan badge judul bagian berwarna oranye/pastel (mis. "I. Pilihan Ganda", "II. Isian Singkat", "III. Uraian") dan teks Bahasa Indonesia tajam bebas salah ketik mengenai "${config.topic}" (${config.subject}, ${config.gradeLabel}).
- **STIMULUS GAMBAR DI DALAM SOAL**: Sertakan ilustrasi edukatif, diagram berlabel, dan tabel perbandingan data yang relevan dengan "${config.topic}" langsung di bawah soal yang membutuhkan gambar, dilengkapi opsi A, B, C, D${config.pgOptionsCount === 5 ? ', E' : ''} dalam format 2 kolom yang rapi.
${footerSpec}
- **KUALITAS CETAK**: Resolusi tinggi, tipografi sans-serif bersih, latar putih bersih pada area teks soal agar hemat tinta dan nyaman dicetak langsung pada kertas ${paperSpec.label}.`;

    return {
      sheetNumber,
      totalSheets,
      questionRangeLabel,
      promptText,
    };
  });
}

export function buildFullExamPrompt(config: ExamGeneratorConfig): string {
  const curr =
    EXAM_CURRICULUMS.find((c) => c.id === config.curriculum) || EXAM_CURRICULUMS[0];
  const langInfo =
    EXAM_LANGUAGES.find((l) => l.id === config.language) || EXAM_LANGUAGES[0];
  const totalQuestions = Math.max(sumQuestionCounts(config.questionCounts), 1);
  const styleObj = getVisualDesignStyleByLabel(config.imageDesignStyle);
  const sheetPrompts = buildIllustratedSheetPrompts(config);

  const typeBreakdown: string[] = [];
  if (config.questionCounts.pg > 0)
    typeBreakdown.push(
      `Pilihan Ganda (${config.pgOptionsCount} opsi A–${config.pgOptionsCount === 3 ? 'C' : config.pgOptionsCount === 4 ? 'D' : 'E'}): ${config.questionCounts.pg} soal`
    );
  if (config.questionCounts.isian > 0)
    typeBreakdown.push(`Isian Singkat: ${config.questionCounts.isian} soal`);
  if (config.questionCounts.essay > 0)
    typeBreakdown.push(`Essay / Uraian: ${config.questionCounts.essay} soal`);
  if (config.questionCounts.pgKompleks > 0)
    typeBreakdown.push(`PG Kompleks (Multi-Jawaban): ${config.questionCounts.pgKompleks} soal`);
  if (config.questionCounts.benarSalah > 0)
    typeBreakdown.push(`Benar / Salah: ${config.questionCounts.benarSalah} soal`);
  if (config.questionCounts.menjodohkan > 0)
    typeBreakdown.push(`Menjodohkan: ${config.questionCounts.menjodohkan} soal`);
  if (config.questionCounts.urutan > 0)
    typeBreakdown.push(`Urutan / Mengurutkan Langkah: ${config.questionCounts.urutan} soal`);
  if (config.questionCounts.isiTabel > 0)
    typeBreakdown.push(`Isi Tabel / Melengkapi Matriks: ${config.questionCounts.isiTabel} soal`);
  if (config.questionCounts.sebabAkibat > 0)
    typeBreakdown.push(`Sebab-Akibat (Hubungan Pernyataan & Alasan): ${config.questionCounts.sebabAkibat} soal`);

  const visualNotes: string[] = [];
  if (config.visualCounts.ilustrasi > 0)
    visualNotes.push(`${config.visualCounts.ilustrasi} soal disertai Gambar Ilustrasi AI`);
  if (config.visualCounts.diagram > 0)
    visualNotes.push(`${config.visualCounts.diagram} soal berbasis Diagram / Grafik / Tabel Data`);
  if (config.visualCounts.petaKonsep > 0)
    visualNotes.push(`${config.visualCounts.petaKonsep} soal melengkapi Peta Konsep visual`);

  const totalVisualSoal =
    config.visualCounts.ilustrasi +
    config.visualCounts.diagram +
    config.visualCounts.petaKonsep;

  const arabNote =
    config.language === 'arab'
      ? `\n- **KETENTUAN BAHASA ARAB HIJAIYAH**: WAJIB menulis seluruh stimulus bacaan, pertanyaan, dan pilihan jawaban (أ، ب، ج، د) menggunakan huruf Hijaiyah Arab yang fasih beserta harakat penting (syakal) agar mudah dibaca peserta didik.`
      : '';

  const refBlock =
    config.referenceMode !== 'none' && config.referenceText.trim()
      ? `\n\n[MATERI REFERENSI GURU (${config.referenceMode.toUpperCase()}${config.referenceFileName ? ` - ${config.referenceFileName}` : ''})]\nGunakan bacaan/referensi berikut sebagai sumber utama penyusunan stimulus dan butir soal:\n"""\n${config.referenceText.trim().slice(0, 4000)}\n"""`
      : '';

  const kopBlock = config.kopSoal?.enabled
    ? `\n- Kop Soal Resmi : ${config.kopSoal.institutionLine1} / ${config.kopSoal.institutionLine2} · ${config.schoolName.trim() || 'Sekolah'} · ${config.kopSoal.examHeaderTitle} TA ${config.kopSoal.academicYear} · Waktu ${config.kopSoal.durationText}`
    : '';

  const paperSpec = getExamPaperSpec(config.paperSize);

  const layoutModeInstruction =
    config.sheetLayoutMode === 'illustrated-lks'
      ? `Lembar Soal Bergambar Ilustratif ${paperSpec.label} (Gaya LKS / Canva Edukasi — dilengkapi Kop Sekolah, Identitas Siswa, Petunjuk Pengerjaan, Kisi-Kisi, stimulus gambar/diagram di dalam butir soal, dan kotak motivasi)`
      : `Naskah Soal SAS Standar Sekolah Resmi — Kertas ${paperSpec.fullLabel}, Margin Standar (2 cm), Font Times New Roman 12pt, Spasi 1,15 (Hitam-Putih Formal, Rapi, Siap Cetak & Siap Diperbanyak)`;

  const multiSheetInstruction =
    sheetPrompts.length > 1
      ? `Susun rapi sesuai ukuran kertas ${paperSpec.fullLabel} menjadi **${sheetPrompts.length} lembar** dengan nomor urut 1 s.d. ${totalQuestions} yang utuh dan tidak meloncat, serta **Kunci Jawaban WAJIB ditempatkan pada halaman terpisah**.`
      : `Susun tata letak proporsional pas pada ukuran kertas ${paperSpec.fullLabel} siap cetak dengan nomor urut benar (1 s.d. ${totalQuestions}) dan Kunci Jawaban di halaman terpisah.`;

  return `Anda adalah Pakar Asesmen Pendidikan Indonesia, Penulis Soal Standar SAS / TKA / ANBK / Kurikulum Nasional, sekaligus Penyusun Naskah Ujian Resmi Sekolah ${paperSpec.label} Siap Cetak & Download untuk ${config.targetAI.toUpperCase()}.

TUGAS UTAMA:
SUSUNKAN NASKAH SOAL SAS STANDAR SEKOLAH YANG RAPI, DETAIL MENYELURUH, DAN SIAP CETAK LANGSUNG / DOWNLOAD (.docx / PDF / cetak langsung)!

[KETENTUAN TIPOGRAFI, KERTAS ${paperSpec.label.toUpperCase()} & TATA LETAK BAKU SAS]
- Ukuran Kertas & Margin : Kertas **${paperSpec.fullLabel} Portrait**, **margin standar (20 mm / 2 cm)**
- Font & Spasi : **Times New Roman ukuran 12pt**, **spasi baris 1,15** (tabel isi boleh 11pt agar rapi)
- Mode Tampilan Lembar Soal : ${layoutModeInstruction}
- Aturan Penomoran & Halaman : ${multiSheetInstruction}
- Jika dijalankan pada AI yang mendukung Artifacts/Canvas/HTML-SVG (seperti Claude AI / ChatGPT / Gemini Canvas), render sekaligus sebagai **Dokumen Wordbook ${paperSpec.label} Siap Cetak (.html/.docx/PDF)** dengan Times New Roman 12pt, spasi 1,15, serta halaman Kunci Jawaban terpisah.

[IDENTITAS & KURIKULUM]
- Kurikulum Acuan : ${curr.descTitle} (${curr.tags.join(', ')})
- Nama Guru Penyusun : ${config.teacherName.trim() || 'Guru Mata Pelajaran'}
- Satuan Pendidikan / Sekolah : ${config.schoolName.trim() || 'Sekolah / Madrasah'}
- Jenjang & Kelas : ${EXAM_SCHOOL_STAGES[config.schoolStage].label} — ${config.gradeLabel}
- Mata Pelajaran : ${config.subject}
- Materi / Topik Pokok : ${config.topic}
- Tujuan Pembelajaran : ${config.learningObjective.trim() || 'Tentukan secara otomatis selaras topik & capaian jenjang'}
- Bahasa Pengantar Soal : ${langInfo.label}${arabNote}${kopBlock}

[KONFIGURASI SOAL & ASESMEN]
- Jenis Asesmen : ${config.assessmentType}
- Pendekatan Soal : ${config.approach}
- Jumlah Total Butir Soal : TEPAT ${totalQuestions} Butir Soal (berurutan 1 s.d. ${totalQuestions})
- Sebaran Bentuk Soal :
  * ${typeBreakdown.join('\n  * ')}
- Jumlah Opsi Pilihan Ganda : ${config.pgOptionsCount} Opsi (${config.pgOptionsCount === 3 ? 'A, B, C' : config.pgOptionsCount === 4 ? 'A, B, C, D' : 'A, B, C, D, E'})
- Pemerataan Kunci Jawaban PG : ${
    config.balanceAnswerKey
      ? 'WAJIB RATA — Distribusikan jawaban benar secara merata ke seluruh huruf opsi agar tidak menumpuk di satu huruf.'
      : 'Standar acak alami'
  }
- Proporsi Tingkat Kesulitan : Mudah ${config.difficulty.mudah}% | Sedang ${config.difficulty.sedang}% | Sulit ${config.difficulty.sulit}%
- Level Kognitif Target (Taksonomi Bloom) : ${config.cognitiveLevels.join(', ') || 'C2, C3, C4'}

[GAYA DESAIN GAMBAR & STIMULUS VISUAL TERPILIH]
- Jumlah Soal Bergambar / Visual : ${totalVisualSoal} butir (${
    config.includeDynamicImages && visualNotes.length > 0
      ? visualNotes.join('; ')
      : config.includeDynamicImages
      ? 'Sertakan stimulus visual kontekstual yang relevan'
      : 'Teks bersih tanpa gambar'
  })
- Gaya Desain Gambar Terpilih : ${styleObj.index}. ${styleObj.label}
- Arahan Gaya Visual Wajib : ${styleObj.promptDirective}${refBlock}

[SUSUNAN BERURUTAN WAJIB NASKAH SAS STANDAR SEKOLAH]
Susun dokumen secara berurutan tepat mengikuti alur berikut:
1. **Kop Sekolah**:
   - ${config.kopSoal?.institutionLine1 || ''}, ${config.kopSoal?.institutionLine2 || ''}, ${config.schoolName.trim() || 'Nama Sekolah'}, ${config.kopSoal?.schoolAddress || ''}, garis ganda resmi, Judul: ${config.kopSoal?.examHeaderTitle || config.assessmentType}, Tahun Ajaran ${config.kopSoal?.academicYear || '2026/2027'}, Mapel ${config.subject}, Kelas ${config.gradeLabel}, Waktu ${config.kopSoal?.durationText || '90 Menit'}.
2. **Identitas Siswa**:
   - Kotak/tabel rapi berisi: Nama Peserta Didik, Kelas / No. Absen, Hari / Tanggal, dan kolom Nilai / Paraf.
3. **Petunjuk Pengerjaan**:
   - Daftar singkat bernomor (1–4) standar ujian sekolah: berdoa, mengisi identitas, memeriksa kelengkapan jumlah & cetakan soal, serta mendahulukan soal yang dianggap mudah dan mengerjakan secara jujur/teliti.
${
  config.includeKisiKisi
    ? `4. **Kisi-Kisi Penyusunan Soal (Lengkap No. 1 s.d. ${totalQuestions})**:
   - Format tabel rapi berurutan nomor 1 s.d. ${totalQuestions}: \`No | Tujuan Pembelajaran / Indikator | Materi Pokok | Bentuk Soal | Level Kognitif | Tingkat Kesulitan | Bobot | Stimulus Visual\`.`
    : ''
}
5. **Naskah Soal (Nomor Urut 1 s.d. ${totalQuestions} Berurutan)**:
   - Kelompokkan dengan angka Romawi (I, II, III...) sesuai bentuk soal dengan **nomor butir berurutan utuh 1 s.d. ${totalQuestions}** (DILARANG menyingkat atau menulis "dst."), opsi jawaban tersusun rapi (A, B, C, D/E), spasi 1,15, font Times New Roman 12pt.
   - ${
     config.includeDynamicImages
       ? `Untuk setiap soal bergambar/diagram/peta konsep (total ${Math.max(totalVisualSoal, 1)} soal visual), tampilkan blok **[STIMULUS GAMBAR — Gaya: ${styleObj.label}]** berisi deskripsi visual rinci + data gambar yang diamati siswa.`
       : 'Gunakan bahasa instruksi soal yang jelas dan lugas.'
   }
${
  config.includeAnswerKey
    ? `6. **Kunci Jawaban & Pembahasan Detail (WAJIB DI HALAMAN TERPISAH)**:
   - Pisahkan dengan pemisah halaman baru (\`---PAGEBREAK---\`) agar tidak tercetak menyatu dengan lembar soal siswa.
   - Sajikan **Tabel Rekap Kunci Jawaban Cepat** (No. 1 s.d. ${totalQuestions}, Bentuk Soal, Kunci, Bobot Skor).
   - Sajikan **Pembahasan Menyeluruh Per Nomor** (No. 1 s.d. ${totalQuestions}) mencakup: Kunci Jawaban Benar, Konsep Inti, Langkah Analisis Penyelesaian, dan Catatan Pengecoh.`
    : ''
}
${
  config.includeScoringRubric
    ? `7. **Pedoman Penskoran, Rumus Nilai Akhir & KKTP (Menyatu di Bagian Kunci Jawaban)**:
   - Sertakan bobot skor per bentuk soal, rubrik penilaian uraian, rumus nilai akhir skala 0–100, serta kriteria ketuntasan KKTP.`
    : ''
}
${
  config.includeDynamicImages
    ? `8. **Prompt Hasil Jadi Lembar Soal Bergambar A4 (${sheetPrompts.length} Lembar)** & **Prompt Gambar Stimulus Per Butir**:
   - Sertakan prompt visual jadi untuk masing-masing lembar (${sheetPrompts.map((s) => `Lembar ${s.sheetNumber}: ${s.questionRangeLabel}`).join('; ')}) dengan gaya "${styleObj.label}".`
    : ''
}`;
}
