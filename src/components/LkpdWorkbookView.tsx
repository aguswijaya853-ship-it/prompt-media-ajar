import React, { useState, useRef, useEffect, useMemo } from 'react';
import { EducationLevel } from '../types';
import {
  ALL_LKPD_TYPES,
  ILLUSTRATION_STYLES,
  LKPD_PAGE_PRESETS,
  LKPD_QUESTION_PRESETS,
  QUIZ_EVALUATION_DATABASE,
  getDynamicIllustrationProfile,
} from '../data/curriculumData';
import { exportToWordDoc, exportToImage, exportToPdf } from '../utils/exportUtils';
import {
  Printer,
  Copy,
  Check,
  Sparkles,
  CheckCircle2,
  Smile,
  Meh,
  Frown,
  ZoomIn,
  ZoomOut,
  Tag,
  Palette,
  Image as ImageIcon,
  CheckSquare,
  ListOrdered,
  FileText,
  Download,
  Loader2,
  BookOpen,
  Hash,
  Minus,
  Plus,
  KeyRound,
  SlidersHorizontal,
  Eye,
  FlaskConical,
  Calculator,
  Languages,
  Compass,
  Cpu,
  HeartPulse,
  Lightbulb,
  HelpCircle,
  Edit3,
  RotateCcw,
} from 'lucide-react';

interface LkpdWorkbookViewProps {
  mode?: 'lkpd' | 'kuis';
  topic: string;
  subject: string;
  educationLevel: EducationLevel;
  gradeClass: string;
  learningObjectives?: string;
  lkpdType?: string;
  lkpdPageCount?: number;
  lkpdQuestionCount?: number;
  pictureActivities?: string[];
  includeExercises?: string[];
  illustrationStyle?: string;
  quizTypeName?: string;
  quizTitle?: string;
  showDynamicIllustrations?: boolean;
  includeAnswerKey?: boolean;
  onPageCountChange?: (count: number) => void;
  onQuestionCountChange?: (count: number) => void;
  onStyleChange?: (style: string) => void;
  onTypeChange?: (type: string) => void;
  onQuizTypeChange?: (quizType: string) => void;
  onQuizTitleChange?: (title: string) => void;
  onShowIllustrationsChange?: (val: boolean) => void;
  onIncludeAnswerKeyChange?: (val: boolean) => void;
  onClose?: () => void;
}

interface GeneratedQuestionItem {
  number: number;
  format: string;
  stem: string;
  options?: string[];
  matchingPairs?: { left: string; right: string }[];
  isTrueFalse?: boolean;
  isShortFill?: boolean;
  answerKey: string;
  explanation: string;
  maxScore: number;
  cognitiveLevel: string;
}

function resolveFormatsForQuizType(quizTypeName: string, fallbackFormats: string[]): string[] {
  const lower = (quizTypeName || '').toLowerCase();
  if (lower.includes('pilihan ganda kompleks')) {
    return ['Pilihan Ganda Kompleks', 'Pilihan Ganda'];
  }
  if (lower.includes('pilihan ganda') || lower.includes('diagnostik') || lower.includes('olimpiade')) {
    return ['Pilihan Ganda'];
  }
  if (lower.includes('menjodohkan') || lower.includes('benar/salah')) {
    return ['Menjodohkan', 'Benar / Salah'];
  }
  if (lower.includes('isian') || lower.includes('uraian') || lower.includes('studi kasus')) {
    return ['Isian Singkat', 'Uraian Singkat / Studi Kasus'];
  }
  if (lower.includes('teka-teki')) {
    return ['Isian Singkat / Teka-Teki', 'Menjodohkan'];
  }
  if (lower.includes('akm') || lower.includes('campuran') || lower.includes('sumatif') || lower.includes('sts') || lower.includes('sas')) {
    return ['Pilihan Ganda', 'Pilihan Ganda Kompleks', 'Menjodohkan', 'Benar / Salah', 'Uraian Singkat / Studi Kasus'];
  }
  return fallbackFormats.length > 0
    ? fallbackFormats
    : ['Pilihan Ganda', 'Isian Singkat', 'Uraian Singkat / Studi Kasus'];
}

function buildContextualQuestions(
  count: number,
  topic: string,
  subject: string,
  gradeClass: string,
  exerciseTypes: string[],
  mode: 'lkpd' | 'kuis',
  quizTypeName: string
): GeneratedQuestionItem[] {
  const activeFormats =
    mode === 'kuis'
      ? resolveFormatsForQuizType(quizTypeName, exerciseTypes)
      : exerciseTypes && exerciseTypes.length > 0
      ? exerciseTypes
      : ['Pilihan Ganda', 'Isian Singkat', 'Uraian Singkat / Studi Kasus'];

  const stemsPool = [
    `Perhatikan ilustrasi fenomena pada materi "${topic}"! Manakah pernyataan yang paling tepat menjelaskan konsep utamanya?`,
    `Berdasarkan pengamatan di sekitar sekolah, faktor utama yang memengaruhi proses pada "${topic}" adalah`,
    `Analisislah hubungan sebab-akibat yang terjadi apabila salah satu komponen dalam "${topic}" mengalami perubahan!`,
    `Mengapa pemahaman konsep "${topic}" dalam mata pelajaran ${subject} sangat bermanfaat bagi kehidupan sehari-hari siswa ${gradeClass}?`,
    `Amati urutan tahapan pada diagram visual! Urutan langkah atau proses yang benar terkait "${topic}" ditunjukkan oleh...`,
    `Seorang siswa melakukan pengamatan sederhana mengenai "${topic}". Kesimpulan logis yang sesuai dengan fakta tersebut adalah...`,
    `Pasangkanlah istilah penting pada materi "${topic}" berikut dengan fungsi atau contoh nyatanya secara tepat!`,
    `Tentukan apakah pernyataan mengenai karakteristik "${topic}" berikut Benar atau Salah beserta alasannya!`,
    `Jika kamu menemukan permasalahan nyata di lingkungan sekitar yang berkaitan dengan "${topic}", solusi logis apa yang dapat diterapkan?`,
    `Bandingkan persamaan dan perbedaan antara dua contoh penerapan "${topic}" yang sering kamu jumpai!`,
    `Berdasarkan stimulus visual dan informasi di atas, fakta kunci manakah yang mendukung pembuktian konsep "${topic}"?`,
    `Tuliskan istilah konsep yang tepat untuk melengkapi bagian utama pada skema "${topic}"`,
  ];

  const items: GeneratedQuestionItem[] = [];
  for (let i = 0; i < count; i++) {
    const num = i + 1;
    const format = activeFormats[i % activeFormats.length];
    const baseStem = stemsPool[i % stemsPool.length];
    const cognitiveCycle = ['C2 (Memahami)', 'C3 (Menerapkan)', 'C4 (Menganalisis)', 'C5 (Mengevaluasi)'];
    const cogLevel = cognitiveCycle[i % cognitiveCycle.length];

    if (format.includes('Pilihan Ganda Kompleks')) {
      items.push({
        number: num,
        format: 'PG Kompleks (>1 Benar)',
        stem: `${baseStem} (Berilah tanda centang ✓ pada pernyataan yang benar!)`,
        options: [
          `[  ] Menunjukkan ciri dan prinsip utama konsep "${topic}" secara langsung`,
          `[  ] Berkaitan erat dengan keteraturan konsep pada mata pelajaran ${subject}`,
          `[  ] Tidak memiliki hubungan sama sekali dengan kondisi lingkungan sekitar`,
          `[  ] Dapat diamati serta dibuktikan melalui langkah sistematis di kelas`,
        ],
        answerKey: 'Pernyataan 1, 2, dan 4 (✓)',
        explanation: `Pernyataan 1, 2, dan 4 benar secara konsep ${topic}; pernyataan 3 salah karena materi kontekstual selalu terhubung dengan lingkungan nyata.`,
        maxScore: 2,
        cognitiveLevel: cogLevel,
      });
    } else if (format.includes('Pilihan Ganda')) {
      const answerLetters = ['A', 'C', 'B', 'A'];
      const correctLetter = answerLetters[i % answerLetters.length];
      items.push({
        number: num,
        format: 'Pilihan Ganda',
        stem: baseStem,
        options: [
          `A. Prinsip dasar, komponen inti, dan fungsi utama dari ${topic}`,
          `B. Faktor kebetulan tanpa keterkaitan antarbagian konsep`,
          `C. Proses perubahan terukur yang memengaruhi hasil pengamatan ${topic}`,
          `D. Kesimpulan parsial tanpa bukti pengamatan yang sahih`,
        ],
        answerKey: correctLetter,
        explanation: `Opsi ${correctLetter} merangkum konsep inti ${topic} secara tepat dan logis sesuai prinsip ${subject}, sedangkan opsi pengecoh lainnya kurang lengkap/kurang tepat.`,
        maxScore: 1,
        cognitiveLevel: cogLevel,
      });
    } else if (format.includes('Benar')) {
      items.push({
        number: num,
        format: 'Benar / Salah Beralasan',
        stem: `Pernyataan: "Setiap bagian atau tahapan dalam konsep ${topic} saling berkaitan dan memengaruhi hasil akhir secara logis."`,
        isTrueFalse: true,
        answerKey: 'BENAR',
        explanation: `Benar, karena dalam ${subject}, konsep "${topic}" bekerja sebagai suatu keterkaitan sebab-akibat yang saling memengaruhi.`,
        maxScore: 2,
        cognitiveLevel: cogLevel,
      });
    } else if (format.includes('Menjodohkan')) {
      items.push({
        number: num,
        format: 'Menjodohkan Konsep',
        stem: `Hubungkan istilah materi "${topic}" di sebelah kiri dengan pasangan keterangan yang tepat di sebelah kanan!`,
        matchingPairs: [
          { left: `1) Komponen Inti (${topic})`, right: 'a. Bagian utama pembentuk konsep' },
          { left: '2) Mekanisme / Proses Kerja', right: 'b. Penerapan nyata di sekitar siswa' },
          { left: '3) Manfaat bagi Kehidupan', right: 'c. Urutan perubahan yang dapat diamati' },
        ],
        answerKey: '1 → a, 2 → c, 3 → b',
        explanation: `Komponen inti berpasangan dengan bagian utama (a), mekanisme kerja merujuk pada urutan perubahan (c), dan manfaat merujuk pada penerapan nyata (b).`,
        maxScore: 3,
        cognitiveLevel: cogLevel,
      });
    } else if (format.includes('Isian') || format.includes('Teka-Teki')) {
      items.push({
        number: num,
        format,
        stem: `${baseStem}:`,
        isShortFill: true,
        answerKey: `Konsep Inti ${topic}`,
        explanation: `Jawaban tepat merujuk langsung pada istilah kunci dalam materi ${topic} (${subject}).`,
        maxScore: 2,
        cognitiveLevel: cogLevel,
      });
    } else {
      items.push({
        number: num,
        format,
        stem: baseStem,
        answerKey: `Penjelasan logis tentang keterkaitan konsep & solusi nyata pada "${topic}".`,
        explanation: `Skor penuh diberikan bila siswa menguraikan penyebab, hubungan konsep ${topic}, serta contoh penerapan nyata secara runtut.`,
        maxScore: 4,
        cognitiveLevel: cogLevel,
      });
    }
  }
  return items;
}

const DynamicTopicIllustration: React.FC<{
  themeId: 'science' | 'math' | 'language' | 'social' | 'art' | 'tech' | 'sport' | 'general';
  styleLabel: string;
  compact?: boolean;
}> = ({ themeId, styleLabel, compact = false }) => {
  const sizeClass = compact ? 'w-12 h-12' : 'w-24 h-20';

  if (themeId === 'science') {
    return (
      <svg viewBox="0 0 120 96" className={sizeClass} aria-label={styleLabel}>
        <rect x="4" y="4" width="112" height="88" rx="14" fill="#ecfdf5" stroke="#6ee7b7" strokeWidth="2" />
        <path d="M48 20h24M54 20v20l-16 30a6 6 0 0 0 5.3 8.8h33.4A6 6 0 0 0 82 70L66 40V20" fill="#d1fae5" stroke="#059669" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M43 60h34l6 10a4 4 0 0 1-3.5 6H40.5a4 4 0 0 1-3.5-6l6-10Z" fill="#34d399" />
        <circle cx="56" cy="48" r="3" fill="#059669" />
        <circle cx="65" cy="34" r="2.5" fill="#10b981" />
        <path d="M88 30c6-7 15-5 15 3 0 9-9 14-15 14-2-6-2-12 0-17Z" fill="#22c55e" />
      </svg>
    );
  }
  if (themeId === 'math') {
    return (
      <svg viewBox="0 0 120 96" className={sizeClass} aria-label={styleLabel}>
        <rect x="4" y="4" width="112" height="88" rx="14" fill="#f0f9ff" stroke="#7dd3fc" strokeWidth="2" />
        <polygon points="22,74 52,22 82,74" fill="#bae6fd" stroke="#0284c7" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="84" cy="38" r="16" fill="#fde68a" stroke="#d97706" strokeWidth="2.5" />
        <path d="M84 38L84 22A16 16 0 0 1 99 44Z" fill="#f59e0b" />
        <rect x="20" y="76" width="80" height="8" rx="3" fill="#38bdf8" />
      </svg>
    );
  }
  if (themeId === 'language') {
    return (
      <svg viewBox="0 0 120 96" className={sizeClass} aria-label={styleLabel}>
        <rect x="4" y="4" width="112" height="88" rx="14" fill="#fffbeb" stroke="#fcd34d" strokeWidth="2" />
        <path d="M22 28c14-4 28-2 38 6v42c-10-6-24-8-38-4V28Z" fill="#fef3c7" stroke="#d97706" strokeWidth="2.8" strokeLinejoin="round" />
        <path d="M98 28c-14-4-28-2-38 6v42c10-6 24-8 38-4V28Z" fill="#ffffff" stroke="#d97706" strokeWidth="2.8" strokeLinejoin="round" />
        <path d="M30 40h20M30 50h18M68 40h20M68 50h18" stroke="#b45309" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="94" cy="20" r="8" fill="#fbbf24" />
      </svg>
    );
  }
  if (themeId === 'art') {
    return (
      <svg viewBox="0 0 120 96" className={sizeClass} aria-label={styleLabel}>
        <rect x="4" y="4" width="112" height="88" rx="14" fill="#fdf4ff" stroke="#e879f9" strokeWidth="2" />
        <path d="M60 18c22 0 38 14 38 30 0 12-10 18-20 18-6 0-8 4-6 9 2 6-4 9-12 9-20 0-38-15-38-34s16-32 38-32Z" fill="#fae8ff" stroke="#a21caf" strokeWidth="2.8" />
        <circle cx="44" cy="38" r="5.5" fill="#ef4444" />
        <circle cx="62" cy="31" r="5.5" fill="#eab308" />
        <circle cx="78" cy="40" r="5.5" fill="#3b82f6" />
        <circle cx="42" cy="54" r="5.5" fill="#10b981" />
      </svg>
    );
  }
  if (themeId === 'tech') {
    return (
      <svg viewBox="0 0 120 96" className={sizeClass} aria-label={styleLabel}>
        <rect x="4" y="4" width="112" height="88" rx="14" fill="#eef2ff" stroke="#a5b4fc" strokeWidth="2" />
        <rect x="24" y="20" width="72" height="46" rx="8" fill="#e0e7ff" stroke="#4f46e5" strokeWidth="2.8" />
        <path d="M44 36l-8 7 8 7M76 36l8 7-8 7M64 33l-8 20" stroke="#4338ca" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M46 76h28M60 66v10" stroke="#4f46e5" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (themeId === 'sport') {
    return (
      <svg viewBox="0 0 120 96" className={sizeClass} aria-label={styleLabel}>
        <rect x="4" y="4" width="112" height="88" rx="14" fill="#fff7ed" stroke="#fdba74" strokeWidth="2" />
        <circle cx="60" cy="48" r="24" fill="#fed7aa" stroke="#ea580c" strokeWidth="3" />
        <path d="M44 48h32M60 32v32" stroke="#c2410c" strokeWidth="3" strokeLinecap="round" />
        <path d="M24 72c12-10 24 0 36-8s24 2 36-8" stroke="#fb923c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (themeId === 'social') {
    return (
      <svg viewBox="0 0 120 96" className={sizeClass} aria-label={styleLabel}>
        <rect x="4" y="4" width="112" height="88" rx="14" fill="#f0fdfa" stroke="#5eead4" strokeWidth="2" />
        <circle cx="60" cy="48" r="24" fill="#ccfbf1" stroke="#0d9488" strokeWidth="2.8" />
        <ellipse cx="60" cy="48" rx="11" ry="24" fill="none" stroke="#0d9488" strokeWidth="2" />
        <path d="M36 48h48M40 36h40M40 60h40" stroke="#0f766e" strokeWidth="2" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 96" className={sizeClass} aria-label={styleLabel}>
      <rect x="4" y="4" width="112" height="88" rx="14" fill="#faf5ff" stroke="#d8b4fe" strokeWidth="2" />
      <circle cx="60" cy="42" r="18" fill="#fef08a" stroke="#ca8a04" strokeWidth="2.8" />
      <path d="M52 64h16M54 71h12" stroke="#7e22ce" strokeWidth="3" strokeLinecap="round" />
      <path d="M60 15v6M34 26l4 4M86 26l-4 4" stroke="#a855f7" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
};

const QuestionDynamicIcon: React.FC<{
  themeId: 'science' | 'math' | 'language' | 'social' | 'art' | 'tech' | 'sport' | 'general';
  format: string;
}> = ({ themeId, format }) => {
  if (format.includes('Menjodohkan')) return <ListOrdered className="w-3.5 h-3.5 text-purple-600 shrink-0" />;
  if (format.includes('PG Kompleks')) return <CheckSquare className="w-3.5 h-3.5 text-teal-600 shrink-0" />;
  if (format.includes('Benar')) return <HelpCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />;

  switch (themeId) {
    case 'science':
      return <FlaskConical className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    case 'math':
      return <Calculator className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
    case 'language':
      return <Languages className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
    case 'art':
      return <Palette className="w-3.5 h-3.5 text-fuchsia-600 shrink-0" />;
    case 'tech':
      return <Cpu className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
    case 'sport':
      return <HeartPulse className="w-3.5 h-3.5 text-orange-600 shrink-0" />;
    case 'social':
      return <Compass className="w-3.5 h-3.5 text-teal-600 shrink-0" />;
    default:
      return <Lightbulb className="w-3.5 h-3.5 text-purple-600 shrink-0" />;
  }
};

export const LkpdWorkbookView: React.FC<LkpdWorkbookViewProps> = ({
  mode = 'lkpd',
  topic,
  subject,
  educationLevel,
  gradeClass,
  learningObjectives,
  lkpdType = 'LKPD Eksperimen',
  lkpdPageCount = 2,
  lkpdQuestionCount = 10,
  pictureActivities = ['Mengamati gambar', 'Mengisi jawaban', 'Memberi label pada gambar'],
  includeExercises = ['Pilihan Ganda', 'Isian Singkat'],
  illustrationStyle = 'Kartun Edukatif',
  quizTypeName = 'Pilihan Ganda HOTS (Analisis & Penalaran C4–C6)',
  quizTitle = '',
  showDynamicIllustrations = true,
  includeAnswerKey = true,
  onPageCountChange,
  onQuestionCountChange,
  onStyleChange,
  onTypeChange,
  onQuizTypeChange,
  onQuizTitleChange,
  onShowIllustrationsChange,
  onIncludeAnswerKeyChange,
}) => {
  const isKuisMode = mode === 'kuis';

  const [activeType, setActiveType] = useState<string>(lkpdType);
  const [activeQuizType, setActiveQuizType] = useState<string>(quizTypeName);
  const [activeStyle, setActiveStyle] = useState<string>(illustrationStyle);
  const [activePageCount, setActivePageCount] = useState<number>(lkpdPageCount);
  const [activeQuestionCount, setActiveQuestionCount] = useState<number>(lkpdQuestionCount);
  const [activeShowIllustrations, setActiveShowIllustrations] = useState<boolean>(
    showDynamicIllustrations
  );
  const [activeIncludeAnswerKey, setActiveIncludeAnswerKey] = useState<boolean>(
    isKuisMode ? includeAnswerKey : true
  );
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [copied, setCopied] = useState<boolean>(false);
  const [selectedMood, setSelectedMood] = useState<'senang' | 'cukup' | 'bantuan'>('senang');
  const [exportingType, setExportingType] = useState<'word' | 'image' | 'pdf' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');

  // Print Preview & Pre-Print Material Adjustment state
  const [showPrintPreviewPanel, setShowPrintPreviewPanel] = useState<boolean>(false);
  const [printScope, setPrintScope] = useState<'all' | 'questions_only' | 'answers_only'>('all');
  const [schoolName, setSchoolName] = useState<string>('Sekolah Penggerak Kurikulum Merdeka');
  const [customHeaderTitle, setCustomHeaderTitle] = useState<string>(
    quizTitle || (isKuisMode ? `${quizTypeName.split('(')[0].trim()}: ${topic}` : topic)
  );
  const [examDurationLabel, setExamDurationLabel] = useState<string>(
    QUIZ_EVALUATION_DATABASE.find((q) => q.name === quizTypeName)?.defaultDuration || '45 Menit'
  );
  const [questionOverrides, setQuestionOverrides] = useState<
    Record<number, { stem?: string; answerKey?: string }>
  >({});

  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveType(lkpdType);
  }, [lkpdType]);

  useEffect(() => {
    setActiveQuizType(quizTypeName);
    const matchedPreset = QUIZ_EVALUATION_DATABASE.find((q) => q.name === quizTypeName);
    if (matchedPreset) {
      setExamDurationLabel(matchedPreset.defaultDuration);
    }
  }, [quizTypeName]);

  useEffect(() => {
    setActiveStyle(illustrationStyle);
  }, [illustrationStyle]);

  useEffect(() => {
    setActivePageCount(lkpdPageCount);
  }, [lkpdPageCount]);

  useEffect(() => {
    setActiveQuestionCount(lkpdQuestionCount);
  }, [lkpdQuestionCount]);

  useEffect(() => {
    setActiveShowIllustrations(showDynamicIllustrations);
  }, [showDynamicIllustrations]);

  useEffect(() => {
    setActiveIncludeAnswerKey(includeAnswerKey);
  }, [includeAnswerKey]);

  useEffect(() => {
    if (quizTitle && quizTitle.trim()) {
      setCustomHeaderTitle(quizTitle.trim());
    } else if (isKuisMode) {
      setCustomHeaderTitle(`${activeQuizType.split('(')[0].trim()}: ${topic}`);
    } else {
      setCustomHeaderTitle(topic);
    }
  }, [quizTitle, isKuisMode, activeQuizType, topic]);

  const illustrationProfile = useMemo(
    () => getDynamicIllustrationProfile(subject, topic),
    [subject, topic]
  );

  const updatePageCount = (val: number) => {
    const clamped = Math.max(1, Math.min(15, val || 1));
    setActivePageCount(clamped);
    onPageCountChange?.(clamped);
  };

  const updateQuestionCount = (val: number) => {
    const clamped = Math.max(1, Math.min(50, val || 1));
    setActiveQuestionCount(clamped);
    onQuestionCountChange?.(clamped);
  };

  const handleTypeSelect = (val: string) => {
    setActiveType(val);
    onTypeChange?.(val);
  };

  const handleQuizTypeSelect = (val: string) => {
    setActiveQuizType(val);
    onQuizTypeChange?.(val);
    const matchedPreset = QUIZ_EVALUATION_DATABASE.find((q) => q.name === val);
    if (matchedPreset) {
      setExamDurationLabel(matchedPreset.defaultDuration);
    }
    const nextTitle = `${val.split('(')[0].trim()}: ${topic}`;
    setCustomHeaderTitle(nextTitle);
    onQuizTitleChange?.(nextTitle);
  };

  const handleStyleSelect = (val: string) => {
    setActiveStyle(val);
    onStyleChange?.(val);
  };

  const toggleIllustrations = () => {
    const next = !activeShowIllustrations;
    setActiveShowIllustrations(next);
    onShowIllustrationsChange?.(next);
  };

  const toggleAnswerKey = () => {
    const next = !activeIncludeAnswerKey;
    setActiveIncludeAnswerKey(next);
    onIncludeAnswerKeyChange?.(next);
  };

  const baseQuestions = useMemo(
    () =>
      buildContextualQuestions(
        activeQuestionCount,
        topic,
        subject,
        gradeClass,
        includeExercises,
        mode,
        activeQuizType
      ),
    [activeQuestionCount, topic, subject, gradeClass, includeExercises, mode, activeQuizType]
  );

  const generatedQuestions = useMemo(
    () =>
      baseQuestions.map((q) => {
        const override = questionOverrides[q.number];
        return {
          ...q,
          stem: override?.stem !== undefined ? override.stem : q.stem,
          answerKey: override?.answerKey !== undefined ? override.answerKey : q.answerKey,
        };
      }),
    [baseQuestions, questionOverrides]
  );

  const totalMaxScore = useMemo(
    () => generatedQuestions.reduce((sum, q) => sum + q.maxScore, 0),
    [generatedQuestions]
  );

  // Distribute questions cleanly across activePageCount pages
  const pagesQuestionBuckets = useMemo(() => {
    if (activePageCount <= 1) {
      return [generatedQuestions];
    }
    const buckets: GeneratedQuestionItem[][] = Array.from(
      { length: activePageCount },
      () => []
    );

    if (isKuisMode) {
      // In Kuis mode, Page 1 takes the first few questions below header & stimulus too!
      const perPage = Math.ceil(generatedQuestions.length / activePageCount);
      let cursor = 0;
      for (let p = 0; p < activePageCount; p++) {
        const take =
          p === 0
            ? Math.max(1, Math.min(perPage, Math.floor(perPage * 0.7) || 3))
            : p === activePageCount - 1
            ? generatedQuestions.length - cursor
            : Math.ceil((generatedQuestions.length - cursor) / (activePageCount - p));
        buckets[p] = generatedQuestions.slice(cursor, cursor + Math.max(0, take));
        cursor += Math.max(0, take);
      }
      return buckets;
    }

    const remainingPages = activePageCount - 1;
    const perRemainingPage = Math.ceil(generatedQuestions.length / remainingPages);

    let cursor = 0;
    for (let p = 1; p < activePageCount; p++) {
      const sliceCount =
        p === activePageCount - 1
          ? generatedQuestions.length - cursor
          : perRemainingPage;
      buckets[p] = generatedQuestions.slice(cursor, cursor + Math.max(0, sliceCount));
      cursor += Math.max(0, sliceCount);
    }
    return buckets;
  }, [generatedQuestions, activePageCount, isKuisMode]);

  const showNotice = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopyText = () => {
    const questionsText = generatedQuestions
      .map((q) => {
        if (q.options) {
          return `${q.number}. [${q.format}] ${q.stem}\n   ${q.options.join('\n   ')}`;
        }
        if (q.matchingPairs) {
          return `${q.number}. [${q.format}] ${q.stem}\n   ${q.matchingPairs
            .map((m) => `${m.left}  <--->  ${m.right}`)
            .join('\n   ')}`;
        }
        if (q.isTrueFalse) {
          return `${q.number}. [${q.format}] ${q.stem}\n   Pilihan: [  ] Benar   [  ] Salah | Alasan: ...........................................`;
        }
        return `${q.number}. [${q.format}] ${q.stem}\n   Jawaban: ....................................................................................`;
      })
      .join('\n\n');

    const answerKeysText = activeIncludeAnswerKey
      ? `\n\nKUNCI JAWABAN & PEMBAHASAN\n` +
        generatedQuestions
          .map((q) => `${q.number}. [${q.answerKey}] — ${q.explanation} (Skor Maks: ${q.maxScore})`)
          .join('\n')
      : '';

    const headerDocTitle = isKuisMode
      ? `${customHeaderTitle} (${activeQuizType})`
      : `${activeType} - ${customHeaderTitle}`;

    const textContent = `${headerDocTitle}
Ukuran kertas : A4 (21 cm × 29,7 cm) Portrait
Jumlah Halaman : ${activePageCount} Halaman Soal${activeIncludeAnswerKey ? ' + 1 Halaman Kunci Jawaban' : ''}
Jumlah Soal : ${activeQuestionCount} Butir Soal
Gaya Gambar & Ikon Ilustrasi : ${activeStyle} (${illustrationProfile.label})
Jenjang & Kelas : ${gradeClass} (${educationLevel})
Mata Pelajaran : ${subject}
Materi Pokok : ${topic}
Tujuan Pembelajaran : ${
      learningObjectives && learningObjectives.trim()
        ? learningObjectives.trim()
        : `Peserta didik mampu memahami materi "${topic}" secara jelas, sederhana, dan kontekstual.`
    }

DAFTAR ${activeQuestionCount} BUTIR SOAL:
${questionsText}${answerKeysText}`;

    navigator.clipboard.writeText(textContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadWord = () => {
    try {
      setExportingType('word');
      const questionsMarkdown = generatedQuestions
        .map((q) => {
          if (q.options) {
            return `${q.number}. **(${q.format})** ${q.stem}\n${q.options.map((o) => `   - ${o}`).join('\n')}`;
          }
          if (q.matchingPairs) {
            return `${q.number}. **(${q.format})** ${q.stem}\n${q.matchingPairs
              .map((m) => `   - ${m.left} ➔ ${m.right}`)
              .join('\n')}`;
          }
          if (q.isTrueFalse) {
            return `${q.number}. **(${q.format})** ${q.stem}\n   - [ ] Benar   [ ] Salah\n   - *Alasan*: ..................................................................................`;
          }
          return `${q.number}. **(${q.format})** ${q.stem}\n   - *Jawaban Siswa*: ..................................................................................`;
        })
        .join('\n\n');

      const answerKeyMarkdown = activeIncludeAnswerKey
        ? `\n\n### 🔑 Kunci Jawaban, Pembahasan & Pedoman Penskoran\n| No | Bentuk Soal | Kunci Jawaban | Skor Maks | Pembahasan Singkat |\n| :--- | :--- | :--- | :--- | :--- |\n${generatedQuestions
            .map(
              (q) =>
                `| ${q.number} | ${q.format} | **${q.answerKey}** | ${q.maxScore} | ${q.explanation} |`
            )
            .join('\n')}\n\n- **Rumus Nilai Akhir**: \`Nilai = (Total Skor Perolehan / ${totalMaxScore}) × 100\``
        : '';

      const textContent = `
# ${isKuisMode ? customHeaderTitle : `LEMBAR KERJA PESERTA DIDIK (LKPD) - ${activePageCount} HALAMAN A4`}
**Mata Pelajaran:** ${subject} | **Kelas/Fase:** ${gradeClass} (${educationLevel})
**Topik / Materi Pokok:** ${topic}
**Jenis:** ${isKuisMode ? activeQuizType : activeType} | **Gaya Ilustrasi:** ${activeStyle}
**Target Volume:** ${activePageCount} Halaman A4 • ${activeQuestionCount} Butir Soal

---

### 🎯 1. Tujuan Pembelajaran
- ${
        learningObjectives && learningObjectives.trim()
          ? learningObjectives.trim()
          : `Peserta didik mampu menelaah dan memahami konsep esensial materi **${topic}** dengan tepat.`
      }

### ✍️ 2. Daftar ${activeQuestionCount} Butir Soal (${isKuisMode ? activeQuizType : includeExercises.join(', ')})
${questionsMarkdown}${answerKeyMarkdown}`.trim();

      exportToWordDoc(
        `${isKuisMode ? 'Kuis-Evaluasi' : 'LKPD'}-${topic}-${gradeClass}-${activeQuestionCount}Soal`,
        textContent,
        {
          title: customHeaderTitle,
          topic,
          subject,
          gradeClass,
          categoryTitle: isKuisMode ? `Kuis: ${activeQuizType}` : `${activeType} • ${activeStyle}`,
        }
      );
    } catch (e) {
      console.error(e);
      showNotice('Gagal mengekspor dokumen Word.');
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadImage = async () => {
    if (!sheetRef.current) return;
    try {
      setExportingType('image');
      await exportToImage(
        sheetRef.current,
        `${isKuisMode ? 'Kuis-A4' : 'LKPD'}-${topic}-${gradeClass}-${activeQuestionCount}Soal`,
        'png'
      );
    } catch (e) {
      console.error(e);
      showNotice('Gagal mengekspor foto dokumen.');
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!sheetRef.current) return;
    try {
      setExportingType('pdf');
      await exportToPdf(
        sheetRef.current,
        `${isKuisMode ? 'Kuis-Siap-Cetak' : 'LKPD'}-${topic}-${gradeClass}-${activeQuestionCount}Soal`
      );
      showNotice('File PDF siap cetak A4 berhasil diunduh!');
    } catch (e) {
      console.error(e);
      showNotice('Gagal mengekspor PDF.');
    } finally {
      setExportingType(null);
    }
  };

  const renderQuestionCard = (q: GeneratedQuestionItem) => (
    <div
      key={q.number}
      className="bg-slate-50/90 p-3 rounded-xl border border-slate-200 space-y-1.5 text-xs"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-bold text-slate-800 leading-relaxed flex items-start gap-1.5">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-emerald-600 text-white text-[10px] font-black shrink-0 mt-0.5">
            {q.number}
          </span>
          {activeShowIllustrations && (
            <span className="mt-0.5">
              <QuestionDynamicIcon themeId={illustrationProfile.themeId} format={q.format} />
            </span>
          )}
          <span>{q.stem}</span>
        </span>
        <span className="text-[10px] font-semibold text-slate-500 shrink-0 bg-white px-2 py-0.5 rounded-md border border-slate-200">
          {q.format}
        </span>
      </div>

      {q.options && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-6 pt-0.5 text-slate-700">
          {q.options.map((opt) => (
            <div key={opt} className="bg-white px-2.5 py-1 rounded-lg border border-slate-200/80">
              {opt}
            </div>
          ))}
        </div>
      )}

      {q.matchingPairs && (
        <div className="pl-6 pt-1 space-y-1">
          {q.matchingPairs.map((pair) => (
            <div key={pair.left} className="flex items-center justify-between gap-2 text-[11px]">
              <span className="bg-white px-2 py-0.5 rounded border border-slate-200 font-semibold text-slate-700">
                {pair.left}
              </span>
              <span className="text-slate-400">• • • • •</span>
              <span className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700">
                {pair.right}
              </span>
            </div>
          ))}
        </div>
      )}

      {q.isTrueFalse && (
        <div className="pl-6 pt-1 space-y-1.5 text-slate-700">
          <div className="flex items-center gap-4 font-semibold">
            <span className="inline-flex items-center gap-1 bg-white px-2.5 py-0.5 rounded border border-slate-200">
              □ Benar
            </span>
            <span className="inline-flex items-center gap-1 bg-white px-2.5 py-0.5 rounded border border-slate-200">
              □ Salah
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span>Alasan singkat:</span>
            <div className="flex-1 border-b border-dotted border-slate-400 h-4"></div>
          </div>
        </div>
      )}

      {q.isShortFill && (
        <div className="pl-6 pt-1 flex items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-600">Jawaban:</span>
          <div className="flex-1 border-b-2 border-dotted border-slate-400 h-5"></div>
        </div>
      )}

      {!q.options && !q.matchingPairs && !q.isTrueFalse && !q.isShortFill && (
        <div className="pl-6 pt-1 space-y-2">
          <div className="border-b border-dotted border-slate-400 h-4"></div>
          <div className="border-b border-dotted border-slate-400 h-4"></div>
        </div>
      )}
    </div>
  );

  const shouldRenderQuestions = printScope !== 'answers_only';
  const shouldRenderAnswerKeyPage = activeIncludeAnswerKey && printScope !== 'questions_only';
  const totalPrintedPagesCount =
    (shouldRenderQuestions ? activePageCount : 0) + (shouldRenderAnswerKeyPage ? 1 : 0);

  return (
    <div className="space-y-5">
      {/* Top Action Bar (Hidden during print) */}
      <div className="print:hidden bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 mb-1 flex-wrap">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>
              {isKuisMode
                ? 'Kuis & Evaluasi A4 Tersinkron + Kunci Jawaban'
                : 'Format Cetak A4 Portrait Full-Color'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{totalPrintedPagesCount} Halaman Siap Cetak</span>
            <span aria-hidden="true">·</span>
            <span>{activeQuestionCount} Soal</span>
          </div>
          <h2 className="text-lg sm:text-xl font-black text-slate-800 leading-tight">
            {customHeaderTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {subject} · {gradeClass} · {isKuisMode ? activeQuizType : activeType} ·{' '}
            {activeShowIllustrations ? `Ilustrasi ${activeStyle}` : 'Mode Teks Bersih'}
          </p>
          {statusMessage && (
            <p className="text-xs text-emerald-700 font-bold mt-1">{statusMessage}</p>
          )}
        </div>

        {/* Buttons & Export Options */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Zoom controls */}
          <div className="hidden sm:flex items-center gap-1 bg-slate-100 rounded-xl p-1 border border-slate-200 text-xs font-bold text-slate-600 tabular-nums">
            <button
              onClick={() => setZoomLevel(Math.max(75, zoomLevel - 10))}
              className="p-1.5 hover:bg-white rounded-lg transition"
              title="Perkecil"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5">{zoomLevel}%</span>
            <button
              onClick={() => setZoomLevel(Math.min(125, zoomLevel + 10))}
              className="p-1.5 hover:bg-white rounded-lg transition"
              title="Perbesar"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowPrintPreviewPanel(!showPrintPreviewPanel)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-extrabold transition whitespace-nowrap ${
              showPrintPreviewPanel
                ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
            }`}
            title="Pratinjau & sesuaikan materi sebelum dikirim ke printer atau PDF"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Pratinjau &amp; Sesuaikan Cetak</span>
          </button>

          <button
            onClick={handleCopyText}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold transition whitespace-nowrap"
            title="Salin teks ke clipboard"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-green-600" />
                <span className="text-green-600">Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Teks</span>
              </>
            )}
          </button>

          {/* Export 1: Document Word (.doc) */}
          <button
            onClick={handleDownloadWord}
            disabled={exportingType !== null}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-extrabold transition active:scale-95 disabled:opacity-50 whitespace-nowrap"
            title="Unduh dokumen Word yang siap diedit"
          >
            {exportingType === 'word' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
            ) : (
              <FileText className="w-3.5 h-3.5 text-blue-700" />
            )}
            <span>Word (.doc)</span>
          </button>

          {/* Export 2: Photo / Image (PNG) */}
          <button
            onClick={handleDownloadImage}
            disabled={exportingType !== null}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 text-xs font-extrabold transition active:scale-95 disabled:opacity-50 whitespace-nowrap"
            title="Unduh foto/gambar berkualitas tinggi format PNG"
          >
            {exportingType === 'image' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-700" />
            ) : (
              <ImageIcon className="w-3.5 h-3.5 text-purple-700" />
            )}
            <span>Foto (PNG)</span>
          </button>

          {/* Export 3: PDF Document (.pdf) Ready to Print */}
          <button
            onClick={handleDownloadPdf}
            disabled={exportingType !== null}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-xs transition active:scale-95 disabled:opacity-50 whitespace-nowrap"
            title="Unduh file PDF A4 multi-halaman siap cetak"
          >
            {exportingType === 'pdf' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
            ) : (
              <Download className="w-3.5 h-3.5 text-white" />
            )}
            <span>Ekspor PDF Siap Cetak</span>
          </button>

          {/* Print dialog */}
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm hover:shadow transition active:scale-95 whitespace-nowrap"
            title="Kirim langsung ke perangkat printer"
          >
            <Printer className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Cetak A4</span>
          </button>
        </div>
      </div>

      {/* Pratinjau Cetak & Penyesuaian Materi Sebelum Dikirim ke Printer */}
      {showPrintPreviewPanel && (
        <div className="print:hidden bg-amber-50/90 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200 pb-3">
            <div>
              <h3 className="text-sm font-black text-amber-950 flex items-center gap-2">
                <Eye className="w-4 h-4 text-amber-700" />
                <span>Pratinjau &amp; Penyesuaian Materi Sebelum Cetak / Ekspor PDF</span>
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                Sesuaikan judul, identitas sekolah, cakupan halaman cetak, atau ubah teks soal &amp; kunci jawaban sebelum dikirim ke perangkat printer.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={exportingType !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh PDF ({totalPrintedPagesCount} Hal)</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold transition"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Kirim ke Printer</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Judul Dokumen pada Header A4:
              </label>
              <input
                type="text"
                value={customHeaderTitle}
                onChange={(e) => {
                  setCustomHeaderTitle(e.target.value);
                  onQuizTitleChange?.(e.target.value);
                }}
                className="w-full bg-white border border-amber-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Nama Sekolah / Lembaga:
              </label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full bg-white border border-amber-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Cakupan Halaman yang Dicetak / PDF:
              </label>
              <select
                value={printScope}
                onChange={(e) =>
                  setPrintScope(e.target.value as 'all' | 'questions_only' | 'answers_only')
                }
                className="w-full bg-white border border-amber-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-hidden"
              >
                <option value="all">
                  Semua Lengkap (Lembar Soal + Kunci Jawaban)
                </option>
                <option value="questions_only">
                  Hanya Lembar Soal Siswa (Tanpa Kunci)
                </option>
                <option value="answers_only">
                  Hanya Lembar Kunci Jawaban &amp; Skor Guru
                </option>
              </select>
            </div>
          </div>

          {/* Inline Pre-Print Editor for Individual Questions & Answer Keys */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5 text-amber-700" />
                <span>Sesuaikan Butir Soal &amp; Kunci Jawaban Sebelum Cetak:</span>
              </span>
              {Object.keys(questionOverrides).length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuestionOverrides({})}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Kembalikan Teks Bawaan</span>
                </button>
              )}
            </div>

            <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
              {generatedQuestions.map((q) => (
                <div
                  key={q.number}
                  className="bg-white rounded-xl p-2.5 border border-amber-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <div className="sm:col-span-8 flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                      {q.number}
                    </span>
                    <input
                      type="text"
                      value={q.stem}
                      onChange={(e) =>
                        setQuestionOverrides((prev) => ({
                          ...prev,
                          [q.number]: { ...prev[q.number], stem: e.target.value },
                        }))
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-800 focus:outline-hidden"
                    />
                  </div>
                  <div className="sm:col-span-4 flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-amber-800 shrink-0">Kunci:</span>
                    <input
                      type="text"
                      value={q.answerKey}
                      onChange={(e) =>
                        setQuestionOverrides((prev) => ({
                          ...prev,
                          [q.number]: { ...prev[q.number], answerKey: e.target.value },
                        }))
                      }
                      className="w-full bg-amber-50/70 border border-amber-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 focus:outline-hidden"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Selectors Toolbar (Hidden during print) */}
      <div className="print:hidden bg-slate-100 p-3.5 rounded-2xl border border-slate-200 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. Jenis Kuis (in Kuis mode) or Jenis LKPD (in LKPD mode) */}
          <div className="space-y-1">
            <label className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700">
              <Tag className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isKuisMode ? 'Nama / Jenis Kuis (Database):' : 'Jenis LKPD:'}</span>
            </label>
            {isKuisMode ? (
              <select
                value={activeQuizType}
                onChange={(e) => handleQuizTypeSelect(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              >
                {QUIZ_EVALUATION_DATABASE.map((qt) => (
                  <option key={qt.id} value={qt.name}>
                    {qt.name}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={activeType}
                onChange={(e) => handleTypeSelect(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              >
                {ALL_LKPD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* 2. Gaya Seni Ilustrasi & Ikon Dinamis */}
          <div className="space-y-1">
            <label className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700">
              <Palette className="w-3.5 h-3.5 text-purple-600" />
              <span>Gaya Gambar &amp; Ikon Dinamis:</span>
            </label>
            <select
              value={activeStyle}
              onChange={(e) => handleStyleSelect(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-500"
            >
              {ILLUSTRATION_STYLES.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name} ({s.badge})
                </option>
              ))}
            </select>
          </div>

          {/* 3. Jumlah Halaman A4 */}
          <div className="space-y-1">
            <label className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700">
              <BookOpen className="w-3.5 h-3.5 text-sky-600" />
              <span>Jumlah Halaman Soal A4:</span>
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updatePageCount(activePageCount - 1)}
                disabled={activePageCount <= 1}
                className="p-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-slate-700"
                title="Kurangi halaman"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <select
                value={activePageCount}
                onChange={(e) => updatePageCount(Number(e.target.value))}
                className="flex-1 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800 tabular-nums focus:outline-hidden focus:ring-2 focus:ring-sky-500"
              >
                {Array.from({ length: 15 }, (_, idx) => idx + 1).map((num) => {
                  const preset = LKPD_PAGE_PRESETS.find((p) => p.count === num);
                  return (
                    <option key={num} value={num}>
                      {num} Halaman{preset ? ` (${preset.desc})` : ''}
                    </option>
                  );
                })}
              </select>
              <button
                type="button"
                onClick={() => updatePageCount(activePageCount + 1)}
                disabled={activePageCount >= 15}
                className="p-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-slate-700"
                title="Tambah halaman"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 4. Jumlah Butir Soal */}
          <div className="space-y-1">
            <label className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700">
              <Hash className="w-3.5 h-3.5 text-amber-600" />
              <span>Jumlah Butir Soal (Tersinkron):</span>
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateQuestionCount(activeQuestionCount - 1)}
                disabled={activeQuestionCount <= 1}
                className="p-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-slate-700"
                title="Kurangi soal"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="number"
                min={1}
                max={50}
                value={activeQuestionCount}
                onChange={(e) => updateQuestionCount(Number(e.target.value))}
                className="w-16 text-center bg-white border border-slate-300 rounded-xl px-2 py-1.5 text-xs font-extrabold text-slate-800 tabular-nums focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              />
              <select
                value={
                  LKPD_QUESTION_PRESETS.some((p) => p.count === activeQuestionCount)
                    ? activeQuestionCount
                    : ''
                }
                onChange={(e) => {
                  if (e.target.value) updateQuestionCount(Number(e.target.value));
                }}
                className="flex-1 bg-white border border-slate-300 rounded-xl px-2 py-1.5 text-xs font-bold text-slate-700 focus:outline-hidden"
              >
                <option value="" disabled>
                  Pilih Cepat
                </option>
                {LKPD_QUESTION_PRESETS.map((p) => (
                  <option key={p.count} value={p.count}>
                    {p.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => updateQuestionCount(activeQuestionCount + 1)}
                disabled={activeQuestionCount >= 50}
                className="p-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-slate-700"
                title="Tambah soal"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Toggle Row for Gambar/Ikon Dinamis & Kunci Jawaban */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleIllustrations}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
                activeShowIllustrations
                  ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>
                {activeShowIllustrations
                  ? '✓ Gambar & Ikon Ilustrasi Dinamis Aktif'
                  : '+ Aktifkan Gambar & Ikon Ilustrasi'}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleAnswerKey}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
                activeIncludeAnswerKey
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>
                {activeIncludeAnswerKey
                  ? '✓ Sertakan Halaman Kunci Jawaban & Pembahasan'
                  : '+ Tambah Halaman Kunci Jawaban'}
              </span>
            </button>
          </div>

          <span className="text-[11px] font-semibold text-slate-600">
            Tema Ilustrasi Otomatis: <strong>{illustrationProfile.label}</strong>
          </span>
        </div>
      </div>

      {/* ======================================================== */}
      {/* THE A4 PORTRAIT WORKBOOK / QUIZ SHEETS CANVAS            */}
      {/* ======================================================== */}
      <div className="flex justify-center overflow-x-auto pb-8 print:p-0 print:overflow-visible">
        <div
          ref={sheetRef}
          id="lkpd-workbook-sheet"
          style={{
            transform: `scale(${zoomLevel / 100})`,
            transformOrigin: 'top center',
          }}
          className="w-full max-w-[800px] space-y-8 print:space-y-0 transition-transform duration-200"
        >
          {shouldRenderQuestions &&
            Array.from({ length: activePageCount }, (_, pageIndex) => {
              const pageNumber = pageIndex + 1;
              const isFirstPage = pageNumber === 1;
              const isLastQuestionPage = pageNumber === activePageCount;
              const hasBreakAfter = !isLastQuestionPage || shouldRenderAnswerKeyPage;
              const pageQuestions = pagesQuestionBuckets[pageIndex] || [];

              return (
                <div
                  key={pageNumber}
                  className={`a4-print-page bg-white text-slate-800 shadow-xl rounded-2xl print:rounded-none print:shadow-none border border-slate-200 print:border-none p-6 sm:p-10 relative flex flex-col justify-between space-y-5 min-h-[1040px] ${
                    hasBreakAfter ? 'a4-print-break print:break-after-page' : ''
                  }`}
                >
                  <div className="space-y-5">
                    {isFirstPage ? (
                      <>
                        {/* 1. TOP HEADER BANNER */}
                        <div className="border-b-2 border-emerald-600 pb-3.5">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-700 mb-1 flex-wrap">
                                <span>{schoolName}</span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {isKuisMode
                                    ? 'Lembar Kuis & Evaluasi Kurikulum Merdeka'
                                    : 'Lembar Kerja Peserta Didik (LKPD)'}
                                </span>
                              </div>
                              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-snug">
                                {customHeaderTitle}
                              </h1>
                              <p className="text-xs font-semibold text-slate-600 mt-1">
                                Mata Pelajaran:{' '}
                                <span className="text-emerald-700 font-bold">{subject}</span> ·{' '}
                                <span className="text-slate-800 font-bold">{gradeClass}</span>
                                {isKuisMode && (
                                  <>
                                    {' '}
                                    · Alokasi Waktu:{' '}
                                    <span className="text-amber-700 font-bold">
                                      {examDurationLabel}
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>

                            <div className="text-right shrink-0 space-y-1">
                              <div className="inline-block bg-emerald-600 text-white text-[11px] font-extrabold px-3 py-1 rounded-xl max-w-[230px] truncate">
                                {isKuisMode ? activeQuizType.split('(')[0].trim() : activeType}
                              </div>
                              {activeShowIllustrations && (
                                <div className="text-[10px] text-slate-500 font-bold block">
                                  Ilustrasi:{' '}
                                  <span className="text-purple-700 font-black">{activeStyle}</span>
                                </div>
                              )}
                              <div className="text-[10px] text-slate-500 font-semibold tabular-nums block">
                                {activeQuestionCount} Soal · Skor Maks {totalMaxScore}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 2. STUDENT IDENTITY BOX */}
                        <div className="bg-[#f8faf9] rounded-2xl p-3.5 border border-emerald-200/90 grid grid-cols-1 sm:grid-cols-12 gap-3">
                          <div className="sm:col-span-8 space-y-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-600 w-28 shrink-0">
                                Nama Siswa/Regu :
                              </span>
                              <div className="flex-1 border-b-2 border-dotted border-slate-300 min-h-[20px]"></div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-600 w-16 shrink-0">
                                  Kelas :
                                </span>
                                <div className="flex-1 border-b-2 border-dotted border-slate-300 min-h-[20px] text-xs font-semibold text-emerald-900">
                                  {gradeClass}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-600 w-20 shrink-0">
                                  No. Absen :
                                </span>
                                <div className="flex-1 border-b-2 border-dotted border-slate-300 min-h-[20px]"></div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-600 w-28 shrink-0">
                                Hari / Tanggal :
                              </span>
                              <div className="flex-1 border-b-2 border-dotted border-slate-300 min-h-[20px]"></div>
                            </div>
                          </div>

                          <div className="sm:col-span-4 bg-white rounded-xl p-2 border border-emerald-200 flex flex-col justify-between text-center">
                            <span className="text-[10px] font-extrabold text-emerald-800">
                              Nilai &amp; Paraf Guru
                            </span>
                            <div className="flex-1 flex items-center justify-center my-0.5">
                              <div className="w-16 h-9 border-2 border-dashed border-emerald-300 rounded-lg flex items-center justify-center text-slate-400 font-bold text-xs">
                                ___ / 100
                              </div>
                            </div>
                            <div className="text-[10px] text-slate-500 font-medium tabular-nums">
                              Target: {activeQuestionCount} Soal
                            </div>
                          </div>
                        </div>

                        {/* 3. TUJUAN PEMBELAJARAN */}
                        <div className="bg-emerald-50/70 rounded-2xl p-3.5 border border-emerald-200">
                          <div className="flex items-start gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                            </div>
                            <div>
                              <h3 className="text-xs font-black text-emerald-950">
                                Tujuan Pembelajaran &amp; Petunjuk Pengerjaan
                              </h3>
                              <p className="text-xs text-slate-700 mt-0.5 leading-relaxed whitespace-pre-line">
                                {learningObjectives && learningObjectives.trim() ? (
                                  learningObjectives.trim()
                                ) : (
                                  <>
                                    Peserta didik mampu menguasai materi <strong>{topic}</strong>{' '}
                                    ({subject}) serta menyelesaikan {activeQuestionCount} butir soal
                                    evaluasi secara jujur, teliti, dan mandiri.
                                  </>
                                )}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* 4. DYNAMIC ILLUSTRATION STIMULUS BOX */}
                        {activeShowIllustrations && (
                          <div
                            className={`${illustrationProfile.accentBg} rounded-2xl p-4 border ${illustrationProfile.accentBorder} space-y-2`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-xs font-extrabold text-slate-900">
                                Stimulus Visual: &ldquo;{topic}&rdquo;
                              </h4>
                              <span
                                className={`text-[11px] font-bold ${illustrationProfile.accentText}`}
                              >
                                {illustrationProfile.badgeText} · {activeStyle}
                              </span>
                            </div>

                            <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                              <div className="bg-white rounded-xl border border-slate-200 p-2 flex flex-col items-center justify-center text-center shrink-0 shadow-2xs">
                                <DynamicTopicIllustration
                                  themeId={illustrationProfile.themeId}
                                  styleLabel={activeStyle}
                                />
                                <span className="text-[9px] font-bold text-slate-500 mt-1">
                                  Ikon Visual {subject}
                                </span>
                              </div>

                              <div className="flex-1 text-xs text-slate-700 leading-relaxed space-y-1.5">
                                <p className="italic">
                                  &ldquo;Amati ilustrasi konsep <strong>{topic}</strong> di samping!
                                  Gunakan pemahamanmu terhadap proses, komponen, dan penerapannya
                                  dalam kehidupan sehari-hari untuk menjawab setiap butir soal
                                  berikut dengan cermat.&rdquo;
                                </p>
                                <div className="pt-1 flex items-center gap-2 text-[11px] font-bold text-emerald-800">
                                  <span>Fokus Materi:</span>
                                  <span className="font-medium text-slate-700">
                                    {illustrationProfile.label}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* 5. LKPD EXTRA ACTIVITIES (ONLY IN LKPD MODE) */}
                        {!isKuisMode && (
                          <>
                            <div className="space-y-3">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
                                  <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-black">
                                    A
                                  </span>
                                  <span>Kegiatan Bergambar Interaktif</span>
                                </h3>
                                <span className="text-[11px] text-slate-500 font-medium">
                                  {pictureActivities.slice(0, 3).join(' · ')}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="bg-white rounded-xl p-3 border border-slate-200 space-y-2">
                                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                                    <span className="flex items-center gap-1.5">
                                      <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>Aktivitas 1: Beri Label Gambar</span>
                                    </span>
                                  </div>
                                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200 space-y-2">
                                    <div className="grid grid-cols-2 gap-2 w-full text-xs">
                                      {[1, 2, 3, 4].map((num) => (
                                        <div
                                          key={num}
                                          className="p-1.5 bg-white border border-slate-200 rounded flex items-center gap-1.5"
                                        >
                                          <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center">
                                            {num}
                                          </span>
                                          <div className="flex-1 border-b border-dotted border-slate-300 h-4"></div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </div>

                                <div className="bg-white rounded-xl p-3 border border-slate-200 space-y-2">
                                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                                    <span className="flex items-center gap-1.5">
                                      <ListOrdered className="w-3.5 h-3.5 text-purple-600" />
                                      <span>Aktivitas 2: Hubungkan Konsep</span>
                                    </span>
                                  </div>
                                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200 space-y-1.5 text-xs">
                                    {['Konsep Inti 1', 'Konsep Inti 2', 'Konsep Inti 3'].map(
                                      (k, idx) => (
                                        <div key={k} className="flex items-center justify-between">
                                          <span className="font-semibold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                                            {k}
                                          </span>
                                          <span className="text-slate-400">• • •</span>
                                          <span className="text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                                            Ilustrasi {(idx + 1) % 3 + 1}
                                          </span>
                                        </div>
                                      )
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-black">
                                  B
                                </span>
                                <h3 className="text-sm font-extrabold text-slate-800">
                                  Tabel Observasi &amp; Pengamatan Kerja
                                </h3>
                              </div>

                              <div className="rounded-xl overflow-hidden border border-slate-300">
                                <table className="w-full text-left text-xs border-collapse">
                                  <thead>
                                    <tr className="bg-emerald-600 text-white font-extrabold">
                                      <th className="py-2 px-3 w-10 text-center border-r border-emerald-500">
                                        No
                                      </th>
                                      <th className="py-2 px-3 border-r border-emerald-500">
                                        Objek / Tahap Pengamatan
                                      </th>
                                      <th className="py-2 px-3 border-r border-emerald-500 w-36">
                                        Hasil Temuan
                                      </th>
                                      <th className="py-2 px-3">Analisis &amp; Kesimpulan</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-200 text-slate-700 bg-white">
                                    <tr>
                                      <td className="py-2.5 px-3 text-center font-bold text-slate-400 border-r border-slate-200">
                                        1
                                      </td>
                                      <td className="py-2.5 px-3 border-r border-slate-200 font-semibold">
                                        Kondisi awal pada materi {topic}
                                      </td>
                                      <td className="py-2.5 px-3 border-r border-slate-200">
                                        <div className="border-b border-dotted border-slate-300 h-4"></div>
                                      </td>
                                      <td className="py-2.5 px-3">
                                        <div className="border-b border-dotted border-slate-300 h-4"></div>
                                      </td>
                                    </tr>
                                    <tr className="bg-slate-50/50">
                                      <td className="py-2.5 px-3 text-center font-bold text-slate-400 border-r border-slate-200">
                                        2
                                      </td>
                                      <td className="py-2.5 px-3 border-r border-slate-200 font-semibold">
                                        Perubahan / proses inti yang diamati
                                      </td>
                                      <td className="py-2.5 px-3 border-r border-slate-200">
                                        <div className="border-b border-dotted border-slate-300 h-4"></div>
                                      </td>
                                      <td className="py-2.5 px-3">
                                        <div className="border-b border-dotted border-slate-300 h-4"></div>
                                      </td>
                                    </tr>
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </>
                        )}
                      </>
                    ) : (
                      /* RUNNING HEADER FOR CONTINUATION PAGES (PAGE 2..N) */
                      <div className="border-b-2 border-emerald-600 pb-3 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[11px] font-bold text-emerald-700">
                            {isKuisMode
                              ? `Lanjutan Lembar Kuis & Evaluasi · Halaman ${pageNumber}`
                              : `Lanjutan Lembar Kerja Peserta Didik (LKPD) · Halaman ${pageNumber}`}
                          </div>
                          <h2 className="text-base sm:text-lg font-black text-slate-900">
                            {customHeaderTitle}
                          </h2>
                        </div>
                        <div className="text-right text-xs text-slate-500 font-semibold shrink-0">
                          <div>
                            {subject} · {gradeClass}
                          </div>
                          {activeShowIllustrations && (
                            <div className="text-[10px] text-purple-700 font-bold">
                              Ilustrasi: {activeStyle}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* QUESTIONS SECTION ON THIS PAGE */}
                    {pageQuestions.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-black">
                              {isKuisMode ? 'Q' : 'C'}
                            </span>
                            <h3 className="text-sm font-extrabold text-slate-800">
                              {pageQuestions[0].number === 1
                                ? `${
                                    isKuisMode ? 'Naskah Butir Soal Evaluasi' : 'Latihan Soal Pemahaman'
                                  } (${activeQuestionCount} Butir Soal)`
                                : `Lanjutan Butir Soal (Nomor ${pageQuestions[0].number} – ${
                                    pageQuestions[pageQuestions.length - 1].number
                                  })`}
                            </h3>
                          </div>
                          <span className="text-[11px] text-slate-500 font-medium">
                            {isKuisMode ? activeQuizType.split('(')[0].trim() : includeExercises.join(' · ')}
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {pageQuestions.map((q) => renderQuestionCard(q))}
                        </div>
                      </div>
                    )}

                    {/* IF CONTINUATION PAGE HAS EXTRA SPACE & NO QUESTIONS ASSIGNED */}
                    {!isFirstPage && pageQuestions.length === 0 && (
                      <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-3">
                        <h3 className="text-sm font-extrabold text-slate-800">
                          Lembar Peta Konsep &amp; Catatan Penyelesaian Siswa ({activeStyle})
                        </h3>
                        <p className="text-xs text-slate-600">
                          Gunakan ruang di bawah ini untuk menuliskan langkah perhitungan, peta
                          konsep, atau uraian jawaban mengenai <strong>{topic}</strong>!
                        </p>
                        <div className="h-64 bg-white rounded-xl border-2 border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400 font-medium">
                          Area Kerja &amp; Catatan Jawaban Siswa
                        </div>
                      </div>
                    )}

                    {/* STUDENT SELF-REFLECTION ON LAST QUESTION PAGE */}
                    {isLastQuestionPage && (
                      <div className="bg-[#f0fbf5] rounded-2xl p-3.5 border border-emerald-300 space-y-2.5">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-black">
                              ✓
                            </span>
                            <h4 className="text-xs font-extrabold text-emerald-950">
                              Refleksi Pemahaman Siswa (Student Self-Check)
                            </h4>
                          </div>
                          <span className="text-[10px] font-semibold text-slate-500">
                            Lingkari ekspresi perasaanmu setelah mengerjakan {activeQuestionCount} soal!
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedMood('senang')}
                            className={`p-1.5 rounded-xl border flex items-center justify-center gap-1.5 transition ${
                              selectedMood === 'senang'
                                ? 'bg-emerald-600 text-white font-bold border-emerald-600'
                                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            <Smile className="w-4 h-4" />
                            <span className="text-xs">Sangat Paham</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedMood('cukup')}
                            className={`p-1.5 rounded-xl border flex items-center justify-center gap-1.5 transition ${
                              selectedMood === 'cukup'
                                ? 'bg-amber-500 text-white font-bold border-amber-500'
                                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            <Meh className="w-4 h-4" />
                            <span className="text-xs">Cukup Paham</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedMood('bantuan')}
                            className={`p-1.5 rounded-xl border flex items-center justify-center gap-1.5 transition ${
                              selectedMood === 'bantuan'
                                ? 'bg-rose-500 text-white font-bold border-rose-500'
                                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            <Frown className="w-4 h-4" />
                            <span className="text-xs">Butuh Bantuan</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* FOOTER OF EACH WORKBOOK SHEET */}
                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10.5px] text-slate-500 font-semibold tabular-nums">
                    <span>
                      {isKuisMode ? 'Kuis & Evaluasi' : 'LKPD'} Kurikulum Merdeka · {subject} (
                      {gradeClass})
                    </span>
                    <span>
                      Halaman {pageNumber} dari {activePageCount} (Format A4 Portrait)
                    </span>
                  </div>
                </div>
              );
            })}

          {/* ======================================================== */}
          {/* DEDICATED ANSWER KEY, EXPLANATION & SCORING RUBRIC PAGE  */}
          {/* ======================================================== */}
          {shouldRenderAnswerKeyPage && (
            <div className="a4-print-page bg-white text-slate-800 shadow-xl rounded-2xl print:rounded-none print:shadow-none border border-emerald-300 print:border-none p-6 sm:p-10 relative flex flex-col justify-between space-y-5 min-h-[1040px]">
              <div className="space-y-4">
                <div className="border-b-2 border-emerald-700 pb-3 flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-700 mb-1">
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>PEGANGAN GURU · KUNCI JAWABAN &amp; PEDOMAN PENSKORAN</span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-black text-slate-900 leading-tight">
                      Kunci Jawaban: {customHeaderTitle}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5 font-medium">
                      {subject} · {gradeClass} · Total {activeQuestionCount} Soal · Skor Maksimal{' '}
                      {totalMaxScore}
                    </p>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 text-right shrink-0">
                    <div className="text-[10px] font-bold text-emerald-800">Rumus Nilai Akhir</div>
                    <div className="text-xs font-black text-emerald-950">
                      (Skor / {totalMaxScore}) × 100
                    </div>
                  </div>
                </div>

                {/* Answer Key Table */}
                <div className="rounded-xl overflow-hidden border border-slate-300">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-emerald-700 text-white font-extrabold">
                        <th className="py-2 px-2.5 w-9 text-center border-r border-emerald-600">
                          No
                        </th>
                        <th className="py-2 px-2.5 w-28 border-r border-emerald-600">
                          Bentuk &amp; Level
                        </th>
                        <th className="py-2 px-2.5 w-36 border-r border-emerald-600">
                          Kunci Jawaban
                        </th>
                        <th className="py-2 px-2.5">Pembahasan &amp; Indikator Jawaban</th>
                        <th className="py-2 px-2 w-14 text-center">Skor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-700 bg-white">
                      {generatedQuestions.map((q, idx) => (
                        <tr key={q.number} className={idx % 2 === 1 ? 'bg-slate-50/70' : ''}>
                          <td className="py-2 px-2.5 text-center font-black text-emerald-800 border-r border-slate-200">
                            {q.number}
                          </td>
                          <td className="py-2 px-2.5 border-r border-slate-200">
                            <div className="font-bold text-slate-800">{q.format}</div>
                            <div className="text-[10px] text-slate-500">{q.cognitiveLevel}</div>
                          </td>
                          <td className="py-2 px-2.5 border-r border-slate-200 font-extrabold text-emerald-900">
                            {q.answerKey}
                          </td>
                          <td className="py-2 px-2.5 leading-snug text-slate-600">
                            {q.explanation}
                          </td>
                          <td className="py-2 px-2 text-center font-black text-slate-800 tabular-nums">
                            {q.maxScore}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* KKTP & Scoring Box */}
                <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <h4 className="font-black text-slate-800 mb-1">
                      Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)
                    </h4>
                    <ul className="space-y-0.5 text-[11px] text-slate-600">
                      <li>• <strong>86 – 100</strong>: Sangat Baik (Pengayaan / Tantangan Lanjut)</li>
                      <li>• <strong>71 – 85</strong>: Baik (Tuntas Sesuai Ekspektasi)</li>
                      <li>• <strong>56 – 70</strong>: Cukup (Perlu Penguatan Konsep Tertentu)</li>
                      <li>• <strong>0 – 55</strong>: Perlu Bimbingan (Program Remedial)</li>
                    </ul>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200 flex flex-col justify-between">
                    <div className="text-[11px] font-bold text-slate-700">
                      Catatan Evaluasi &amp; Tindak Lanjut Guru:
                    </div>
                    <div className="border-b border-dotted border-slate-300 h-4"></div>
                    <div className="border-b border-dotted border-slate-300 h-4"></div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10.5px] text-slate-500 font-semibold tabular-nums">
                <span>
                  Lembar Kunci Jawaban Resmi Guru · {subject} ({gradeClass})
                </span>
                <span>Lampiran A4 Portrait Siap Cetak</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
