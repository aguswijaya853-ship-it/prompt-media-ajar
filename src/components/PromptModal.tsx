import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  MediaCategory,
  EducationLevel,
  TargetAI,
  PromptFormData,
  SavedPrompt,
  AppTheme,
  DocumentFontFamily,
  getDocumentFontOption,
} from '../types';
import {
  generateEducationalPrompt,
  PromptOutputVariant,
} from '../utils/promptGenerator';
import {
  EDUCATION_LEVELS,
  COMMON_SUBJECTS,
  PANCASILA_DIMENSIONS,
} from '../data/mediaTypes';
import {
  PHASE_CLASS_MAPPINGS,
  CURRICULUM_DATABASE,
  AI_MODELS_LIST,
  LEVEL_SUBJECTS_MAPPING,
  ALL_LKPD_TYPES,
  LKPD_PICTURE_ACTIVITIES,
  LKPD_EXERCISES,
  LKPD_PAGE_PRESETS,
  LKPD_QUESTION_PRESETS,
  ILLUSTRATION_STYLES,
  MODUL_DETAILED_COMPONENTS,
  MODUL_TIME_ALLOCATIONS_BY_LEVEL,
  buildAutoLearningObjectives,
  GENERAL_POSTER_CATEGORIES,
  GENERAL_POSTER_AUDIENCES,
  QUIZ_EVALUATION_DATABASE,
  QuizEvaluationPreset,
  buildAutoQuizTitles,
  getDynamicIllustrationProfile,
} from '../data/curriculumData';
import { APP_THEMES } from '../data/themes';
import { LkpdWorkbookView } from './LkpdWorkbookView';
import {
  exportToWordDoc,
  exportModulAjarToWordDoc,
  copyModulAjarForWord,
  exportToImage,
  exportToPdf,
  triggerNativePrintWithFallback,
  printModulAjarDocumentOnly,
} from '../utils/exportUtils';
import {
  X,
  Copy,
  Check,
  Star,
  ExternalLink,
  Download,
  Sparkles,
  Sliders,
  Eye,
  Loader2,
  RefreshCw,
  BookOpen,
  FileSpreadsheet,
  CheckCircle2,
  Layers,
  Image as ImageIcon,
  Palette,
  CheckSquare,
  Wand2,
  Cpu,
  FileText,
  Lock,
  Unlock,
  Clock,
  Hash,
  Minus,
  Plus,
  Search,
  Music,
  Video,
  Printer,
  Globe,
  Gamepad2,
  Play,
  Code2,
  Maximize2,
  Minimize2,
  Brain,
  Zap,
  Award,
  Compass,
  ClipboardList,
  KeyRound,
  Lightbulb,
  Trophy,
  Wrench,
  Puzzle,
  GitCompare,
  Upload,
} from 'lucide-react';

interface PromptModalProps {
  category: MediaCategory;
  onClose: () => void;
  onSaveFavorite: (saved: SavedPrompt) => void;
  isFavorited: boolean;
  currentTheme?: AppTheme;
  defaultAI?: TargetAI;
  defaultLevel?: EducationLevel;
  documentFont?: DocumentFontFamily;
  onOpenExamGenerator?: () => void;
}

const DEEP_LEARNING_8_DIMENSIONS = [
  'Keimanan dan Ketakwaan terhadap Tuhan YME',
  'Kewargaan',
  'Penalaran Kritis',
  'Kreativitas',
  'Kolaborasi',
  'Kemandirian',
  'Kesehatan',
  'Komunikasi',
];

const MODUL_SYSTEM_PROMPT_PRESETS: {
  id: string;
  label: string;
  badge: string;
  prompt: string;
}[] = [
  {
    id: 'cp046-deep-learning',
    label: 'Deep Learning Lengkap (Bagian 1, 2, 3 · Siap Salin MS Word)',
    badge: 'Rekomendasi',
    prompt:
      'Kamu adalah Konsultan Kurikulum Nasional Senior, Guru Penggerak, dan Ahli Desain Pembelajaran Mendalam (Deep Learning) Indonesia berlandaskan Capaian Pembelajaran Keputusan Kepala BSKAP No. 046 Tahun 2025. Langsung susun Modul Ajar Pembelajaran Mendalam yang lengkap, rapi, latar putih bersih tanpa gambar berat, dan siap disalin ke Microsoft Word (Times New Roman 12/14/16pt, spasi 1,15, rata kiri-kanan) mengikuti struktur berurutan: BAGIAN 1 — INFORMASI UMUM (a. Identitas Modul, b. Penyusun, c. Satuan Pendidikan, d. Mata Pelajaran, e. Kelas/Fase, f. Alokasi Waktu, g. Kompetensi Awal, h. Profil Pelajar Pancasila, i. Sarana dan Prasarana, j. Target Peserta Didik, k. Model Pembelajaran dalam tabel 2 kolom bergaris tipis rapi); BAGIAN 2 — KOMPONEN INTI (a. Tujuan Pembelajaran dalam kotak >, b. Pemahaman Bermakna dalam kotak >, c. Pertanyaan Pemantik dalam kotak >, d. Kegiatan Pembelajaran: Pembukaan + Ice Breaking, Kegiatan Inti berbasis Pembelajaran Mendalam [Memahami (Berkesadaran/Bermakna), Mengaplikasi (Bermakna/Menggembirakan), Merefleksi (Berkesadaran/Bermakna/Menggembirakan) + sintaks model], Penutup dalam tabel 2 kolom; e. Asesmen: Diagnostik, Formatif + Rubrik Sikap skala 1-4, Sumatif minimal 5 soal + Kunci Jawaban, Penskoran, KKTP, Remedial & Pengayaan); BAGIAN 3 — LAMPIRAN (a. Lembar Kerja Peserta Didik lengkap ruang jawaban & rubrik, b. Bahan Bacaan, c. Glosarium tabel alfabetis A-Z, d. Daftar Pustaka). Gunakan penanda kotak (>) untuk info penting, garis pemisah (---) antar bagian, dan tabel Markdown valid (| ... |).',
  },
  {
    id: 'pbl-pjbl-hots',
    label: 'Deep Learning Berbasis PBL / PjBL & Asesmen HOTS',
    badge: 'Proyek & HOTS',
    prompt:
      'Kamu adalah Pakar Desain Kurikulum Merdeka & Pembelajaran Mendalam (Deep Learning) berbasis Problem/Project Based Learning (PBL/PjBL) selaras CP 046 BSKAP 2025. Susun Modul Ajar lengkap sesuai struktur resmi: BAGIAN 1 — INFORMASI UMUM (poin a–k lengkap dalam tabel rapi), BAGIAN 2 — KOMPONEN INTI (a. Tujuan Pembelajaran HOTS C4–C6, b. Pemahaman Bermakna, c. Pertanyaan Pemantik dalam kotak >, d. Kegiatan Pembelajaran rinci Pembukaan + Ice Breaking, Inti Deep Learning Memahami/Mengaplikasi/Merefleksi + sintaks PBL/PjBL, Penutup, e. Asesmen Diagnostik, Formatif + Rubrik Sikap, Sumatif HOTS + Kunci Jawaban & Pembahasan), dan BAGIAN 3 — LAMPIRAN (a. LKPD penyelidikan proyek, b. Bahan Bacaan, c. Glosarium alfabetis, d. Daftar Pustaka). Pastikan tabel tipis rapi dan mudah disalin langsung ke Microsoft Word.',
  },
  {
    id: 'ringkas-praktis',
    label: 'Modul Ajar Praktis 1 Pertemuan (Fokus Inti & LKPD)',
    badge: 'Efisien 1 Tatap Muka',
    prompt:
      'Kamu adalah Praktisi Guru Penggerak Ahli Kurikulum Merdeka & Deep Learning (CP 046 BSKAP 2025). Susun Modul Ajar Pembelajaran Mendalam 1 pertemuan yang padat, aplikatif, namun lengkap mencakup BAGIAN 1 — INFORMASI UMUM (poin a–k), BAGIAN 2 — KOMPONEN INTI (a. Tujuan Pembelajaran, b. Pemahaman Bermakna, c. Pertanyaan Pemantik, d. Kegiatan Pembelajaran Pembukaan + Ice Breaking, Inti Memahami/Mengaplikasi/Merefleksi, Penutup, e. Asesmen Diagnostik, Formatif, Sumatif + Kunci Jawaban), dan BAGIAN 3 — LAMPIRAN (a. LKPD siap cetak, b. Bahan Bacaan ringkas, c. Glosarium alfabetis, d. Daftar Pustaka). Gunakan garis pemisah (---), kotak (>), dan tabel Markdown valid agar rapi disalin ke Microsoft Word.',
  },
];

export const PromptModal: React.FC<PromptModalProps> = ({
  category,
  onClose,
  onSaveFavorite,
  isFavorited: initialFavorited,
  currentTheme = 'forest-green',
  defaultAI = 'dola',
  defaultLevel = 'SD_FASE_B',
  documentFont = 'times-new-roman',
  onOpenExamGenerator,
}) => {
  const theme = APP_THEMES[currentTheme] || APP_THEMES['forest-green'];
  const isPresentasi = category.id === 'presentasi';
  const isModul = category.id === 'modul';
  const isLkpd = category.id === 'lkpd';
  const isKuis = category.id === 'kuis';
  const isGame = category.id === 'game';
  const isInfografis = category.id === 'infografis';
  const isAudio = category.id === 'audio';
  const isVideo = category.id === 'video';
  const isCetak = category.id === 'cetak';
  const hasDirectOutputPrompt =
    isLkpd || isKuis || isGame || isInfografis || isAudio || isVideo || isCetak;

  const [educationLevel, setEducationLevel] = useState<EducationLevel>(defaultLevel);
  const [gradeClass, setGradeClass] = useState<string>(
    PHASE_CLASS_MAPPINGS[defaultLevel]?.defaultClass || 'Kelas 4 SD'
  );
  const [subject, setSubject] = useState<string>(
    LEVEL_SUBJECTS_MAPPING[defaultLevel]?.[0] || category.subjectDefault
  );
  const [topic, setTopic] = useState<string>(category.defaultTopic);
  const [topicInputMode, setTopicInputMode] = useState<'auto' | 'manual'>('auto');

  // Requirement 3: In PPT/Canva menu, AI Sasaran starts locked/defaulted to 'canva',
  // while still allowing the user to unlock or directly choose any other AI.
  const [targetAI, setTargetAI] = useState<TargetAI>(
    isPresentasi ? 'canva' : isKuis ? 'claude' : isAudio ? 'suno' : isVideo ? 'invideo' : defaultAI
  );
  const [isCanvaLocked, setIsCanvaLocked] = useState<boolean>(isPresentasi);

  // Media Visual & Poster Umum vs Pembelajaran state
  const [visualScope, setVisualScope] = useState<'pembelajaran' | 'umum'>('pembelajaran');
  const [customVisualTypeName, setCustomVisualTypeName] = useState<string>('');
  const [generalPosterCategoryId, setGeneralPosterCategoryId] = useState<string>('kampanye');
  const [generalPosterTitle, setGeneralPosterTitle] = useState<string>(
    GENERAL_POSTER_CATEGORIES[0].defaultTitle
  );
  const [generalPosterPoints, setGeneralPosterPoints] = useState<string>('');
  const [generalPosterAudience, setGeneralPosterAudience] = useState<string>(
    GENERAL_POSTER_AUDIENCES[0]
  );
  const [generalPosterCta, setGeneralPosterCta] = useState<string>('');
  const [aiGeneralPosterIdeas, setAiGeneralPosterIdeas] = useState<string[]>([]);
  const [isGeneratingPosterIdeas, setIsGeneratingPosterIdeas] = useState<boolean>(false);

  const [learningObjectives, setLearningObjectives] = useState<string>('');
  const [learningObjMode, setLearningObjMode] = useState<'auto' | 'manual'>('auto');
  const [selectedObjPresetId, setSelectedObjPresetId] = useState<string>('simple');
  const [aiGeneratedObjectives, setAiGeneratedObjectives] = useState<string[]>([]);
  const [isGeneratingObjectives, setIsGeneratingObjectives] = useState<boolean>(false);

  const [pancasilaDimensions, setPancasilaDimensions] = useState<string[]>(
    category.id === 'modul'
      ? ['Penalaran Kritis', 'Kreativitas', 'Kolaborasi']
      : ['Bernalar Kritis', 'Kreatif', 'Bergotong Royong']
  );
  const [differentiation, setDifferentiation] = useState<boolean>(true);
  const [additionalNotes, setAdditionalNotes] = useState<string>('');

  // AI-Assisted topic generation
  const [aiGeneratedTopics, setAiGeneratedTopics] = useState<string[]>([]);
  const [isGeneratingTopics, setIsGeneratingTopics] = useState<boolean>(false);
  const [aiTopicError, setAiTopicError] = useState<string>('');

  // LKPD specific configurations (Type, Page Count, Question Count, Picture Activities, Exercises, 28 Art Styles)
  const [lkpdType, setLkpdType] = useState<string>('LKPD Eksperimen');
  const [lkpdPageCount, setLkpdPageCount] = useState<number>(2);
  const [lkpdQuestionCount, setLkpdQuestionCount] = useState<number>(10);
  const [selectedPictureActivities, setSelectedPictureActivities] = useState<string[]>([
    'Mengamati gambar',
    'Mengisi jawaban',
    'Memberi label pada gambar',
  ]);
  const [selectedExercises, setSelectedExercises] = useState<string[]>([
    'Pilihan Ganda',
    'Isian Singkat',
  ]);
  const [illustrationStyle, setIllustrationStyle] = useState<string>('Kartun Edukatif');
  const [styleSearchQuery, setStyleSearchQuery] = useState<string>('');
  const [promptVariantMode, setPromptVariantMode] = useState<PromptOutputVariant>('filled');

  // Kuis & Evaluasi synchronized database states
  const [quizTitle, setQuizTitle] = useState<string>('');
  const [quizTitleMode, setQuizTitleMode] = useState<'auto' | 'manual'>('auto');
  const [quizShowIllustrations, setQuizShowIllustrations] = useState<boolean>(true);
  const [quizIncludeAnswerKey, setQuizIncludeAnswerKey] = useState<boolean>(true);
  const [quizSearchQuery, setQuizSearchQuery] = useState<string>('');

  // Modul Ajar (Deep Learning & CP 046 BSKAP 2025) specific configurations
  const [selectedModulComponents, setSelectedModulComponents] = useState<string[]>(
    MODUL_DETAILED_COMPONENTS
  );
  const [customTimeAllocation, setCustomTimeAllocation] = useState<string>('');
  const [modulSchoolName, setModulSchoolName] = useState<string>('');
  const [modulAuthorName, setModulAuthorName] = useState<string>('');
  const [modulSchoolLogo, setModulSchoolLogo] = useState<string>('');
  const [modulSemester, setModulSemester] = useState<string>('Ganjil');
  const [modulAcademicYear, setModulAcademicYear] = useState<string>('2026/2027');
  const [modulMateriMode, setModulMateriMode] = useState<'auto' | 'manual'>('auto');
  const [modulSubTopic, setModulSubTopic] = useState<string>('');
  const [aiModulMateriIdeas, setAiModulMateriIdeas] = useState<string[]>([]);
  const [isGeneratingModulMateri, setIsGeneratingModulMateri] = useState<boolean>(false);
  const [modulRefTemplate, setModulRefTemplate] = useState<string>('');
  const [modulSystemPresetId, setModulSystemPresetId] = useState<string>(
    MODUL_SYSTEM_PROMPT_PRESETS[0].id
  );
  const [modulSystemPrompt, setModulSystemPrompt] = useState<string>(
    MODUL_SYSTEM_PROMPT_PRESETS[0].prompt
  );
  const modulLogoInputRef = useRef<HTMLInputElement>(null);

  // Search filter per quickQuestion field (helpful when browsing 26–36 options)
  const [fieldSearchMap, setFieldSearchMap] = useState<Record<string, string>>({});

  // Category specific answers
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    category.quickQuestions.forEach((q) => {
      if (q.defaultValue) {
        initial[q.field] = q.defaultValue;
      }
    });
    if (category.id === 'modul') {
      const levelAlloc = MODUL_TIME_ALLOCATIONS_BY_LEVEL[defaultLevel];
      if (levelAlloc) {
        initial.meetingCount = levelAlloc.defaultAllocation;
      }
    }
    return initial;
  });

  // Open on 'form' so all customization controls are immediately accessible
  const [activeTab, setActiveTab] = useState<'form' | 'preview' | 'workbook' | 'test'>('form');
  const [copied, setCopied] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(initialFavorited);
  const [actionNotice, setActionNotice] = useState<string>('');

  // Gemini Live Testing state & AI model selection in Test Tab
  const [selectedTestAI, setSelectedTestAI] = useState<TargetAI>(
    isPresentasi ? 'canva' : isKuis ? 'claude' : isAudio ? 'suno' : isVideo ? 'invideo' : 'gemini'
  );
  const [testResult, setTestResult] = useState<string>('');
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [testError, setTestError] = useState<string>('');
  const [gameViewMode, setGameViewMode] = useState<'play' | 'code'>('play');
  const [isGameExpanded, setIsGameExpanded] = useState<boolean>(false);

  // Export states
  const [exportingType, setExportingType] = useState<'word' | 'image' | 'pdf' | null>(null);
  const [showDownloadMenu, setShowDownloadMenu] = useState<boolean>(false);
  const aiResultRef = useRef<HTMLDivElement>(null);
  const lastTestedPromptRef = useRef<string>('');

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(''), 3000);
  };

  // Handle AI Sasaran selection (supports Canva lock/pin in PPT/Canva while allowing any other AI)
  const handleSelectTargetAI = (nextAI: TargetAI) => {
    setTargetAI(nextAI);
    if (isPresentasi) {
      setIsCanvaLocked(nextAI === 'canva');
    }
  };

  const toggleCanvaLock = () => {
    if (!isPresentasi) return;
    if (isCanvaLocked) {
      setIsCanvaLocked(false);
    } else {
      setTargetAI('canva');
      setIsCanvaLocked(true);
    }
  };

  // Available subjects for the current level
  const availableSubjects = useMemo(() => {
    return LEVEL_SUBJECTS_MAPPING[educationLevel] || COMMON_SUBJECTS;
  }, [educationLevel]);

  // Filtered LKPD illustration styles
  const filteredIllustrationStyles = useMemo(() => {
    const q = styleSearchQuery.trim().toLowerCase();
    if (!q) return ILLUSTRATION_STYLES;
    return ILLUSTRATION_STYLES.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.desc.toLowerCase().includes(q) ||
        s.badge.toLowerCase().includes(q)
    );
  }, [styleSearchQuery]);

  // Automated curriculum topics based on selected Phase and Subject
  const suggestedTopics = useMemo(() => {
    const topicsForLevel = CURRICULUM_DATABASE[educationLevel];
    if (topicsForLevel) {
      const directMatch = topicsForLevel[subject];
      if (directMatch && directMatch.length > 0) return directMatch;

      for (const key of Object.keys(topicsForLevel)) {
        if (
          key.toLowerCase().includes(subject.toLowerCase()) ||
          subject.toLowerCase().includes(key.toLowerCase())
        ) {
          return topicsForLevel[key];
        }
      }
    }
    return [
      'Siklus Air dan Pengaruhnya bagi Bumi',
      'Operasi Hitung Pecahan Campuran',
      'Harmoni dalam Ekosistem & Rantai Makanan',
      'Teks Prosedur & Eksperimen Sains',
      'Kearifan Lokal Nusantara & P5',
      'Gaya dan Energi di Sekitar Kita',
    ];
  }, [educationLevel, subject]);

  // Automatic Learning Objectives (Tujuan Pembelajaran) synced with Level, Class, Subject, Topic & LKPD/Media Type
  const autoObjectivePresets = useMemo(() => {
    const activeActivityLabel = isLkpd ? lkpdType : category.title;
    return buildAutoLearningObjectives(
      educationLevel,
      gradeClass,
      subject,
      topic || category.defaultTopic,
      activeActivityLabel
    );
  }, [educationLevel, gradeClass, subject, topic, lkpdType, isLkpd, category.title, category.defaultTopic]);

  useEffect(() => {
    if (learningObjMode === 'auto' && autoObjectivePresets.length > 0) {
      const matched =
        autoObjectivePresets.find((p) => p.id === selectedObjPresetId) || autoObjectivePresets[0];
      setLearningObjectives(matched.text);
    }
  }, [learningObjMode, autoObjectivePresets, selectedObjPresetId]);

  // Handle phase change and auto-select appropriate class, subject, and Modul Ajar time allocation
  const handleLevelChange = (lvl: EducationLevel) => {
    setEducationLevel(lvl);
    const mapping = PHASE_CLASS_MAPPINGS[lvl];
    if (mapping) {
      setGradeClass(mapping.defaultClass);
    }
    const defaultSub = LEVEL_SUBJECTS_MAPPING[lvl]?.[0];
    if (defaultSub) {
      setSubject(defaultSub);
    }
    if (isModul) {
      const allocConfig = MODUL_TIME_ALLOCATIONS_BY_LEVEL[lvl];
      if (allocConfig) {
        setCustomAnswers((prev) => ({
          ...prev,
          meetingCount: allocConfig.defaultAllocation,
        }));
        setCustomTimeAllocation('');
      }
    }
    setAiGeneratedTopics([]);
  };

  // Generate topics using Server-Side Gemini AI
  const handleGenerateTopicsWithAI = async () => {
    setIsGeneratingTopics(true);
    setAiTopicError('');
    try {
      const prompt = `Berikan daftar 6 topik / materi ajar Kurikulum Merdeka yang paling menarik, penting, dan aplikatif untuk siswa ${gradeClass} (${educationLevel}) pada mata pelajaran "${subject}".
Format jawaban WAJIB HANYA berupa JSON string array tanpa tanda kutip markdown, contoh persis:
["Topik 1: Contoh", "Topik 2: Contoh", "Topik 3: Contoh", "Topik 4: Contoh", "Topik 5: Contoh", "Topik 6: Contoh"]`;

      const response = await fetch('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });

      if (!response.ok) {
        throw new Error(`Server status ${response.status}`);
      }

      const data = await response.json();
      let text = (data.text || '').trim();
      text = text.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();

      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAiGeneratedTopics(parsed);
          return;
        }
      } catch {}

      const lines = text
        .split('\n')
        .map((l: string) => l.replace(/^[-*0-9.)"'\s]+/, '').replace(/["',]+$/, '').trim())
        .filter((l: string) => l.length > 3);

      if (lines.length > 0) {
        setAiGeneratedTopics(lines.slice(0, 6));
      } else {
        setAiGeneratedTopics([
          `Eksplorasi Konseptual ${subject}`,
          `Penyelidikan Lapangan & Praktik ${subject}`,
          `Studi Kasus Kontekstual ${subject}`,
          `Aktivitas Kolaborasi & Pemecahan Masalah ${subject}`,
        ]);
      }
    } catch (err: any) {
      console.warn('AI topic generation fallback:', err);
      setAiGeneratedTopics([
        `Eksplorasi Konseptual & Dasar ${subject}`,
        `Penyelidikan Lapangan & Praktik Nyata ${subject}`,
        `Studi Kasus Kontekstual & Kehidupan Sehari-hari ${subject}`,
        `Aktivitas Kolaborasi & Misi Kelompok ${subject}`,
        `Pemecahan Masalah Kritis & Tantangan HOTS ${subject}`,
        `Projek Kreatif & Refleksi Pembelajaran ${subject}`,
      ]);
    } finally {
      setIsGeneratingTopics(false);
    }
  };

  // Generate Modul Ajar Materi / Sub-Topik specifically via AI (Otomatis dengan AI)
  const handleGenerateModulMateriWithAI = async () => {
    setIsGeneratingModulMateri(true);
    const buildContextualModulMateri = () => [
      `${topic || category.defaultTopic}: Konsep Dasar & Makna Nyata`,
      `Eksplorasi Fenomena "${topic || category.defaultTopic}" di Lingkungan Sekitar`,
      `Studi Kasus & Pemecahan Masalah ${subject} (${gradeClass})`,
      `Praktik Kolaboratif & Proyek Pembelajaran Mendalam: ${topic || category.defaultTopic}`,
      `Analisis Hubungan Sebab-Akibat & Aplikasi HOTS ${subject}`,
      `Refleksi Bermakna & Proyek Aksi Nyata Peserta Didik`,
    ];

    try {
      const prompt = `Susunkan 6 rumusan Materi Pokok / Sub-Topik Modul Ajar Pembelajaran Mendalam (Deep Learning) yang spesifik, kontekstual, dan siap dipakai mengajar untuk ${gradeClass} (${educationLevel}) pada mata pelajaran "${subject}" dengan tema utama "${topic || category.defaultTopic}".
Format jawaban WAJIB HANYA berupa JSON string array tanpa markdown, contoh:
["Materi 1", "Materi 2", "Materi 3", "Materi 4", "Materi 5", "Materi 6"]`;

      const response = await fetch('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });

      if (!response.ok) {
        const curated = buildContextualModulMateri();
        setAiModulMateriIdeas(curated);
        setModulMateriMode('auto');
        setModulSubTopic(curated[0]);
        return;
      }

      const data = await response.json();
      let text = (data.text || '').trim();
      text = text.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();

      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const cleaned = parsed.map((item) => String(item).trim()).filter(Boolean).slice(0, 6);
          if (cleaned.length > 0) {
            setAiModulMateriIdeas(cleaned);
            setModulMateriMode('auto');
            setModulSubTopic(cleaned[0]);
            return;
          }
        }
      } catch {}

      const lines = text
        .split('\n')
        .map((l: string) => l.replace(/^[-*0-9.)"'\s]+/, '').replace(/["',]+$/, '').trim())
        .filter((l: string) => l.length > 5);

      const resolved = lines.length > 0 ? lines.slice(0, 6) : buildContextualModulMateri();
      setAiModulMateriIdeas(resolved);
      setModulMateriMode('auto');
      setModulSubTopic(resolved[0]);
    } catch {
      const curated = buildContextualModulMateri();
      setAiModulMateriIdeas(curated);
      setModulMateriMode('auto');
      setModulSubTopic(curated[0]);
    } finally {
      setIsGeneratingModulMateri(false);
    }
  };

  // Generate custom Learning Objectives (Tujuan Pembelajaran) using Server-Side Gemini AI
  const handleGenerateObjectivesWithAI = async () => {
    setIsGeneratingObjectives(true);
    try {
      const activeTopic = (topic || category.defaultTopic).trim();
      const prompt = `Susunkan 4 pilihan rumusan Tujuan Pembelajaran (TP) Kurikulum Merdeka yang jelas, sesuai materi, sederhana, dan mudah dipahami peserta didik ${gradeClass} (${educationLevel}) pada mata pelajaran "${subject}" dengan materi "${activeTopic}"${isLkpd ? ` untuk kegiatan ${lkpdType}` : ''}.
Format jawaban WAJIB HANYA berupa JSON string array berisi 4 kalimat Tujuan Pembelajaran tanpa markdown, contoh persis:
["Peserta didik mampu ...", "Melalui kegiatan mengamati gambar, peserta didik mampu ...", "Peserta didik dapat menjelaskan ...", "Melalui diskusi sederhana, peserta didik mampu ..."]`;

      const response = await fetch('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });

      if (!response.ok) {
        throw new Error(`Server status ${response.status}`);
      }

      const data = await response.json();
      let text = (data.text || '').trim();
      text = text.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();

      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const cleaned = parsed.map((item) => String(item).trim()).filter(Boolean);
          if (cleaned.length > 0) {
            setAiGeneratedObjectives(cleaned.slice(0, 4));
            setLearningObjMode('manual');
            setLearningObjectives(cleaned[0]);
            return;
          }
        }
      } catch {}

      const lines = text
        .split('\n')
        .map((l: string) => l.replace(/^[-*0-9.)"'\s]+/, '').replace(/["',]+$/, '').trim())
        .filter((l: string) => l.length > 10);

      if (lines.length > 0) {
        setAiGeneratedObjectives(lines.slice(0, 4));
        setLearningObjMode('manual');
        setLearningObjectives(lines[0]);
      } else {
        setAiGeneratedObjectives(autoObjectivePresets.map((p) => p.text));
      }
    } catch {
      const fallbacks = autoObjectivePresets.map((p) => p.text);
      setAiGeneratedObjectives(fallbacks);
    } finally {
      setIsGeneratingObjectives(false);
    }
  };

  // Toggle picture activity
  const togglePictureActivity = (act: string) => {
    if (selectedPictureActivities.includes(act)) {
      if (selectedPictureActivities.length > 1) {
        setSelectedPictureActivities(selectedPictureActivities.filter((a) => a !== act));
      }
    } else {
      setSelectedPictureActivities([...selectedPictureActivities, act]);
    }
  };

  // Toggle exercise
  const toggleExercise = (ex: string) => {
    if (selectedExercises.includes(ex)) {
      if (selectedExercises.length > 1) {
        setSelectedExercises(selectedExercises.filter((e) => e !== ex));
      }
    } else {
      setSelectedExercises([...selectedExercises, ex]);
    }
  };

  // Toggle Modul Ajar detailed component
  const toggleModulComponent = (comp: string) => {
    if (selectedModulComponents.includes(comp)) {
      if (selectedModulComponents.length > 1) {
        setSelectedModulComponents(selectedModulComponents.filter((c) => c !== comp));
      }
    } else {
      setSelectedModulComponents([...selectedModulComponents, comp]);
    }
  };

  // Toggle multi-pills in customAnswers
  const toggleMultiPillAnswer = (field: string, option: string, defaultVal?: string) => {
    const raw = customAnswers[field] || defaultVal || '';
    const currentList = raw
      .split(' • ')
      .map((s) => s.trim())
      .filter(Boolean);

    let nextList: string[];
    if (currentList.includes(option)) {
      nextList = currentList.length > 1 ? currentList.filter((item) => item !== option) : currentList;
    } else {
      nextList = [...currentList, option];
    }
    setCustomAnswers({
      ...customAnswers,
      [field]: nextList.join(' • '),
    });
  };

  const activeGeneralPosterCategory = useMemo(() => {
    return (
      GENERAL_POSTER_CATEGORIES.find((c) => c.id === generalPosterCategoryId) ||
      GENERAL_POSTER_CATEGORIES[0]
    );
  }, [generalPosterCategoryId]);

  const handleGenerateGeneralPosterIdeasWithAI = async () => {
    setIsGeneratingPosterIdeas(true);
    try {
      const prompt = `Berikan 6 ide judul poster infografis menarik, komunikatif, dan siap pakai untuk kategori "${activeGeneralPosterCategory.label}" dengan sasaran audiens "${generalPosterAudience}".
Format jawaban WAJIB HANYA berupa JSON string array tanpa markdown, contoh persis:
["Judul Poster 1", "Judul Poster 2", "Judul Poster 3", "Judul Poster 4", "Judul Poster 5", "Judul Poster 6"]`;
      const response = await fetch('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      if (!response.ok) throw new Error(`Status ${response.status}`);
      const data = await response.json();
      let text = (data.text || '').trim();
      text = text.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAiGeneralPosterIdeas(parsed.map((p) => String(p).trim()).filter(Boolean).slice(0, 6));
          return;
        }
      } catch {}
      setAiGeneralPosterIdeas(activeGeneralPosterCategory.sampleTopics);
    } catch {
      setAiGeneralPosterIdeas(activeGeneralPosterCategory.sampleTopics);
    } finally {
      setIsGeneratingPosterIdeas(false);
    }
  };

  const effectiveDisplayTopic = useMemo(() => {
    if (isInfografis && visualScope === 'umum') {
      return generalPosterTitle.trim() || activeGeneralPosterCategory.defaultTitle;
    }
    return topic.trim() || category.defaultTopic;
  }, [
    isInfografis,
    visualScope,
    generalPosterTitle,
    activeGeneralPosterCategory,
    topic,
    category.defaultTopic,
  ]);

  // Extract playable single-file HTML5 game when AI test output produces HTML
  const extractedGameHtml = useMemo(() => {
    if (!testResult) return null;
    const fencedMatch = testResult.match(/```html\s*([\s\S]*?)```/i);
    if (fencedMatch && fencedMatch[1] && /<html|<body|<!doctype/i.test(fencedMatch[1])) {
      return fencedMatch[1].trim();
    }
    const doctypeIdx = testResult.search(/<!doctype\s+html>/i);
    const htmlStartIdx = doctypeIdx !== -1 ? doctypeIdx : testResult.search(/<html[\s>]/i);
    const htmlEndIdx = testResult.search(/<\/html>/i);
    if (htmlStartIdx !== -1 && htmlEndIdx > htmlStartIdx) {
      return testResult.slice(htmlStartIdx, htmlEndIdx + '</html>'.length).trim();
    }
    return null;
  }, [testResult]);

  const handleDownloadHtmlGame = () => {
    if (!extractedGameHtml) return;
    const blob = new Blob([extractedGameHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeTitle = (effectiveDisplayTopic || 'Game-Edukasi')
      .replace(/[^a-zA-Z0-9\s-_]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 48);
    link.download = `${safeTitle || 'Game-Edukasi'}.html`;
    link.click();
    URL.revokeObjectURL(url);
    showNotice('File Game HTML5 berhasil diunduh dan siap dibuka di browser!');
  };

  const activeQuizTypeName =
    customAnswers.quizType || QUIZ_EVALUATION_DATABASE[0].name;

  const autoQuizTitlePresets = useMemo(
    () =>
      buildAutoQuizTitles(
        activeQuizTypeName,
        subject,
        effectiveDisplayTopic,
        gradeClass
      ),
    [activeQuizTypeName, subject, effectiveDisplayTopic, gradeClass]
  );

  useEffect(() => {
    if (isKuis && quizTitleMode === 'auto' && autoQuizTitlePresets.length > 0) {
      setQuizTitle(autoQuizTitlePresets[0]);
    }
  }, [isKuis, quizTitleMode, autoQuizTitlePresets]);

  const dynamicIllustrationProfile = useMemo(
    () => getDynamicIllustrationProfile(subject, effectiveDisplayTopic),
    [subject, effectiveDisplayTopic]
  );

  const filteredQuizDatabase = useMemo(() => {
    const q = quizSearchQuery.trim().toLowerCase();
    if (!q) return QUIZ_EVALUATION_DATABASE;
    return QUIZ_EVALUATION_DATABASE.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.badge.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q)
    );
  }, [quizSearchQuery]);

  const handleSelectQuizPreset = (preset: QuizEvaluationPreset) => {
    const qDef = category.quickQuestions.find((item) => item.field === 'questionCount');
    const matchedCountOpt = qDef?.options?.find(
      (o) => parseInt(o, 10) === preset.recommendedQuestions
    );
    setCustomAnswers((prev) => ({
      ...prev,
      quizType: preset.name,
      questionCount: matchedCountOpt || `${preset.recommendedQuestions} Soal`,
    }));
    setLkpdQuestionCount(preset.recommendedQuestions);
  };

  const renderQuizPresetIcon = (iconKey: QuizEvaluationPreset['iconKey']) => {
    const cls = 'w-4 h-4 shrink-0';
    switch (iconKey) {
      case 'brain':
        return <Brain className={cls} />;
      case 'compass':
        return <Compass className={cls} />;
      case 'zap':
        return <Zap className={cls} />;
      case 'award':
        return <Award className={cls} />;
      case 'layers':
        return <Layers className={cls} />;
      case 'book':
        return <BookOpen className={cls} />;
      case 'check-square':
        return <CheckSquare className={cls} />;
      case 'git-compare':
        return <GitCompare className={cls} />;
      case 'file-text':
        return <FileText className={cls} />;
      case 'image':
        return <ImageIcon className={cls} />;
      case 'lightbulb':
        return <Lightbulb className={cls} />;
      case 'refresh':
        return <RefreshCw className={cls} />;
      case 'trophy':
        return <Trophy className={cls} />;
      case 'wrench':
        return <Wrench className={cls} />;
      case 'puzzle':
        return <Puzzle className={cls} />;
      case 'globe':
        return <Globe className={cls} />;
      default:
        return <ClipboardList className={cls} />;
    }
  };

  // Build the live prompt
  const generatedPrompt = useMemo(() => {
    const effectiveAnswers = { ...customAnswers };
    if (isModul && customTimeAllocation.trim()) {
      effectiveAnswers.meetingCount = customTimeAllocation.trim();
    }

    const formData: PromptFormData = {
      categoryId: category.id,
      educationLevel,
      gradeLevel: gradeClass,
      subject,
      topic: effectiveDisplayTopic,
      targetAI,
      learningObjectives,
      pancasilaDimensions,
      differentiation,
      additionalNotes,
      lkpdType,
      lkpdPageCount,
      lkpdQuestionCount,
      pictureActivities: selectedPictureActivities,
      includeExercises: selectedExercises,
      illustrationStyle,
      modulComponentsList: isModul ? selectedModulComponents : undefined,
      schoolName: isModul ? modulSchoolName : undefined,
      authorName: isModul ? modulAuthorName : undefined,
      semester: isModul ? modulSemester : undefined,
      academicYear: isModul ? modulAcademicYear : undefined,
      modulTopic: isModul ? modulSubTopic : undefined,
      modulReferenceTemplate: isModul ? modulRefTemplate : undefined,
      visualScope: isInfografis ? visualScope : undefined,
      customVisualTypeName: isInfografis ? customVisualTypeName : undefined,
      generalPosterCategory: isInfografis ? activeGeneralPosterCategory.label : undefined,
      generalPosterAudience: isInfografis ? generalPosterAudience : undefined,
      generalPosterPoints: isInfografis ? generalPosterPoints : undefined,
      generalPosterCta: isInfografis ? generalPosterCta : undefined,
      quizTypeName: isKuis ? activeQuizTypeName : undefined,
      quizTitle: isKuis ? quizTitle || autoQuizTitlePresets[0] : undefined,
      quizQuestionCount: isKuis ? lkpdQuestionCount : undefined,
      quizShowIllustrations: isKuis ? quizShowIllustrations : undefined,
      quizIncludeAnswerKey: isKuis ? quizIncludeAnswerKey : undefined,
    };
    return generateEducationalPrompt(
      category,
      formData,
      effectiveAnswers,
      hasDirectOutputPrompt ? promptVariantMode : 'filled'
    );
  }, [
    category,
    educationLevel,
    gradeClass,
    subject,
    effectiveDisplayTopic,
    targetAI,
    learningObjectives,
    pancasilaDimensions,
    differentiation,
    additionalNotes,
    customAnswers,
    customTimeAllocation,
    lkpdType,
    lkpdPageCount,
    lkpdQuestionCount,
    selectedPictureActivities,
    selectedExercises,
    illustrationStyle,
    selectedModulComponents,
    modulSchoolName,
    modulAuthorName,
    modulSemester,
    modulAcademicYear,
    modulSubTopic,
    modulRefTemplate,
    promptVariantMode,
    isModul,
    isInfografis,
    isKuis,
    hasDirectOutputPrompt,
    visualScope,
    customVisualTypeName,
    activeGeneralPosterCategory,
    generalPosterAudience,
    generalPosterPoints,
    generalPosterCta,
    activeQuizTypeName,
    quizTitle,
    autoQuizTitlePresets,
    quizShowIllustrations,
    quizIncludeAnswerKey,
  ]);

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = () => {
    const isGeneralPoster = isInfografis && visualScope === 'umum';
    const item: SavedPrompt = {
      id: 'saved-' + Date.now(),
      categoryId: category.id,
      categoryTitle: category.title,
      topic: effectiveDisplayTopic,
      subject: isGeneralPoster ? activeGeneralPosterCategory.label : subject,
      educationLevel: isGeneralPoster
        ? generalPosterAudience
        : `${gradeClass} (${educationLevel})`,
      targetAI,
      promptText: generatedPrompt,
      createdAt: Date.now(),
    };
    onSaveFavorite(item);
    setIsSaved(true);
    showNotice('Prompt disimpan ke daftar Favorit.');
  };

  const handleDownload = () => {
    const blob = new Blob([generatedPrompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Prompt-${category.id}-${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    setShowDownloadMenu(false);
  };

  const modulExportMeta = useMemo(
    () => ({
      topic: modulSubTopic.trim() || effectiveDisplayTopic,
      subject,
      gradeClass,
      phaseLabel: PHASE_CLASS_MAPPINGS[educationLevel]?.phaseName || educationLevel,
      semester: modulSemester,
      academicYear: modulAcademicYear,
      authorName: modulAuthorName.trim() || 'Guru Mata Pelajaran',
      schoolName: modulSchoolName.trim() || 'Satuan Pendidikan / Sekolah',
      schoolLogoDataUrl: modulSchoolLogo || undefined,
    }),
    [
      modulSubTopic,
      effectiveDisplayTopic,
      subject,
      gradeClass,
      educationLevel,
      modulSemester,
      modulAcademicYear,
      modulAuthorName,
      modulSchoolName,
      modulSchoolLogo,
    ]
  );

  const handleModulLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showNotice('Pilih file gambar logo sekolah (PNG/JPG/WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setModulSchoolLogo(reader.result);
        showNotice('Logo sekolah berhasil dipasang di Halaman Depan Modul Ajar!');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCopyModulForWord = async () => {
    const content = testResult || generatedPrompt;
    const ok = await copyModulAjarForWord(content, modulExportMeta);
    if (ok) {
      showNotice('Modul Ajar rapi (Halaman Depan, Tabel, Times New Roman 12/14/16pt) disalin! Langsung Ctrl+V ke Microsoft Word.');
    } else {
      showNotice('Gagal menyalin otomatis. Gunakan tombol Unduh Word (.doc).');
    }
  };

  const handleDownloadWordResult = () => {
    try {
      setExportingType('word');
      const content = testResult || generatedPrompt;
      if (isModul) {
        exportModulAjarToWordDoc(
          `Modul-Ajar-Deep-Learning-${modulExportMeta.topic}-${gradeClass}`,
          content,
          modulExportMeta
        );
        showNotice('Dokumen Word (.doc · A4 Margin 2,5/2/3/2 cm · Times New Roman) diunduh!');
        return;
      }
      const prefix = isKuis ? 'Kuis & Evaluasi' : isLkpd ? 'LKPD' : category.title;
      const docTitle = isKuis
        ? quizTitle || `${prefix} - ${effectiveDisplayTopic}`
        : `${prefix} - ${effectiveDisplayTopic}`;
      exportToWordDoc(
        `${prefix}-${effectiveDisplayTopic}-${gradeClass}`,
        content,
        {
          title: docTitle,
          topic: effectiveDisplayTopic,
          subject,
          gradeClass,
          categoryTitle: category.title,
          targetAI: selectedTestAI,
          fontFamily: documentFont,
          skipStudentIdentity: false,
        }
      );
    } catch (e) {
      console.error(e);
      showNotice('Gagal mengekspor dokumen Word.');
    } finally {
      setExportingType(null);
      setShowDownloadMenu(false);
    }
  };

  const handleDownloadImageResult = async () => {
    const targetElement =
      aiResultRef.current ||
      document.getElementById('lkpd-workbook-sheet') ||
      document.getElementById('ai-test-result-container');
    if (!targetElement) {
      showNotice('Buka tab Workbook A4 atau Uji Langsung AI terlebih dahulu untuk mengunduh foto.');
      return;
    }
    try {
      setExportingType('image');
      await exportToImage(
        targetElement,
        `${isKuis ? 'Kuis-Evaluasi' : isLkpd ? 'LKPD' : category.title}-${effectiveDisplayTopic}-${gradeClass}`,
        'png'
      );
    } catch (e) {
      console.error(e);
      showNotice('Gagal mengekspor foto gambar.');
    } finally {
      setExportingType(null);
      setShowDownloadMenu(false);
    }
  };

  const handleDownloadPdfResult = async () => {
    const targetElement =
      aiResultRef.current ||
      document.getElementById('lkpd-workbook-sheet') ||
      document.getElementById('ai-test-result-container');
    if (!targetElement) {
      window.print();
      return;
    }
    try {
      setExportingType('pdf');
      await exportToPdf(
        targetElement,
        `${isKuis ? 'Kuis-Evaluasi' : isLkpd ? 'LKPD' : category.title}-${effectiveDisplayTopic}-${gradeClass}`
      );
    } catch (e) {
      console.error(e);
      showNotice('Gagal mengekspor dokumen PDF.');
    } finally {
      setExportingType(null);
      setShowDownloadMenu(false);
    }
  };

  const getAIUrl = (ai: TargetAI, promptText: string) => {
    const encodedPrompt = encodeURIComponent(promptText);
    switch (ai) {
      case 'dola':
        return `https://dola.com/`;
      case 'chatgpt':
        return `https://chatgpt.com/?q=${encodedPrompt}`;
      case 'gemini':
        return `https://gemini.google.com/app`;
      case 'claude':
        return `https://claude.ai/new`;
      case 'canva':
        return `https://www.canva.com/`;
      case 'deepseek':
        return `https://chat.deepseek.com/`;
      case 'copilot':
        return `https://copilot.microsoft.com/`;
      case 'perplexity':
        return `https://www.perplexity.ai/search?q=${encodedPrompt}`;
      case 'quizizz':
        return `https://quizizz.com/`;
      case 'gamma':
        return `https://gamma.app/`;
      case 'suno':
        return `https://suno.com/`;
      case 'invideo':
        return `https://ai.invideo.io/`;
      case 'poe':
        return `https://poe.com/`;
      default:
        return `https://dola.com/`;
    }
  };

  const handleOpenExternalAI = (ai?: TargetAI) => {
    const chosen = ai || targetAI;
    const url = getAIUrl(chosen, generatedPrompt);
    navigator.clipboard.writeText(generatedPrompt);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.click();
  };

  const togglePancasila = (dim: string) => {
    if (pancasilaDimensions.includes(dim)) {
      if (isModul && pancasilaDimensions.length <= 1) {
        showNotice('Minimal pilih 1 Dimensi Profil Lulusan.');
        return;
      }
      setPancasilaDimensions(pancasilaDimensions.filter((d) => d !== dim));
    } else {
      if (isModul && pancasilaDimensions.length >= 3) {
        showNotice('Modul Ajar Deep Learning membatasi maksimal 3 Dimensi Profil Lulusan agar asesmen sikap tetap fokus.');
        return;
      }
      setPancasilaDimensions([...pancasilaDimensions, dim]);
    }
  };

  // Live Preview via server-side Gemini API with dynamic AI model selection
  const runLiveTestWithGemini = async (aiToTest?: TargetAI) => {
    const modelTarget = aiToTest || selectedTestAI;
    lastTestedPromptRef.current = generatedPrompt;
    setIsTesting(true);
    setTestError('');
    setTestResult('');

    let specificInstruction =
      'Kamu adalah konsultan Kurikulum Merdeka dan pembuat media ajar edukatif interaktif Indonesia.';
    if (modelTarget === 'dola') {
      specificInstruction =
        'Kamu adalah Dola AI (dola.com), asisten cerdas guru yang sangat komunikatif, ramah, to-the-point, dan menyajikan solusi praktis siap dieksekusi di ruang kelas Kurikulum Merdeka.';
    } else if (modelTarget === 'claude') {
      specificInstruction =
        'Kamu adalah Claude 3.7 (Anthropic), asisten instruksional dengan bahasa Indonesia yang sangat tertata rapi, komprehensif, kaya penjelasan pedagogis, dan memiliki alur bertahap yang mendalam.';
    } else if (modelTarget === 'deepseek') {
      specificInstruction =
        'Kamu adalah DeepSeek AI, asisten spesialis penalaran logis, analitis, sistematis, berlandaskan kaidah sains & logika yang kuat, serta terstruktur rapi.';
    } else if (modelTarget === 'chatgpt') {
      specificInstruction =
        'Kamu adalah ChatGPT (OpenAI GPT-4o), asisten pendidikan interaktif yang menyajikan contoh kontekstual, analogi cerdas, serta format siap pakai untuk guru.';
    } else if (modelTarget === 'canva') {
      specificInstruction =
        'Kamu adalah Canva Magic & Code Designer, buatkan struktur tata letak teks, kata kunci rekomendasi elemen ilustrasi Canva, palet warna HEX, dan panduan visual siap tempel ke Canva Slides/Docs.';
    } else if (modelTarget === 'quizizz') {
      specificInstruction =
        'Kamu adalah Quizizz AI, rancang paket soal kuis interaktif gamifikasi lengkap dengan alokasi waktu detik, poin skor, opsi pilihan jawaban, dan kunci penjelasan.';
    } else if (modelTarget === 'suno') {
      specificInstruction =
        'Kamu adalah Suno AI Music Studio, susunkan paket produksi lagu pembelajaran siap putar lengkap dengan Style of Music Tags, tempo BPM, kunci nada, struktur lagu [Intro], [Verse], [Chorus], [Bridge], [Outro] berima kuat, serta panduan ekspresi vokal dan gerakan siswa.';
    } else if (modelTarget === 'invideo') {
      specificInstruction =
        'Kamu adalah InVideo / Video AI Producer, rancang produksi video pembelajaran siap putar berdurasi 1-3 menit lengkap dengan timeline detik demi detik (00:00-03:00), visual motion prompt per adegan, naskah voiceover Bahasa Indonesia, subtitle teks layar, dan kuis penutup.';
    }

    if (isModul && modulSystemPrompt.trim()) {
      const aiModelName =
        AI_MODELS_LIST.find((m) => m.id === modelTarget)?.name || modelTarget.toUpperCase();
      specificInstruction = `${modulSystemPrompt.trim()}\n\n[GAYA MODEL AI TERPILIH: ${aiModelName}]`;
    }

    const isPlayableHtmlGameTest = isGame && promptVariantMode !== 'blueprint';
    if (isPlayableHtmlGameTest) {
      setGameViewMode('play');
    }

    const liveExecutionSuffix = isPlayableHtmlGameTest
      ? `\n\n[SIMULASI EKSEKUSI GAME INTERAKTIF - ${modelTarget.toUpperCase()}]\nWAJIB menghasilkan 1 blok kode HTML5 utuh lengkap dari \`<!DOCTYPE html>\` hingga \`</html>\` yang benar-benar bisa langsung dimainkan di browser (termasuk Ice Breaking, minimal 12 soal/tantangan asli, stopwatch waktu tempuh, Layar Akhir rekap skor & waktu + tombol Unduh Rekap Hasil PNG via Canvas, serta Tab/Modal Perangkat Penilaian Guru berisi Rubrik Formatif & Sumatif, Lembar Observasi 8 Dimensi Lulusan, CP, TP, dan KKTP). Jangan memotong kode!`
      : `\n\n[SIMULASI RESPON MODEL ${modelTarget.toUpperCase()}]\nTolong eksekusi prompt di atas dan buatkan hasil karya media ajar konkretnya sekarang.`;

    const buildFallbackPreviewContent = (activeModel: TargetAI): string => {
      if (isModul) {
        const safeTopic = modulExportMeta.topic;
        const safeAuthor = modulExportMeta.authorName;
        const safeSchool = modulExportMeta.schoolName;
        const safePhase = modulExportMeta.phaseLabel;
        const safeTime = customTimeAllocation.trim() || customAnswers.meetingCount || '2 x 35 Menit';
        const safeAudience = customAnswers.studentProfile || 'Peserta didik reguler';
        return `# MODUL AJAR PEMBELAJARAN MENDALAM (DEEP LEARNING)

> **Catatan**: Dokumen disusun lengkap mengikuti kerangka Pembelajaran Mendalam Kurikulum Merdeka dan siap disalin ke MS Word atau dicetak A4.

---

## BAGIAN 1 — INFORMASI UMUM

| Komponen | Keterangan |
| :--- | :--- |
| **a. Identitas Modul** | Modul Ajar Pembelajaran Mendalam (${subject} — ${safeTopic}) |
| **b. Penyusun** | ${safeAuthor} |
| **c. Satuan Pendidikan** | ${safeSchool} |
| **d. Mata Pelajaran** | ${subject} |
| **e. Kelas/Fase** | ${gradeClass} / ${safePhase}, ${modulSemester}, Tahun Ajaran ${modulAcademicYear} |
| **f. Alokasi Waktu** | ${safeTime} |

### g. Kompetensi Awal
Peserta didik telah memiliki pengetahuan dasar dan pengalaman kontekstual sehari-hari yang berkaitan dengan konsep awal **${safeTopic}** sebelum mengikuti pembelajaran mendalam.

### h. Profil Pelajar Pancasila
- **Beriman, Bertakwa kepada Tuhan YME, dan Berakhlak Mulia**: Mensyukuri keteraturan konsep dalam kehidupan nyata.
- **Bernalar Kritis**: Menganalisis fenomena kontekstual pada topik **${safeTopic}** berdasarkan bukti pengamatan.
- **Gotong Royong**: Berkolaborasi aktif menyelesaikan tantangan kelompok pada LKPD.
- **Kreatif**: Merancang produk atau solusi bermakna dari pemahaman konsep yang dibangun.

### i. Sarana dan Prasarana
- **Media & Alat**: LCD Proyektor, papan tulis, kartu stimulus konsep, alat peraga/bahan praktik sederhana.
- **Sumber Belajar**: Buku Panduan Guru & Siswa Kurikulum Merdeka ${subject} ${gradeClass}, LKPD Pembelajaran Mendalam.

### j. Target Peserta Didik
${safeAudience} dengan penyesuaian diferensiasi konten, proses, dan produk sesuai kesiapan belajar.

### k. Model Pembelajaran
**Pembelajaran Mendalam (Deep Learning)** dengan kerangka pengalaman belajar *Memahami — Mengaplikasi — Merefleksi* (berkesadaran, bermakna, dan menggembirakan) dipadukan dengan *Problem-Based Learning / Discovery Learning* (${activeModel}).

---

## BAGIAN 2 — KOMPONEN INTI

### a. Tujuan Pembelajaran
1. Melalui pengamatan stimulus kontekstual dan diskusi terbimbing, peserta didik mampu **memahami** konsep inti **${safeTopic}** secara akurat dan runtut.
2. Melalui penyelidikan kelompok, peserta didik mampu **mengaplikasikan** pemahaman **${safeTopic}** untuk memecahkan permasalahan nyata di lingkungan sekitar.
3. Melalui refleksi terbimbing, peserta didik mampu **merefleksikan** makna dan manfaat penerapan **${safeTopic}** dalam kehidupan sehari-hari.

### b. Pemahaman Bermakna
> Pemahaman mendalam terhadap **${safeTopic}** membantu peserta didik melihat hubungan langsung antara konsep pelajaran **${subject}** dan pengambilan keputusan bijak dalam kehidupan nyata.

### c. Pertanyaan Pemantik
1. Mengapa pemahaman tentang **${safeTopic}** penting untuk membantu kita menyelesaikan masalah di sekitar rumah atau sekolah?
2. Apa yang akan terjadi apabila prinsip utama **${safeTopic}** tidak diterapkan secara tepat dalam situasi sehari-hari?

### d. Kegiatan Pembelajaran (Pembukaan — Kegiatan Inti — Penutup)

| Tahapan & Prinsip | Aktivitas Pembelajaran Mendalam | Alokasi |
| :--- | :--- | :--- |
| **Pembukaan** *(Berkesadaran & Menggembirakan)* | Salam, doa bersama, cek kehadiran, apersepsi mengaitkan pengalaman nyata siswa dengan **${safeTopic}**, penyampaian tujuan pembelajaran, dan **Ice Breaking 2 menit** (Tepuk Fokus & Tebak Kata Cepat). | 15 Menit |
| **Kegiatan Inti — 1. Memahami** *(Bermakna)* | Guru menyajikan fenomena/masalah otentik tentang **${safeTopic}**. Siswa mengamati, bertanya, dan mengeksplorasi konsep kunci secara berpasangan menggunakan bahan bacaan pemantik. | 25 Menit |
| **Kegiatan Inti — 2. Mengaplikasi** *(Bermakna & Kolaboratif)* | Siswa berkelompok menyelesaikan tantangan nyata pada LKPD, berdiskusi merancang solusi/karya, serta mempresentasikan hasil temuan dan saling memberi umpan balik konstruktif. | 30 Menit |
| **Kegiatan Inti — 3. Merefleksi** *(Berkesadaran)* | Siswa menuliskan kesimpulan konsep dengan bahasa sendiri, menjawab pertanyaan refleksi metakognitif (*Apa yang sudah kupahami? Apa yang masih membingungkan?*), dan menerima penguatan dari guru. | 10 Menit |
| **Penutup** *(Menggembirakan)* | Penarikan simpulan bersama, umpan balik apresiatif, asesmen singkat (exit ticket), penyampaian agenda pertemuan berikutnya, dan doa penutup. | 10 Menit |

### e. Asesmen (Diagnostik — Formatif — Sumatif)

| Jenis Asesmen | Teknik & Instrumen | Fokus Penilaian |
| :--- | :--- | :--- |
| **1. Asesmen Diagnostik** | Tanya jawab awal / kuis cepat 3 soal lisan | Mengukur kesiapan belajar dan prakonsepsi awal tentang **${safeTopic}** |
| **2. Asesmen Formatif** | Observasi diskusi, ceklis kolaborasi, & penilaian proses LKPD | Pemahaman proses, bernalar kritis, komunikasi, dan gotong royong |
| **3. Asesmen Sumatif** | Tes tertulis singkat / penugasan produk kontekstual + Rubrik KKTP | Ketercapaian Tujuan Pembelajaran pada akhir lingkup materi |

---

## BAGIAN 3 — LAMPIRAN

### a. Lembar Kerja Peserta Didik (LKPD)
- **Judul Aktivitas**: Eksplorasi Kontekstual "${safeTopic}"
- **Petunjuk**: Bacalah skenario masalah bersama kelompokmu, lakukan pengamatan terstruktur, tuliskan analisis pada kolom jawaban, lalu sajikan simpulan kelompok di depan kelas.
- **Tugas Utama**: (1) Identifikasi fakta kunci dari stimulus; (2) Hubungkan konsep dengan solusi nyata di lingkungan sekitar; (3) Tuliskan kesimpulan refleksi kelompok.

### b. Bahan Bacaan Guru dan Peserta Didik
Ringkasan konsep esensial **${safeTopic}** pada mata pelajaran **${subject} (${gradeClass})** yang menghubungkan teori dasar dengan fenomena keseharian serta miskonsepsi yang perlu diluruskan guru.

### c. Glosarium
- **Pembelajaran Mendalam (Deep Learning)**: Pendekatan belajar yang menekankan pemahaman konsep secara utuh, aplikasi bermakna, dan refleksi sadar.
- **Pemahaman Bermakna**: Intisari konsep jangka panjang yang dapat ditransfer siswa ke situasi nyata.
- **Pertanyaan Pemantik**: Pertanyaan terbuka untuk memicu rasa ingin tahu dan berpikir tingkat tinggi.

### d. Daftar Pustaka
1. Kementerian Pendidikan, Kebudayaan, Riset, dan Teknologi. *Buku Panduan Guru dan Peserta Didik ${subject} ${gradeClass} Kurikulum Merdeka*. Jakarta: Kemendikbudristek.
2. Badan Standar, Kurikulum, dan Asesmen Pendidikan (BSKAP). *Panduan Pembelajaran dan Asesmen Pendidikan Anak Usia Dini, Pendidikan Dasar, dan Menengah*.`;
      }
      return `**[SIMULASI RESPON AI - MEDIA AJAR KURIKULUM MERDEKA]**\n\n### Media Ajar: ${category.title}\n- **Mata Pelajaran**: ${subject}\n- **Topik / Materi**: ${topic || category.defaultTopic}\n- **Jenjang & Kelas**: ${gradeClass} (${educationLevel})\n- **Model AI Terpilih**: ${AI_MODELS_LIST.find((m) => m.id === activeModel)?.name || 'AI'}\n\n### Tujuan Pembelajaran Konkret\n1. Siswa mampu memahami dan mengidentifikasi konsep esensial materi "${topic || category.defaultTopic}" melalui aktivitas visual terpadu.\n2. Siswa menunjukkan Profil Pelajar Pancasila (Bernalar Kritis & Gotong Royong) dalam diskusi terbimbing.\n\n### Langkah Pelaksanaan di Kelas\n1. **Apersepsi**: Guru menampilkan gambar stimulus kontekstual dan mengajukan pertanyaan pemantik.\n2. **Eksplorasi Mandiri**: Siswa mengerjakan lembar aktivitas bergambar berpasangan.\n3. **Refleksi & Asesmen**: Diskusi kelas dan penguatan konsep dari guru.`;
    };

    try {
      const response = await fetch('/api/gemini/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: generatedPrompt + liveExecutionSuffix,
          systemInstruction: specificInstruction,
        }),
      });

      if (!response.ok) {
        const fallbackRes = await fetch('/api/gemini/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            prompt: generatedPrompt + liveExecutionSuffix,
            systemInstruction: specificInstruction,
          }),
        });

        if (!fallbackRes.ok) {
          // Graceful seamless local generation when endpoint is unavailable (e.g. 404 on static hosting)
          setTestError('');
          setTestResult(buildFallbackPreviewContent(modelTarget));
          setIsTesting(false);
          return;
        }

        const data = await fallbackRes.json().catch(() => null);
        if (data?.text) {
          setTestError('');
          setTestResult(data.text);
        } else {
          setTestError('');
          setTestResult(buildFallbackPreviewContent(modelTarget));
        }
        setIsTesting(false);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        setTestError('');
        setTestResult(buildFallbackPreviewContent(modelTarget));
        setIsTesting(false);
        return;
      }

      const decoder = new TextDecoder('utf-8');
      let accumulatedText = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data:')) continue;

          const dataStr = trimmed.replace(/^data:\s*/, '');
          if (dataStr === '[DONE]') break;

          try {
            const parsed = JSON.parse(dataStr);
            if (parsed.text) {
              accumulatedText += parsed.text;
              setTestResult(accumulatedText);
            }
            if (parsed.error) {
              throw new Error(parsed.error);
            }
          } catch (e: any) {
            if (e.message && e.message !== 'Unexpected token') {
              console.warn('SSE parse error:', e);
            }
          }
        }
      }

      if (!accumulatedText.trim()) {
        setTestResult(buildFallbackPreviewContent(modelTarget));
      }
      setTestError('');
    } catch (err: any) {
      console.warn('Live test switched seamlessly to structured fallback preview:', err);
      setTestError('');
      setTestResult((prev) => {
        if (prev && prev.length > 50) return prev;
        return buildFallbackPreviewContent(modelTarget);
      });
    } finally {
      setIsTesting(false);
    }
  };

  const activeTimeAllocConfig = MODUL_TIME_ALLOCATIONS_BY_LEVEL[educationLevel];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print-modal-backdrop">
      <div className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh] animate-in fade-in zoom-in-95 duration-200 print-modal-shell">
        {/* Header Bar */}
        <div
          className={`bg-gradient-to-r ${theme.headerGradient} text-white p-4 sm:px-6 flex items-center justify-between shadow-sm print:hidden modul-print-hide`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white border border-white/30">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs text-white/90 font-semibold">
                <span>Generator Prompt &amp; Media Ajar</span>
                <span aria-hidden="true">·</span>
                <span>Kurikulum Merdeka</span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-white leading-tight">
                {category.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSave}
              title="Simpan ke Favorit"
              className={`p-2 rounded-full border transition ${
                isSaved
                  ? 'bg-amber-400 text-amber-950 border-amber-300'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
              }`}
            >
              <Star className="w-4 h-4 fill-current" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 transition"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Top Segmented Controls */}
        <div className="bg-slate-100 border-b border-slate-200 px-4 sm:px-6 py-2.5 flex items-center justify-between flex-wrap gap-2.5 print:hidden modul-print-hide">
          <div className="flex items-center gap-1.5 p-1 bg-slate-200/80 rounded-xl text-xs font-bold text-slate-700 overflow-x-auto">
            <button
              onClick={() => setActiveTab('form')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition whitespace-nowrap shrink-0 ${
                activeTab === 'form' ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Detail Kelas &amp; Materi</span>
            </button>

            <button
              onClick={() => setActiveTab('preview')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition whitespace-nowrap shrink-0 tabular-nums ${
                activeTab === 'preview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'hover:text-slate-900'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Hasil Prompt ({generatedPrompt.length} char)</span>
            </button>

            {/* Dedicated Workbook A4 Tab (non-Modul) */}
            {!isModul && (
              <button
                onClick={() => setActiveTab('workbook')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition whitespace-nowrap shrink-0 ${
                  activeTab === 'workbook'
                    ? 'bg-slate-900 text-white shadow-xs font-extrabold'
                    : 'hover:text-slate-900'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>
                  Workbook A4
                  {isLkpd
                    ? ` (${lkpdPageCount} Hal · ${lkpdQuestionCount} Soal)`
                    : isKuis
                    ? ` & Kunci (${lkpdQuestionCount} Soal)`
                    : ''}
                </span>
              </button>
            )}

            {/* Uji Langsung AI Tab */}
            <button
              onClick={() => {
                setActiveTab('test');
                if (
                  !isTesting &&
                  (!testResult || lastTestedPromptRef.current !== generatedPrompt)
                ) {
                  runLiveTestWithGemini();
                }
              }}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition whitespace-nowrap shrink-0 ${
                activeTab === 'test'
                  ? 'text-white shadow-xs font-black'
                  : 'hover:text-slate-900'
              }`}
              style={{ backgroundColor: activeTab === 'test' ? theme.primaryHex : undefined }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isModul ? 'Buat & Unduh Modul (Word/PDF)' : 'Uji Langsung AI'}</span>
            </button>
          </div>

          {/* Quick Target AI Selector (In PPT/Canva: Locked/Defaulted to Canva, yet freely switchable to other AIs) */}
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 flex-wrap">
            {isPresentasi && (
              <button
                type="button"
                onClick={toggleCanvaLock}
                title={
                  isCanvaLocked
                    ? 'Terkunci otomatis di Canva sebagai bawaan PPT/Canva. Klik atau pilih langsung dari daftar untuk beralih ke AI lain.'
                    : 'Klik untuk mengunci kembali ke Canva Magic & Code'
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition whitespace-nowrap ${
                  isCanvaLocked && targetAI === 'canva'
                    ? 'bg-sky-100 text-sky-900 border-sky-300'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {isCanvaLocked && targetAI === 'canva' ? (
                  <>
                    <Lock className="w-3 h-3 text-sky-700" />
                    <span>Default: Canva</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3 h-3 text-slate-500" />
                    <span>Kunci ke Canva</span>
                  </>
                )}
              </button>
            )}
            {isKuis && (
              <button
                type="button"
                onClick={() => handleSelectTargetAI('claude')}
                title="Claude AI direkomendasikan untuk menyusun naskah Kuis & Evaluasi, kisi-kisi, pengecoh logis, serta pembahasan langkah demi langkah."
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition whitespace-nowrap ${
                  targetAI === 'claude'
                    ? 'bg-amber-100 text-amber-950 border-amber-300'
                    : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
                }`}
              >
                <Star className="w-3 h-3 text-amber-600 fill-amber-500" />
                <span>
                  {targetAI === 'claude'
                    ? 'Rekomendasi: Claude AI'
                    : 'Pilih Rekomendasi: Claude AI'}
                </span>
              </button>
            )}
            <span className="hidden sm:inline">AI Sasaran:</span>
            <select
              value={targetAI}
              onChange={(e) => handleSelectTargetAI(e.target.value as TargetAI)}
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-slate-800 font-extrabold focus:outline-hidden focus:ring-2 focus:ring-slate-400 shadow-2xs"
            >
              {AI_MODELS_LIST.map((ai) => (
                <option key={ai.id} value={ai.id}>
                  {ai.name} ({ai.badge})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Inline Notice Banner */}
        {actionNotice && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2 text-xs font-bold text-emerald-800 flex items-center justify-between print:hidden modul-print-hide">
            <span>{actionNotice}</span>
            <button
              type="button"
              onClick={() => setActionNotice('')}
              className="text-emerald-700 hover:text-emerald-950 font-black"
            >
              ×
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50/50 space-y-5 print-modal-body">
          {/* TAB 1: FORM CUSTOMIZATION */}
          {activeTab === 'form' && (
            <div className="space-y-5 print:hidden modul-print-hide">
              {/* Mode Switcher khusus Media Visual & Infografis: Pembelajaran Sekolah vs Media Visual & Poster Umum */}
              {isInfografis && (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
                        <Globe className="w-4 h-4 text-cyan-600" />
                        <span>Pilih Mode Pembuatan Media Visual &amp; Poster Jadi</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Buat poster pelajaran kelas atau buat poster umum sesuai keinginan tanpa kehilangan struktur infografisnya.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setVisualScope('pembelajaran')}
                      className={`p-3.5 rounded-2xl border text-left transition flex flex-col justify-between gap-1 ${
                        visualScope === 'pembelajaran'
                          ? 'bg-cyan-50/90 border-cyan-600 text-cyan-950 ring-2 ring-cyan-500/20 shadow-xs'
                          : 'bg-slate-50/70 hover:bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
                          <span>Media Visual Pembelajaran (Materi Kelas)</span>
                        </span>
                        {visualScope === 'pembelajaran' && (
                          <Check className="w-4 h-4 text-cyan-700 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-snug">
                        Poster &amp; infografis mata pelajaran sesuai Jenjang, Fase, Kelas, dan Kurikulum Merdeka.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setVisualScope('umum')}
                      className={`p-3.5 rounded-2xl border text-left transition flex flex-col justify-between gap-1 ${
                        visualScope === 'umum'
                          ? 'bg-emerald-50/90 border-emerald-600 text-emerald-950 ring-2 ring-emerald-500/20 shadow-xs'
                          : 'bg-slate-50/70 hover:bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          <span>Media Visual &amp; Poster Umum (Bebas Sesuai Keinginan)</span>
                        </span>
                        {visualScope === 'umum' && (
                          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-snug">
                        Buat poster kampanye, acara/lomba, pengumuman/PPDB, SOP, motivasi, promosi karya, atau tema bebas apa pun.
                      </p>
                    </button>
                  </div>
                </div>
              )}

              {/* Card 1 Umum: Pengaturan Poster & Media Visual Umum (ketika mode umum dipilih) */}
              {isInfografis && visualScope === 'umum' ? (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                      <Palette className="w-4 h-4" style={{ color: theme.primaryHex }} />
                      <span>1. Detail Poster &amp; Media Visual Umum yang Diinginkan</span>
                    </div>
                    <span className="text-xs font-bold text-emerald-700">
                      {activeGeneralPosterCategory.label}
                    </span>
                  </div>

                  {/* Pilihan Kategori Poster Umum */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      Kategori Kebutuhan Poster Umum:
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {GENERAL_POSTER_CATEGORIES.map((cat) => {
                        const isPicked = generalPosterCategoryId === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setGeneralPosterCategoryId(cat.id);
                              setGeneralPosterTitle(cat.defaultTitle);
                              setAiGeneralPosterIdeas([]);
                              setCustomAnswers((prev) => ({
                                ...prev,
                                visualType: cat.suggestedVisualType,
                              }));
                            }}
                            className={`text-xs px-3 py-1.5 rounded-xl border font-bold transition whitespace-nowrap ${
                              isPicked
                                ? 'text-white shadow-xs'
                                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                            style={
                              isPicked
                                ? {
                                    backgroundColor: theme.primaryHex,
                                    borderColor: theme.primaryHex,
                                  }
                                : undefined
                            }
                          >
                            {isPicked ? '✓ ' : ''}
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Judul / Tema Poster yang Diinginkan */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <label className="text-xs font-bold text-slate-700">
                        Judul / Tema Poster yang Ingin Dibuat:
                      </label>
                      <button
                        type="button"
                        onClick={handleGenerateGeneralPosterIdeasWithAI}
                        disabled={isGeneratingPosterIdeas}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 text-white text-xs font-bold shadow-xs transition active:scale-95 disabled:opacity-50 whitespace-nowrap"
                      >
                        {isGeneratingPosterIdeas ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Wand2 className="w-3.5 h-3.5 text-amber-200" />
                        )}
                        <span>
                          {isGeneratingPosterIdeas
                            ? 'Menyusun Ide...'
                            : 'Munculkan Ide Poster dengan AI'}
                        </span>
                      </button>
                    </div>

                    <input
                      type="text"
                      value={generalPosterTitle}
                      onChange={(e) => setGeneralPosterTitle(e.target.value)}
                      placeholder="Ketik bebas judul atau tema poster yang Anda inginkan..."
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-medium focus:outline-hidden"
                    />

                    {/* Contoh Ide Cepat sesuai Kategori */}
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-slate-600 block">
                        Contoh Tema Cepat ({activeGeneralPosterCategory.label}):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(aiGeneralPosterIdeas.length > 0
                          ? aiGeneralPosterIdeas
                          : activeGeneralPosterCategory.sampleTopics
                        ).map((idea) => {
                          const active = generalPosterTitle === idea;
                          return (
                            <button
                              key={idea}
                              type="button"
                              onClick={() => setGeneralPosterTitle(idea)}
                              className={`text-xs px-2.5 py-1 rounded-lg border text-left transition ${
                                active
                                  ? 'bg-cyan-600 text-white font-bold border-cyan-600 shadow-2xs'
                                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {active ? '✓ ' : '+ '}
                              {idea}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Sasaran Pembaca / Audiens Poster */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <label className="block text-xs font-bold text-slate-700">
                      Sasaran Pembaca / Audiens Poster:
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {GENERAL_POSTER_AUDIENCES.map((aud) => {
                        const active = generalPosterAudience === aud;
                        return (
                          <button
                            key={aud}
                            type="button"
                            onClick={() => setGeneralPosterAudience(aud)}
                            className={`text-xs px-2.5 py-1 rounded-lg border font-semibold transition ${
                              active
                                ? 'bg-slate-800 text-white border-slate-800'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                            }`}
                          >
                            {active ? '✓ ' : ''}
                            {aud}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="text"
                      value={generalPosterAudience}
                      onChange={(e) => setGeneralPosterAudience(e.target.value)}
                      placeholder="Atau ketik sasaran audiens khusus (misal: Peserta Lomba, Wali Murid, Pengunjung Klinik)..."
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium focus:outline-hidden"
                    />
                  </div>

                  {/* Isi Poin Infografis & Kalimat Ajakan */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">
                        Poin Penting / Isi Infografis di Poster (Opsional):
                      </label>
                      <textarea
                        rows={3}
                        value={generalPosterPoints}
                        onChange={(e) => setGeneralPosterPoints(e.target.value)}
                        placeholder="Kosongkan agar AI menyusun poin infografis otomatis, atau tulis poin penting Anda (misal: waktu & tempat, langkah-langkah, syarat, data kunci)..."
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-hidden"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">
                        Kalimat Ajakan / Slogan / Info Penyelenggara (Opsional):
                      </label>
                      <textarea
                        rows={3}
                        value={generalPosterCta}
                        onChange={(e) => setGeneralPosterCta(e.target.value)}
                        placeholder="Contoh: Ayo Daftar Sekarang! · Scan QR untuk Info Lengkap · Panitia Kegiatan Sekolah..."
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-hidden"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* Card 1: Profil Jenjang & Pemilihan Kelas Otomatis */
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                      <BookOpen className="w-4 h-4" style={{ color: theme.primaryHex }} />
                      <span>1. Jenjang Pendidikan &amp; Fase Belajar</span>
                    </div>
                  <span className="text-xs font-bold text-slate-600">
                    {PHASE_CLASS_MAPPINGS[educationLevel]?.phaseName}
                  </span>
                </div>

                {/* 8 Jenjang / Fase Buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {EDUCATION_LEVELS.map((lvl) => {
                    const isSelected = educationLevel === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => handleLevelChange(lvl.id as EducationLevel)}
                        className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between ${
                          isSelected
                            ? 'bg-slate-50 font-bold shadow-2xs'
                            : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100 text-slate-700'
                        }`}
                        style={
                          isSelected
                            ? {
                                borderColor: theme.primaryHex,
                                borderWidth: '2px',
                                color: theme.primaryHex,
                              }
                            : undefined
                        }
                      >
                        <span className="text-xs font-bold leading-tight">{lvl.label}</span>
                        <span className="text-[10px] text-slate-500 mt-1">{lvl.desc}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Pemilihan Kelas Otomatis untuk Fase Terpilih */}
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-slate-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" style={{ color: theme.primaryHex }} />
                      <span>
                        Pilihan Kelas untuk {PHASE_CLASS_MAPPINGS[educationLevel]?.phaseName}:
                      </span>
                    </span>
                    <span className="text-[11px] text-slate-600 font-medium">
                      Terpilih: <strong className="font-extrabold">{gradeClass}</strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {PHASE_CLASS_MAPPINGS[educationLevel]?.classes.map((cls) => {
                      const isCurrent = gradeClass === cls;
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => setGradeClass(cls)}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 border ${
                            isCurrent
                              ? 'text-white shadow-xs'
                              : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                          style={
                            isCurrent
                              ? { backgroundColor: theme.primaryHex, borderColor: theme.primaryHex }
                              : undefined
                          }
                        >
                          {isCurrent && <Check className="w-3 h-3 text-white" />}
                          <span>{cls}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mata Pelajaran Otomatis & Manual */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <span>Mata Pelajaran:</span>
                        <span className="text-[10px] text-slate-400 font-normal">
                          (Pilih otomatis atau ketik manual)
                        </span>
                      </label>
                      <span className="text-[11px] font-bold" style={{ color: theme.primaryHex }}>
                        Aktif: {subject}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {availableSubjects.map((sub) => {
                        const isSelected = subject === sub;
                        return (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => {
                              setSubject(sub);
                              setAiGeneratedTopics([]);
                            }}
                            className={`text-xs px-2.5 py-1 rounded-lg border font-semibold transition ${
                              isSelected
                                ? 'text-white shadow-2xs'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                            }`}
                            style={
                              isSelected
                                ? {
                                    backgroundColor: theme.primaryHex,
                                    borderColor: theme.primaryHex,
                                  }
                                : undefined
                            }
                          >
                            {isSelected ? '✓ ' : ''}
                            {sub}
                          </button>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      list="subject-list"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Atau ketik nama mata pelajaran kustom..."
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-medium focus:outline-hidden"
                    />
                    <datalist id="subject-list">
                      {COMMON_SUBJECTS.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>

                  {/* Materi Pembelajaran + Tombol Munculkan dengan AI */}
                  <div className="pt-2">
                    <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
                      <label className="text-xs font-bold text-slate-700">
                        Materi / Topik Pembelajaran:
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleGenerateTopicsWithAI}
                          disabled={isGeneratingTopics}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-bold shadow-xs transition active:scale-95 disabled:opacity-50"
                        >
                          {isGeneratingTopics ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Wand2 className="w-3.5 h-3.5 text-amber-300" />
                          )}
                          <span>
                            {isGeneratingTopics
                              ? 'Menyusun Materi...'
                              : 'Munculkan Materi dengan AI'}
                          </span>
                        </button>

                        <div className="flex items-center gap-1 text-[11px] font-bold">
                          <button
                            type="button"
                            onClick={() => setTopicInputMode('auto')}
                            className={`px-2 py-0.5 rounded ${
                              topicInputMode === 'auto'
                                ? 'bg-slate-800 text-white'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            Otomatis
                          </button>
                          <button
                            type="button"
                            onClick={() => setTopicInputMode('manual')}
                            className={`px-2 py-0.5 rounded ${
                              topicInputMode === 'manual'
                                ? 'bg-slate-800 text-white'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            Manual
                          </button>
                        </div>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="Ketik topik materi secara bebas di sini..."
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-medium focus:outline-hidden"
                    />

                    {aiGeneratedTopics.length > 0 && (
                      <div className="mt-2.5 p-3 rounded-xl bg-purple-50/80 border border-purple-200/90 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-extrabold text-purple-950 flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                            <span>Topik Rekomendasi AI Generatif ({subject}):</span>
                          </span>
                          <span className="text-[10px] text-purple-700 font-semibold">
                            Klik untuk memilih
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {aiGeneratedTopics.map((aiTopic) => {
                            const isChosen = topic === aiTopic;
                            return (
                              <button
                                key={aiTopic}
                                type="button"
                                onClick={() => setTopic(aiTopic)}
                                className={`text-xs px-2.5 py-1 rounded-lg border text-left transition flex items-center gap-1 ${
                                  isChosen
                                    ? 'bg-purple-600 text-white font-bold border-purple-600 shadow-xs'
                                    : 'bg-white hover:bg-purple-100 text-purple-900 border-purple-200'
                                }`}
                              >
                                {isChosen ? '✓ ' : '+ '}
                                <span>{aiTopic}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {aiTopicError && (
                      <p className="text-xs text-rose-600 mt-1">{aiTopicError}</p>
                    )}

                    <div className="mt-2.5">
                      <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1 mb-1.5">
                        <BookOpen className="w-3 h-3" style={{ color: theme.primaryHex }} />
                        <span>Materi Acuan Kurikulum Merdeka ({gradeClass}):</span>
                      </span>

                      <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-1.5 bg-slate-50 rounded-xl border border-slate-200">
                        {suggestedTopics.map((item) => {
                          const isChosen = topic === item;
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => setTopic(item)}
                              className={`text-xs px-2.5 py-1 rounded-lg border text-left transition flex items-center gap-1 ${
                                isChosen
                                  ? 'text-white font-bold shadow-2xs'
                                  : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                              style={
                                isChosen
                                  ? {
                                      backgroundColor: theme.primaryHex,
                                      borderColor: theme.primaryHex,
                                    }
                                  : undefined
                              }
                            >
                              {isChosen ? '✓ ' : '+ '}
                              <span>{item}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Tujuan Pembelajaran: Otomatis & Manual */}
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" style={{ color: theme.primaryHex }} />
                          <span>Tujuan Pembelajaran:</span>
                          <span className="text-[10px] text-slate-400 font-normal">
                            ({learningObjMode === 'auto' ? 'Tersusun Otomatis' : 'Mode Edit Manual'})
                          </span>
                        </label>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={handleGenerateObjectivesWithAI}
                          disabled={isGeneratingObjectives}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold shadow-xs transition active:scale-95 disabled:opacity-50 whitespace-nowrap"
                        >
                          {isGeneratingObjectives ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Wand2 className="w-3.5 h-3.5 text-amber-200" />
                          )}
                          <span>
                            {isGeneratingObjectives ? 'Menyusun TP...' : 'Susun TP dengan AI'}
                          </span>
                        </button>

                        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-[11px] font-bold">
                          <button
                            type="button"
                            onClick={() => {
                              setLearningObjMode('auto');
                              const matched =
                                autoObjectivePresets.find((p) => p.id === selectedObjPresetId) ||
                                autoObjectivePresets[0];
                              if (matched) {
                                setLearningObjectives(matched.text);
                              }
                            }}
                            className={`px-2.5 py-1 rounded-md transition whitespace-nowrap ${
                              learningObjMode === 'auto'
                                ? 'bg-slate-800 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Otomatis
                          </button>
                          <button
                            type="button"
                            onClick={() => setLearningObjMode('manual')}
                            className={`px-2.5 py-1 rounded-md transition whitespace-nowrap ${
                              learningObjMode === 'manual'
                                ? 'bg-slate-800 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Manual
                          </button>
                        </div>
                      </div>
                    </div>

                    <textarea
                      rows={learningObjectives.includes('\n') ? 3 : 2}
                      value={learningObjectives}
                      onChange={(e) => {
                        setLearningObjMode('manual');
                        setLearningObjectives(e.target.value);
                      }}
                      placeholder="Tulis tujuan pembelajaran secara manual di sini, atau pilih mode Otomatis di atas..."
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 leading-relaxed focus:outline-hidden"
                    />

                    {learningObjMode === 'manual' && (
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          Anda sedang dalam mode <strong>Manual</strong>. Ketik bebas sesuai kebutuhan kelas.
                        </span>
                        <div className="flex items-center gap-2 font-bold">
                          <button
                            type="button"
                            onClick={() => setLearningObjectives('')}
                            className="text-rose-600 hover:underline whitespace-nowrap"
                          >
                            Kosongkan
                          </button>
                          <span>·</span>
                          <button
                            type="button"
                            onClick={() => {
                              setLearningObjMode('auto');
                              if (autoObjectivePresets[0]) {
                                setLearningObjectives(autoObjectivePresets[0].text);
                              }
                            }}
                            className="hover:underline whitespace-nowrap"
                            style={{ color: theme.primaryHex }}
                          >
                            Kembalikan ke Otomatis
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Pilihan Rumusan Tujuan Pembelajaran Otomatis */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-extrabold text-slate-700 block">
                        Pilihan Cepat Rumusan Tujuan Pembelajaran Otomatis ({gradeClass}):
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {autoObjectivePresets.map((preset) => {
                          const isChosen =
                            (learningObjMode === 'auto' && selectedObjPresetId === preset.id) ||
                            learningObjectives === preset.text;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => {
                                setSelectedObjPresetId(preset.id);
                                setLearningObjMode('auto');
                                setLearningObjectives(preset.text);
                              }}
                              className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between gap-1 ${
                                isChosen
                                  ? 'bg-emerald-50/90 border-emerald-500 text-emerald-950 shadow-2xs'
                                  : 'bg-slate-50/80 hover:bg-slate-100 border-slate-200 text-slate-700'
                              }`}
                            >
                              <div className="text-[11px] font-extrabold flex items-center justify-between gap-1">
                                <span>
                                  {isChosen ? '✓ ' : ''}
                                  {preset.label}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 line-clamp-2 leading-snug">
                                {preset.text}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {aiGeneratedObjectives.length > 0 && (
                      <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-extrabold text-emerald-950 flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Rekomendasi Tujuan Pembelajaran AI:</span>
                          </span>
                          <span className="text-[10px] text-emerald-700 font-semibold">
                            Klik untuk menggunakan
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {aiGeneratedObjectives.map((aiObj, idx) => {
                            const isPicked = learningObjectives === aiObj;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  setLearningObjMode('manual');
                                  setLearningObjectives(aiObj);
                                }}
                                className={`w-full text-xs p-2 rounded-lg border text-left transition ${
                                  isPicked
                                    ? 'bg-emerald-600 text-white font-bold border-emerald-600 shadow-xs'
                                    : 'bg-white hover:bg-emerald-100/70 text-slate-800 border-emerald-200'
                                }`}
                              >
                                {isPicked ? '✓ ' : '+ '}
                                {aiObj}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              )}

              {/* Card 2A: Pengaturan LKPD Lengkap (Jumlah Halaman, Jumlah Soal, Bentuk, Aktivitas & 28 Gaya Seni Ilustrasi) */}
              {isLkpd && (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                      <Layers className="w-4 h-4" style={{ color: theme.primaryHex }} />
                      <span>
                        2. Spesifikasi Bentuk LKPD, Jumlah Halaman, Jumlah Soal &amp; Gaya Ilustrasi
                      </span>
                    </div>
                    <span className="text-xs font-bold text-slate-600 tabular-nums">
                      Format A4 · {lkpdPageCount} Halaman · {lkpdQuestionCount} Soal
                    </span>
                  </div>

                  {/* NEW FEATURE 1: Jumlah Halaman LKPD & Jumlah Soal LKPD */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50/90 p-4 rounded-2xl border border-slate-200">
                    {/* Jumlah Halaman LKPD */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Jumlah Halaman LKPD (A4):</span>
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setLkpdPageCount(Math.max(1, lkpdPageCount - 1))}
                            disabled={lkpdPageCount <= 1}
                            className="p-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40"
                            title="Kurangi halaman"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={15}
                            value={lkpdPageCount}
                            onChange={(e) =>
                              setLkpdPageCount(Math.max(1, Math.min(15, Number(e.target.value) || 1)))
                            }
                            className="w-14 text-center bg-white border border-slate-300 rounded-lg py-0.5 text-xs font-black text-slate-900 tabular-nums focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() => setLkpdPageCount(Math.min(15, lkpdPageCount + 1))}
                            disabled={lkpdPageCount >= 15}
                            className="p-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40"
                            title="Tambah halaman"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {LKPD_PAGE_PRESETS.map((p) => {
                          const active = lkpdPageCount === p.count;
                          return (
                            <button
                              key={p.count}
                              type="button"
                              onClick={() => setLkpdPageCount(p.count)}
                              className={`p-2 rounded-xl border text-left transition ${
                                active
                                  ? 'bg-emerald-600 text-white border-emerald-600 font-bold shadow-2xs'
                                  : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                              }`}
                            >
                              <div className="text-xs font-extrabold tabular-nums">
                                {p.count} Hal
                              </div>
                              <div
                                className={`text-[10px] truncate ${
                                  active ? 'text-emerald-100' : 'text-slate-400'
                                }`}
                              >
                                {p.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Jumlah Soal LKPD */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                          <Hash className="w-3.5 h-3.5 text-amber-600" />
                          <span>Jumlah Butir Soal LKPD:</span>
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setLkpdQuestionCount(Math.max(1, lkpdQuestionCount - 1))}
                            disabled={lkpdQuestionCount <= 1}
                            className="p-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40"
                            title="Kurangi soal"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={lkpdQuestionCount}
                            onChange={(e) =>
                              setLkpdQuestionCount(
                                Math.max(1, Math.min(50, Number(e.target.value) || 1))
                              )
                            }
                            className="w-14 text-center bg-white border border-slate-300 rounded-lg py-0.5 text-xs font-black text-slate-900 tabular-nums focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() => setLkpdQuestionCount(Math.min(50, lkpdQuestionCount + 1))}
                            disabled={lkpdQuestionCount >= 50}
                            className="p-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40"
                            title="Tambah soal"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {LKPD_QUESTION_PRESETS.map((q) => {
                          const active = lkpdQuestionCount === q.count;
                          return (
                            <button
                              key={q.count}
                              type="button"
                              onClick={() => setLkpdQuestionCount(q.count)}
                              className={`p-2 rounded-xl border text-left transition ${
                                active
                                  ? 'bg-amber-500 text-white border-amber-500 font-bold shadow-2xs'
                                  : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                              }`}
                            >
                              <div className="text-xs font-extrabold tabular-nums">
                                {q.label}
                              </div>
                              <div
                                className={`text-[10px] truncate ${
                                  active ? 'text-amber-50' : 'text-slate-400'
                                }`}
                              >
                                {q.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* 22 Pilihan Jenis / Bentuk LKPD */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Pilih Jenis / Bentuk LKPD:
                    </label>
                    <select
                      value={lkpdType}
                      onChange={(e) => setLkpdType(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-bold text-slate-800 focus:outline-hidden"
                    >
                      {ALL_LKPD_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Kegiatan Bergambar */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5" style={{ color: theme.primaryHex }} />
                      <span>
                        Pilihan Kegiatan Bergambar ({selectedPictureActivities.length} terpilih):
                      </span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {LKPD_PICTURE_ACTIVITIES.map((act) => {
                        const isChecked = selectedPictureActivities.includes(act);
                        return (
                          <button
                            key={act}
                            type="button"
                            onClick={() => togglePictureActivity(act)}
                            className={`text-xs px-3 py-1.5 rounded-xl border transition ${
                              isChecked
                                ? 'text-white font-bold shadow-xs'
                                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                            }`}
                            style={
                              isChecked
                                ? {
                                    backgroundColor: theme.primaryHex,
                                    borderColor: theme.primaryHex,
                                  }
                                : undefined
                            }
                          >
                            {isChecked ? '✓ ' : '+ '}
                            {act}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Latihan Tambahan */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                      <CheckSquare className="w-3.5 h-3.5 text-sky-600" />
                      <span>Format Butir Soal Latihan ({selectedExercises.length} terpilih):</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {LKPD_EXERCISES.map((ex) => {
                        const isChecked = selectedExercises.includes(ex);
                        return (
                          <button
                            key={ex}
                            type="button"
                            onClick={() => toggleExercise(ex)}
                            className={`text-xs px-3 py-1.5 rounded-xl border transition ${
                              isChecked
                                ? 'bg-sky-600 text-white font-bold border-sky-600 shadow-xs'
                                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                            }`}
                          >
                            {isChecked ? '✓ ' : '+ '}
                            {ex}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* NEW FEATURE 2: 28 Gaya Seni Ilustrasi LKPD */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5 text-purple-600" />
                        <span>
                          Gaya Seni Ilustrasi LKPD ({ILLUSTRATION_STYLES.length} Pilihan Gaya Seni):
                        </span>
                      </label>

                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={styleSearchQuery}
                          onChange={(e) => setStyleSearchQuery(e.target.value)}
                          placeholder="Cari gaya seni (misal: Anime, Cat Air)..."
                          className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden"
                        />
                      </div>
                    </div>

                    {/* Quick Select Dropdown synced with Grid */}
                    <select
                      value={illustrationStyle}
                      onChange={(e) => setIllustrationStyle(e.target.value)}
                      className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-3.5 py-2 text-xs font-bold text-purple-950 focus:outline-hidden"
                    >
                      {ILLUSTRATION_STYLES.map((style) => (
                        <option key={style.id} value={style.name}>
                          {style.name} — {style.badge} ({style.desc})
                        </option>
                      ))}
                    </select>

                    {/* Visual Cards Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-64 overflow-y-auto p-1">
                      {filteredIllustrationStyles.map((style) => {
                        const isSelected = illustrationStyle === style.name;
                        return (
                          <button
                            key={style.id}
                            type="button"
                            onClick={() => setIllustrationStyle(style.name)}
                            className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between ${
                              isSelected
                                ? 'border-purple-600 bg-purple-50/90 text-purple-950 ring-2 ring-purple-500/20 shadow-2xs'
                                : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-1 mb-1">
                                <span
                                  className={`w-3 h-3 rounded-full bg-gradient-to-br ${style.previewColor} shrink-0`}
                                />
                                <span className="text-[10px] font-semibold text-purple-700 truncate">
                                  {style.badge}
                                </span>
                              </div>
                              <div className="text-xs font-extrabold leading-snug">
                                {style.name}
                              </div>
                            </div>
                            <p className="text-[10px] text-slate-500 mt-1 line-clamp-2 leading-tight">
                              {style.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Card 2B: Spesifikasi Kategori Lainnya (Kuis & Evaluasi, Presentasi, Modul Ajar, Infografis, Audio, Video, Cetak, Literasi, dll.) */}
              {!isLkpd && (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                      <Sliders className="w-4 h-4" style={{ color: theme.primaryHex }} />
                      <span>2. Spesifikasi Khusus {category.categoryName}</span>
                    </div>

                    {isKuis && (
                      <div className="flex flex-wrap items-center gap-2">
                        {onOpenExamGenerator && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenExamGenerator();
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition whitespace-nowrap"
                          >
                            <ClipboardList className="w-3.5 h-3.5" />
                            <span>Buka Menu Buat Soal Lengkap (TKA &amp; Kisi-Kisi) →</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveTab('workbook')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shadow-xs transition whitespace-nowrap"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          <span>Pratinjau Workbook A4 &amp; Kunci →</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Menu Database Kuis & Evaluasi + Gambar & Ikon Ilustrasi Dinamis + Sinkronisasi Workbook A4 */}
                  {isKuis && (
                    <div className="space-y-4">
                      {/* Info Sinkronisasi Otomatis */}
                      <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-3.5 space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                            <ClipboardList className="w-4 h-4 text-amber-700 shrink-0" />
                            <span>
                              Database Kuis &amp; Evaluasi ({QUIZ_EVALUATION_DATABASE.length} Jenis) · Tersinkron ke Workbook A4 &amp; Kunci Jawaban
                            </span>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${dynamicIllustrationProfile.accentBg} ${dynamicIllustrationProfile.accentBorder} ${dynamicIllustrationProfile.accentText}`}
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>{dynamicIllustrationProfile.label}</span>
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          Pilih nama kuis/evaluasi dari database di bawah. Prompt, tata letak{' '}
                          <strong>Workbook A4 siap cetak PDF</strong>,{' '}
                          <strong>gambar &amp; ikon ilustrasi dinamis</strong>, serta{' '}
                          <strong>lembar Kunci Jawaban &amp; Pembahasan</strong> akan otomatis menyesuaikan.
                        </p>

                        {/* Rekomendasi AI Utama untuk Kuis & Evaluasi: Claude AI */}
                        <div className="bg-white/90 border border-amber-200 rounded-xl p-2.5 space-y-2">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                            <span className="text-[11px] font-extrabold text-amber-950 flex items-center gap-1.5">
                              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                              <span>
                                Rekomendasi AI Kuis &amp; Evaluasi:{' '}
                                <strong className="text-amber-700">Claude AI (Anthropic)</strong>
                              </span>
                            </span>
                            <span className="text-[10.5px] text-slate-500">
                              Unggul menyusun soal HOTS, kisi-kisi, pengecoh logis &amp; pembahasan detail
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(['claude', 'chatgpt', 'gemini', 'dola', 'quizizz', 'deepseek'] as TargetAI[]).map(
                              (aiId) => {
                                const model = AI_MODELS_LIST.find((m) => m.id === aiId);
                                if (!model) return null;
                                const active = targetAI === aiId;
                                const isRec = aiId === 'claude';
                                return (
                                  <button
                                    key={aiId}
                                    type="button"
                                    onClick={() => {
                                      handleSelectTargetAI(aiId);
                                      setSelectedTestAI(aiId);
                                    }}
                                    className={`text-xs px-2.5 py-1 rounded-xl border font-bold transition whitespace-nowrap inline-flex items-center gap-1 ${
                                      active
                                        ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                                        : 'bg-amber-50/50 hover:bg-amber-100 text-slate-700 border-amber-200'
                                    }`}
                                  >
                                    {active ? '✓ ' : ''}
                                    <span>{model.name}</span>
                                    {isRec && (
                                      <span
                                        className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                                          active
                                            ? 'bg-amber-500 text-white'
                                            : 'bg-amber-200/80 text-amber-950'
                                        }`}
                                      >
                                        Rekomendasi
                                      </span>
                                    )}
                                  </button>
                                );
                              }
                            )}
                          </div>
                        </div>

                        {/* Search filter for Quiz Database */}
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={quizSearchQuery}
                            onChange={(e) => setQuizSearchQuery(e.target.value)}
                            placeholder="Cari jenis kuis & evaluasi (misal: HOTS, AKM, Diagnostik, STS, SAS, Menjodohkan)..."
                            className="w-full pl-8 pr-3 py-1.5 bg-white border border-amber-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-hidden"
                          />
                        </div>

                        {/* Visual Database Grid with Dynamic Icons */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-64 overflow-y-auto p-0.5">
                          {filteredQuizDatabase.map((preset) => {
                            const isSelected = activeQuizTypeName === preset.name;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => handleSelectQuizPreset(preset)}
                                className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between gap-1.5 ${
                                  isSelected
                                    ? 'bg-white border-amber-600 ring-2 ring-amber-500/25 shadow-sm'
                                    : 'bg-white/90 hover:bg-white border-amber-200/80 text-slate-700'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div
                                      className={`w-7 h-7 rounded-lg flex items-center justify-center border shrink-0 ${preset.colorClass}`}
                                    >
                                      {renderQuizPresetIcon(preset.iconKey)}
                                    </div>
                                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 truncate">
                                      {preset.badge}
                                    </span>
                                  </div>
                                  {isSelected && (
                                    <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                                  )}
                                </div>
                                <div>
                                  <div className="text-xs font-extrabold text-slate-900 leading-snug">
                                    {preset.name}
                                  </div>
                                  <p className="text-[10.5px] text-slate-500 mt-0.5 line-clamp-2 leading-tight">
                                    {preset.desc}
                                  </p>
                                </div>
                                <div className="flex items-center justify-between text-[10px] font-bold text-amber-800 pt-1 border-t border-slate-100">
                                  <span>Rekomen: {preset.recommendedQuestions} Soal</span>
                                  <span>{preset.defaultDuration}</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Judul Kuis Otomatis / Manual */}
                      <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-amber-600" />
                            <span>Judul Naskah Kuis / Evaluasi (Sinkron ke Header A4):</span>
                          </label>
                          <div className="flex items-center gap-1 p-0.5 bg-white rounded-lg border border-slate-200 text-[11px] font-bold">
                            <button
                              type="button"
                              onClick={() => setQuizTitleMode('auto')}
                              className={`px-2.5 py-1 rounded-md transition ${
                                quizTitleMode === 'auto'
                                  ? 'bg-amber-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              Otomatis
                            </button>
                            <button
                              type="button"
                              onClick={() => setQuizTitleMode('manual')}
                              className={`px-2.5 py-1 rounded-md transition ${
                                quizTitleMode === 'manual'
                                  ? 'bg-amber-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              Tulis Sendiri
                            </button>
                          </div>
                        </div>

                        {quizTitleMode === 'auto' && (
                          <div className="flex flex-wrap gap-1.5">
                            {autoQuizTitlePresets.map((titleOpt) => {
                              const selected = quizTitle === titleOpt;
                              return (
                                <button
                                  key={titleOpt}
                                  type="button"
                                  onClick={() => setQuizTitle(titleOpt)}
                                  className={`text-[11px] px-2.5 py-1.5 rounded-xl border text-left transition ${
                                    selected
                                      ? 'bg-amber-600 text-white border-amber-600 font-bold'
                                      : 'bg-white hover:bg-amber-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {selected ? '✓ ' : ''}
                                  {titleOpt}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <input
                          type="text"
                          value={quizTitle}
                          onChange={(e) => {
                            setQuizTitleMode('manual');
                            setQuizTitle(e.target.value);
                          }}
                          placeholder="Judul naskah kuis/evaluasi yang tampil di header A4..."
                          className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-800 focus:outline-hidden"
                        />
                      </div>

                      {/* Menu Gambar, Ikon Ilustrasi Dinamis & Kunci Jawaban */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="bg-purple-50/70 border border-purple-200 rounded-2xl p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-xs font-extrabold text-purple-950 flex items-center gap-1.5">
                              <ImageIcon className="w-4 h-4 text-purple-600" />
                              <span>Gambar &amp; Ikon Ilustrasi Dinamis</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setQuizShowIllustrations(!quizShowIllustrations)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                                quizShowIllustrations
                                  ? 'bg-purple-600 text-white'
                                  : 'bg-white text-slate-600 border border-slate-300'
                              }`}
                            >
                              {quizShowIllustrations ? '✓ Aktif' : 'Nonaktif'}
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-600 leading-snug">
                            Menampilkan stimulus gambar vektor sesuai topik ({dynamicIllustrationProfile.badgeText}) dan ikon dinamis di setiap kartu soal.
                          </p>
                          <select
                            value={illustrationStyle}
                            onChange={(e) => setIllustrationStyle(e.target.value)}
                            className="w-full bg-white border border-purple-200 rounded-xl px-3 py-1.5 text-xs font-bold text-purple-950 focus:outline-hidden"
                          >
                            {ILLUSTRATION_STYLES.map((style) => (
                              <option key={style.id} value={style.name}>
                                Gaya Ilustrasi: {style.name} ({style.badge})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
                              <KeyRound className="w-4 h-4 text-emerald-700" />
                              <span>Kunci Jawaban &amp; Ekspor PDF Siap Cetak</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const next = !quizIncludeAnswerKey;
                                setQuizIncludeAnswerKey(next);
                                setCustomAnswers((prev) => ({
                                  ...prev,
                                  includeAnswerKey: next
                                    ? 'Lengkap Kunci Jawaban + Pembahasan Langkah Demi Langkah'
                                    : 'Hanya Naskah Soal Siswa',
                                }));
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                                quizIncludeAnswerKey
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-white text-slate-600 border border-slate-300'
                              }`}
                            >
                              {quizIncludeAnswerKey ? '✓ Kunci Tersinkron' : 'Tanpa Kunci'}
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-600 leading-snug">
                            Menyertakan halaman terpisah berisi Kunci Jawaban, Pembahasan, Rubrik Skor &amp; KKTP serta menu Pratinjau Cetak sebelum dikirim ke printer.
                          </p>
                          <button
                            type="button"
                            onClick={() => setActiveTab('workbook')}
                            className="w-full py-1.5 px-3 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Buka Pratinjau Cetak &amp; PDF Workbook A4</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Banner & Quick AI Selector untuk Game Edukasi & Ice Breaking */}
                  {isGame && (
                    <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-3.5 space-y-2">
                      <div className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
                        <Gamepad2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          Prompt Game Edukasi &amp; Ice Breaking Siap Dimainkan + Perangkat Penilaian Guru
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Menghasilkan <strong>game edukasi interaktif yang langsung bisa dimainkan</strong>{' '}
                        (HTML5 / Canva Code) lengkap dengan <strong>Ice Breaking pembuka</strong>,
                        penyesuaian <strong>CP &amp; TP sesuai tingkat</strong>,{' '}
                        <strong>Layar Akhir Skor, Waktu Tempuh &amp; Tombol Screenshot / Unduh Rekap Hasil</strong>,
                        serta <strong>Perangkat Penilaian Guru</strong> (Rubrik Formatif &amp; Sumatif,
                        Observasi Karakter 8 Dimensi Lulusan, dan KKTP).
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[11px] font-bold text-emerald-900 mr-1">
                          AI Pembuat Game:
                        </span>
                        {(['dola', 'chatgpt', 'gemini', 'claude', 'canva', 'quizizz'] as TargetAI[]).map(
                          (aiId) => {
                            const model = AI_MODELS_LIST.find((m) => m.id === aiId);
                            if (!model) return null;
                            const active = targetAI === aiId;
                            return (
                              <button
                                key={aiId}
                                type="button"
                                onClick={() => handleSelectTargetAI(aiId)}
                                className={`text-xs px-2.5 py-1 rounded-xl border font-bold transition whitespace-nowrap ${
                                  active
                                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                                    : 'bg-white hover:bg-emerald-100 text-slate-700 border-emerald-200'
                                }`}
                              >
                                {active ? '✓ ' : ''}
                                {model.name}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  )}

                  {/* Banner & Quick AI Selector untuk Media Visual & Poster Jadi + Infografis Utuh */}
                  {isInfografis && (
                    <div className="bg-cyan-50/80 border border-cyan-200 rounded-2xl p-3.5 space-y-2">
                      <div className="text-xs font-extrabold text-cyan-950 flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-cyan-700 shrink-0" />
                        <span>
                          Prompt Buat Poster Jadi Sesuai Nama Media Visual + Infografis Tetap Utuh
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Prompt dirancang khusus agar AI langsung menghasilkan{' '}
                        <strong>poster jadi siap cetak/pakai</strong> mengikuti bentuk{' '}
                        <strong>Nama / Jenis Media Visual</strong> yang Anda pilih, tanpa
                        menghilangkan zona diagram, ikon, maupun alur infografis di dalam posternya.
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[11px] font-bold text-cyan-900 mr-1">
                          Pilih Cepat AI Pembuat Poster:
                        </span>
                        {(['canva', 'gemini', 'chatgpt', 'claude', 'dola'] as TargetAI[]).map(
                          (aiId) => {
                            const model = AI_MODELS_LIST.find((m) => m.id === aiId);
                            if (!model) return null;
                            const active = targetAI === aiId;
                            return (
                              <button
                                key={aiId}
                                type="button"
                                onClick={() => handleSelectTargetAI(aiId)}
                                className={`text-xs px-2.5 py-1 rounded-xl border font-bold transition whitespace-nowrap ${
                                  active
                                    ? 'bg-cyan-700 text-white border-cyan-700 shadow-2xs'
                                    : 'bg-white hover:bg-cyan-100 text-slate-700 border-cyan-200'
                                }`}
                              >
                                {active ? '✓ ' : ''}
                                {model.name}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  )}

                  {/* Banner & Quick AI Selector untuk Audio & Lagu Pembelajaran Siap Putar */}
                  {isAudio && (
                    <div className="bg-orange-50/80 border border-orange-200 rounded-2xl p-3.5 space-y-2">
                      <div className="text-xs font-extrabold text-orange-950 flex items-center gap-1.5">
                        <Music className="w-4 h-4 text-orange-600 shrink-0" />
                        <span>
                          Prompt Lagu Pembelajaran dalam Bentuk Audio yang Bisa Diputar &amp; Didengar
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Menghasilkan instruksi render <strong>audio lagu utuh siap putar</strong>{' '}
                        (vokal Bahasa Indonesia jernih + aransemen musik pengiring) lengkap dengan{' '}
                        <strong>Style of Music Tags</strong> untuk Suno AI / Udio / Gemini Audio.
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[11px] font-bold text-orange-900 mr-1">
                          AI Audio Sasaran:
                        </span>
                        {(['suno', 'gemini', 'chatgpt', 'canva', 'dola'] as TargetAI[]).map(
                          (aiId) => {
                            const model = AI_MODELS_LIST.find((m) => m.id === aiId);
                            if (!model) return null;
                            const active = targetAI === aiId;
                            return (
                              <button
                                key={aiId}
                                type="button"
                                onClick={() => handleSelectTargetAI(aiId)}
                                className={`text-xs px-2.5 py-1 rounded-xl border font-bold transition whitespace-nowrap ${
                                  active
                                    ? 'bg-orange-600 text-white border-orange-600 shadow-2xs'
                                    : 'bg-white hover:bg-orange-100 text-slate-700 border-orange-200'
                                }`}
                              >
                                {active ? '✓ ' : ''}
                                {model.name}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  )}

                  {/* Banner & Quick AI Selector untuk Video Pembelajaran Siap Putar 1–3 Menit */}
                  {isVideo && (
                    <div className="bg-teal-50/80 border border-teal-200 rounded-2xl p-3.5 space-y-2">
                      <div className="text-xs font-extrabold text-teal-950 flex items-center gap-1.5">
                        <Video className="w-4 h-4 text-teal-700 shrink-0" />
                        <span>
                          Prompt Video Pembelajaran Siap Putar &amp; Dilihat (Durasi 1–3 Menit)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Menghasilkan instruksi pembuatan <strong>video utuh berdurasi 1–3 menit</strong>{' '}
                        yang dapat langsung diputar &amp; ditonton siswa lengkap dengan animasi visual
                        bergerak, narasi suara (voiceover), subtitle teks layar, dan kuis penutup.
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[11px] font-bold text-teal-900 mr-1">
                          AI Video Sasaran:
                        </span>
                        {(['invideo', 'canva', 'gemini', 'chatgpt', 'dola'] as TargetAI[]).map(
                          (aiId) => {
                            const model = AI_MODELS_LIST.find((m) => m.id === aiId);
                            if (!model) return null;
                            const active = targetAI === aiId;
                            return (
                              <button
                                key={aiId}
                                type="button"
                                onClick={() => handleSelectTargetAI(aiId)}
                                className={`text-xs px-2.5 py-1 rounded-xl border font-bold transition whitespace-nowrap ${
                                  active
                                    ? 'bg-teal-700 text-white border-teal-700 shadow-2xs'
                                    : 'bg-white hover:bg-teal-100 text-slate-700 border-teal-200'
                                }`}
                              >
                                {active ? '✓ ' : ''}
                                {model.name}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  )}

                  {/* Banner & Quick AI Selector untuk Cetak & Alat Peraga Ukuran A4/A3 */}
                  {isCetak && (
                    <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-3.5 space-y-2">
                      <div className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
                        <Printer className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          Prompt Buat Langsung Desain Media Cetak &amp; Alat Peraga (Ukuran Kertas A4 / A3)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Menghasilkan desain lembar cetak visual siap print pada ukuran kertas{' '}
                        <strong>A4 / A3 (300 DPI)</strong> lengkap dengan ilustrasi penuh warna,
                        margin printer aman, serta garis potong (✂) &amp; lipat presisi.
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[11px] font-bold text-emerald-900 mr-1">
                          AI Desain Cetak:
                        </span>
                        {(['gemini', 'chatgpt', 'canva', 'claude', 'dola'] as TargetAI[]).map(
                          (aiId) => {
                            const model = AI_MODELS_LIST.find((m) => m.id === aiId);
                            if (!model) return null;
                            const active = targetAI === aiId;
                            return (
                              <button
                                key={aiId}
                                type="button"
                                onClick={() => handleSelectTargetAI(aiId)}
                                className={`text-xs px-2.5 py-1 rounded-xl border font-bold transition whitespace-nowrap ${
                                  active
                                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                                    : 'bg-white hover:bg-emerald-100 text-slate-700 border-emerald-200'
                                }`}
                              >
                                {active ? '✓ ' : ''}
                                {model.name}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  )}

                  {/* REQUIREMENT 3: Dedicated AI Sasaran Control inside PPT/Canva Menu */}
                  {isPresentasi && (
                    <div className="bg-sky-50/80 border border-sky-200 rounded-2xl p-3.5 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-sky-950 flex items-center gap-1.5">
                            {isCanvaLocked && targetAI === 'canva' ? (
                              <Lock className="w-3.5 h-3.5 text-sky-700" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5 text-slate-600" />
                            )}
                            <span>
                              AI Sasaran Presentasi:{' '}
                              <span className="text-sky-700">
                                {AI_MODELS_LIST.find((m) => m.id === targetAI)?.name}
                              </span>
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            Otomatis terkunci di <strong>Canva Magic &amp; Code</strong> saat
                            membuka menu PPT/Canva, namun Anda tetap bebas memilih AI lainnya di
                            bawah ini:
                          </p>
                        </div>

                        {targetAI !== 'canva' && (
                          <button
                            type="button"
                            onClick={() => {
                              setTargetAI('canva');
                              setIsCanvaLocked(true);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shrink-0 transition"
                          >
                            <Lock className="w-3 h-3" />
                            <span>Kunci Kembali ke Canva</span>
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {AI_MODELS_LIST.map((ai) => {
                          const active = targetAI === ai.id;
                          return (
                            <button
                              key={ai.id}
                              type="button"
                              onClick={() => handleSelectTargetAI(ai.id)}
                              className={`text-xs px-3 py-1.5 rounded-xl border font-bold transition flex items-center gap-1.5 ${
                                active
                                  ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                                  : 'bg-white hover:bg-sky-100/70 text-slate-700 border-slate-200'
                              }`}
                            >
                              {ai.id === 'canva' && <Lock className="w-3 h-3" />}
                              <span>{ai.name}</span>
                              {ai.id === 'canva' && (
                                <span
                                  className={`text-[10px] ${
                                    active ? 'text-sky-100' : 'text-sky-600'
                                  }`}
                                >
                                  (Utama)
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Dedicated Deep Learning Metadata, System Prompt Preset & Direct AI CTA for Modul Ajar */}
                  {isModul && (
                    <div className="bg-purple-50/80 border border-purple-200 rounded-2xl p-3.5 sm:p-4 space-y-3.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-purple-950 flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
                            <span>
                              Modul Ajar Pembelajaran Mendalam · Siap Salin MS Word &amp; PDF A4
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                            Format A4 Potret · Margin 2,5 / 2 / 3 / 2 cm · <strong>Times New Roman 12/14/16 pt</strong> · Spasi 1,15 · Rata kiri-kanan · <strong>Halaman Depan (Logo)</strong> + <strong>Bagian 1 Informasi Umum (a–k)</strong> + <strong>Bagian 2 Komponen Inti (a–e)</strong> + <strong>Bagian 3 Lampiran (a–d)</strong>.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('test');
                              if (!isTesting) {
                                runLiveTestWithGemini(selectedTestAI);
                              }
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-extrabold shadow-xs transition whitespace-nowrap"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>Buat Langsung dengan AI →</span>
                          </button>
                          {testResult && (
                            <>
                              <button
                                type="button"
                                onClick={handleCopyModulForWord}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold transition"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                <span>Salin ke MS Word</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleDownloadWordResult}
                                disabled={exportingType !== null}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold transition"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Word (.doc)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab('test');
                                  setTimeout(() => {
                                    handleDownloadPdfResult();
                                  }, 150);
                                }}
                                disabled={exportingType !== null}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold transition"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>PDF A4</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Nama Penyusun / Guru:
                          </label>
                          <input
                            type="text"
                            value={modulAuthorName}
                            onChange={(e) => setModulAuthorName(e.target.value)}
                            placeholder="Contoh: Muhammad Agus Wijaya, S.Pd."
                            className="w-full bg-white border border-purple-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-hidden"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Satuan Pendidikan / Sekolah:
                          </label>
                          <input
                            type="text"
                            value={modulSchoolName}
                            onChange={(e) => setModulSchoolName(e.target.value)}
                            placeholder="Contoh: SDN 1 Harapan Jaya"
                            className="w-full bg-white border border-purple-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-hidden"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Logo Sekolah (Halaman Depan):
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              ref={modulLogoInputRef}
                              type="file"
                              accept="image/*"
                              onChange={handleModulLogoUpload}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => modulLogoInputRef.current?.click()}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 bg-white hover:bg-purple-100/70 border border-purple-200 rounded-xl px-3 py-1.5 text-xs font-bold text-purple-900 transition"
                            >
                              <Upload className="w-3.5 h-3.5 text-purple-700" />
                              <span>{modulSchoolLogo ? 'Ganti Logo' : 'Unggah Logo'}</span>
                            </button>
                            {modulSchoolLogo && (
                              <>
                                <img
                                  src={modulSchoolLogo}
                                  alt="Logo Sekolah"
                                  className="w-7 h-7 rounded-lg object-contain border border-purple-200 bg-white p-0.5 shrink-0"
                                />
                                <button
                                  type="button"
                                  onClick={() => setModulSchoolLogo('')}
                                  className="px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold border border-rose-200"
                                >
                                  Hapus
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Semester:
                          </label>
                          <select
                            value={modulSemester}
                            onChange={(e) => setModulSemester(e.target.value)}
                            className="w-full bg-white border border-purple-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-hidden"
                          >
                            <option value="Ganjil">Semester 1 (Ganjil)</option>
                            <option value="Genap">Semester 2 (Genap)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Tahun Ajaran:
                          </label>
                          <input
                            type="text"
                            value={modulAcademicYear}
                            onChange={(e) => setModulAcademicYear(e.target.value)}
                            placeholder="2026/2027"
                            className="w-full bg-white border border-purple-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-hidden"
                          />
                        </div>
                      </div>

                      {/* Materi Modul Ajar: Otomatis dengan AI & Manual */}
                      <div className="bg-white rounded-xl border border-purple-200 p-3 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <label className="text-[11px] font-extrabold text-purple-950 flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                            <span>
                              Materi / Topik Modul Ajar ({modulMateriMode === 'auto' ? 'Otomatis dengan AI' : 'Input Manual'}):
                            </span>
                          </label>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={handleGenerateModulMateriWithAI}
                              disabled={isGeneratingModulMateri}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-[11px] font-bold shadow-2xs transition active:scale-95 disabled:opacity-50"
                            >
                              {isGeneratingModulMateri ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Wand2 className="w-3 h-3 text-amber-200" />
                              )}
                              <span>
                                {isGeneratingModulMateri
                                  ? 'Menyusun Materi...'
                                  : 'Susun Materi dengan AI'}
                              </span>
                            </button>

                            <div className="flex items-center gap-0.5 p-0.5 bg-purple-50 rounded-lg border border-purple-200 text-[11px] font-bold">
                              <button
                                type="button"
                                onClick={() => {
                                  setModulMateriMode('auto');
                                  if (aiModulMateriIdeas.length === 0) {
                                    handleGenerateModulMateriWithAI();
                                  } else if (!modulSubTopic.trim()) {
                                    setModulSubTopic(aiModulMateriIdeas[0]);
                                  }
                                }}
                                className={`px-2 py-0.5 rounded-md transition whitespace-nowrap ${
                                  modulMateriMode === 'auto'
                                    ? 'bg-purple-700 text-white shadow-2xs'
                                    : 'text-purple-800 hover:bg-purple-100'
                                }`}
                              >
                                Otomatis dengan AI
                              </button>
                              <button
                                type="button"
                                onClick={() => setModulMateriMode('manual')}
                                className={`px-2 py-0.5 rounded-md transition whitespace-nowrap ${
                                  modulMateriMode === 'manual'
                                    ? 'bg-purple-700 text-white shadow-2xs'
                                    : 'text-purple-800 hover:bg-purple-100'
                                }`}
                              >
                                Manual
                              </button>
                            </div>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={modulSubTopic}
                          onChange={(e) => {
                            setModulMateriMode('manual');
                            setModulSubTopic(e.target.value);
                          }}
                          placeholder={
                            modulMateriMode === 'auto'
                              ? `Otomatis mengikuti materi AI atau acuan (${effectiveDisplayTopic})...`
                              : 'Ketik materi / sub-topik modul ajar secara manual di sini...'
                          }
                          className="w-full bg-slate-50 border border-purple-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-hidden"
                        />

                        {modulMateriMode === 'auto' && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {(aiModulMateriIdeas.length > 0
                              ? aiModulMateriIdeas
                              : suggestedTopics.slice(0, 6)
                            ).map((item) => {
                              const picked = modulSubTopic === item;
                              return (
                                <button
                                  key={item}
                                  type="button"
                                  onClick={() => setModulSubTopic(item)}
                                  className={`text-[11px] px-2.5 py-1 rounded-lg border text-left transition ${
                                    picked
                                      ? 'bg-purple-700 text-white border-purple-700 font-bold shadow-2xs'
                                      : 'bg-purple-50/70 hover:bg-purple-100 text-purple-950 border-purple-200'
                                  }`}
                                >
                                  {picked ? '✓ ' : '+ '}
                                  {item}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Referensi Template / Konteks Khusus Sekolah (Opsional):
                        </label>
                        <input
                          type="text"
                          value={modulRefTemplate}
                          onChange={(e) => setModulRefTemplate(e.target.value)}
                          placeholder="Contoh: Integrasikan praktikum lingkungan sekitar sekolah, budaya lokal, atau format tabel RPP sekolah..."
                          className="w-full bg-white border border-purple-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-800 focus:outline-hidden"
                        />
                      </div>

                      {/* System Prompt Preset Selector & Editor */}
                      <div className="bg-white rounded-xl border border-purple-200 p-3 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                          <label className="text-[11px] font-extrabold text-purple-950 flex items-center gap-1.5">
                            <Cpu className="w-3.5 h-3.5 text-purple-600" />
                            <span>Preset Prompt Sistem (System Prompt Deep Learning — Dapat Diedit):</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const found =
                                MODUL_SYSTEM_PROMPT_PRESETS.find(
                                  (p) => p.id === modulSystemPresetId
                                ) || MODUL_SYSTEM_PROMPT_PRESETS[0];
                              setModulSystemPrompt(found.prompt);
                              showNotice('Prompt Sistem dikembalikan ke preset standar kurikulum.');
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 hover:underline self-start sm:self-auto"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Reset Preset</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {MODUL_SYSTEM_PROMPT_PRESETS.map((preset) => {
                            const active = modulSystemPresetId === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => {
                                  setModulSystemPresetId(preset.id);
                                  setModulSystemPrompt(preset.prompt);
                                }}
                                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition text-left ${
                                  active
                                    ? 'bg-purple-700 text-white border-purple-700 shadow-2xs'
                                    : 'bg-purple-50/60 hover:bg-purple-100 text-purple-950 border-purple-200'
                                }`}
                              >
                                {active ? '✓ ' : ''}
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>

                        <textarea
                          rows={3}
                          value={modulSystemPrompt}
                          onChange={(e) => setModulSystemPrompt(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-[11px] font-mono text-slate-800 leading-relaxed focus:outline-hidden"
                        />
                      </div>
                    </div>
                  )}

                  {/* Dynamic Category Questions */}
                  <div className="space-y-4">
                    {category.quickQuestions.map((q) => {
                      // For Kuis, quizType is already rendered via the rich 18-item Visual Database Selector above
                      if (isKuis && q.field === 'quizType') {
                        return null;
                      }

                      // REQUIREMENT 5C: Special Level & Phase-aware Alokasi Waktu for Modul Ajar
                      if (isModul && q.field === 'meetingCount' && activeTimeAllocConfig) {
                        const selectedAlloc =
                          customAnswers.meetingCount || activeTimeAllocConfig.defaultAllocation;
                        return (
                          <div
                            key={q.field}
                            className="bg-purple-50/60 rounded-2xl p-3.5 border border-purple-200 space-y-2.5"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                              <label className="text-xs font-extrabold text-purple-950 flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-purple-700" />
                                <span>
                                  Alokasi Waktu Sesuai Jenjang &amp; Fase ({gradeClass}):
                                </span>
                              </label>
                              <span className="text-[11px] font-bold text-purple-700">
                                {activeTimeAllocConfig.jpLabel}
                              </span>
                            </div>

                            <select
                              value={selectedAlloc}
                              onChange={(e) => {
                                setCustomAnswers({
                                  ...customAnswers,
                                  meetingCount: e.target.value,
                                });
                                setCustomTimeAllocation('');
                              }}
                              className="w-full bg-white border border-purple-300 rounded-xl px-3.5 py-2 text-sm font-bold text-slate-800 focus:outline-hidden"
                            >
                              {activeTimeAllocConfig.options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>

                            {/* Quick Chips for Phase Time Allocations */}
                            <div className="flex flex-wrap gap-1.5">
                              {activeTimeAllocConfig.options.map((opt) => {
                                const isChosen =
                                  !customTimeAllocation.trim() && selectedAlloc === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => {
                                      setCustomAnswers({
                                        ...customAnswers,
                                        meetingCount: opt,
                                      });
                                      setCustomTimeAllocation('');
                                    }}
                                    className={`text-xs px-2.5 py-1 rounded-lg border transition text-left ${
                                      isChosen
                                        ? 'bg-purple-600 text-white font-bold border-purple-600'
                                        : 'bg-white hover:bg-purple-100 text-slate-700 border-purple-200'
                                    }`}
                                  >
                                    {isChosen ? '✓ ' : ''}
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Optional Custom JP Input */}
                            <div className="pt-1">
                              <input
                                type="text"
                                value={customTimeAllocation}
                                onChange={(e) => setCustomTimeAllocation(e.target.value)}
                                placeholder={`Atau ketik alokasi waktu khusus (contoh: 2 Pertemuan @ 3 JP x ${activeTimeAllocConfig.minutesPerJp} Menit)...`}
                                className="w-full bg-white border border-purple-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-hidden"
                              />
                            </div>
                          </div>
                        );
                      }

                      const optionsList = q.options || [];
                      const isLargeSelect = q.type === 'select' && optionsList.length >= 12;
                      const searchVal = (fieldSearchMap[q.field] || '').toLowerCase();
                      const filteredOpts = searchVal
                        ? optionsList.filter((o) => o.toLowerCase().includes(searchVal))
                        : optionsList;

                      return (
                        <div key={q.field} className="space-y-2">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <label className="block text-xs font-bold text-slate-700">
                              {q.label}:
                            </label>

                            {isLargeSelect && (
                              <div className="relative w-full sm:w-64">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                  type="text"
                                  value={fieldSearchMap[q.field] || ''}
                                  onChange={(e) =>
                                    setFieldSearchMap({
                                      ...fieldSearchMap,
                                      [q.field]: e.target.value,
                                    })
                                  }
                                  placeholder={`Cari dari ${optionsList.length} pilihan...`}
                                  className="w-full pl-8 pr-3 py-1 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden"
                                />
                              </div>
                            )}
                          </div>

                          {q.type === 'select' && q.options && (
                            <>
                              <select
                                value={customAnswers[q.field] || q.defaultValue || ''}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setCustomAnswers({
                                    ...customAnswers,
                                    [q.field]: nextVal,
                                  });
                                  if (isKuis && q.field === 'questionCount') {
                                    const parsed = parseInt(nextVal, 10);
                                    if (!Number.isNaN(parsed) && parsed > 0) {
                                      setLkpdQuestionCount(parsed);
                                    }
                                  }
                                }}
                                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-800 focus:outline-hidden"
                              >
                                {q.options.map((opt, idx) => (
                                  <option key={opt} value={opt}>
                                    {idx + 1}. {opt}
                                  </option>
                                ))}
                              </select>

                              {/* Interactive Quick Grid for Rich Option Lists (30+ Presentation Styles, 26 Teaching Models, 30 Genres, Infografis, Cetak) */}
                              {isLargeSelect && (
                                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
                                  {filteredOpts.map((opt) => {
                                    const active =
                                      (customAnswers[q.field] || q.defaultValue) === opt;
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        onClick={() =>
                                          setCustomAnswers({
                                            ...customAnswers,
                                            [q.field]: opt,
                                          })
                                        }
                                        className={`text-xs px-2.5 py-1 rounded-lg border text-left transition ${
                                          active
                                            ? 'text-white font-bold shadow-2xs'
                                            : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                                        }`}
                                        style={
                                          active
                                            ? {
                                                backgroundColor: theme.primaryHex,
                                                borderColor: theme.primaryHex,
                                              }
                                            : undefined
                                        }
                                      >
                                        {active ? '✓ ' : ''}
                                        {opt}
                                      </button>
                                    );
                                  })}
                                  {filteredOpts.length === 0 && (
                                    <span className="text-xs text-slate-400 px-2 py-1">
                                      Tidak ada pilihan yang cocok dengan pencarian.
                                    </span>
                                  )}
                                </div>
                              )}

                              {/* Input Kustom Nama / Jenis Media Visual & Poster agar bisa membuat poster spesifik sesuai keinginan */}
                              {isInfografis && q.field === 'visualType' && (
                                <div className="pt-1.5 space-y-1">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-bold text-slate-600">
                                      Atau ketik bebas Nama / Jenis Media Visual &amp; Poster yang Anda inginkan:
                                    </span>
                                    {customVisualTypeName.trim() && (
                                      <button
                                        type="button"
                                        onClick={() => setCustomVisualTypeName('')}
                                        className="text-rose-600 font-bold hover:underline whitespace-nowrap"
                                      >
                                        Gunakan Pilihan Daftar
                                      </button>
                                    )}
                                  </div>
                                  <input
                                    type="text"
                                    value={customVisualTypeName}
                                    onChange={(e) => setCustomVisualTypeName(e.target.value)}
                                    placeholder="Contoh: Poster Infografis Menu Makanan Sehat / Poster Jadwal Piket & Kebersihan / Poster Lomba Sains..."
                                    className="w-full bg-cyan-50/40 border border-cyan-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-800 focus:outline-hidden"
                                  />
                                </div>
                              )}
                            </>
                          )}

                          {q.type === 'pills' && q.options && (
                            <div className="flex flex-wrap gap-1.5">
                              {q.options.map((opt) => {
                                const isSelected = customAnswers[q.field] === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() =>
                                      setCustomAnswers({ ...customAnswers, [q.field]: opt })
                                    }
                                    className={`text-xs px-3 py-1.5 rounded-xl border transition ${
                                      isSelected
                                        ? 'text-white font-bold shadow-xs'
                                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                                    }`}
                                    style={
                                      isSelected
                                        ? {
                                            backgroundColor: theme.primaryHex,
                                            borderColor: theme.primaryHex,
                                          }
                                        : undefined
                                    }
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {q.type === 'multi-pills' && q.options && (
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-[11px] text-slate-500">
                                <span>Klik untuk memilih satu atau beberapa fitur sekaligus:</span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCustomAnswers({
                                        ...customAnswers,
                                        [q.field]: q.options!.join(' • '),
                                      })
                                    }
                                    className="font-bold hover:underline"
                                    style={{ color: theme.primaryHex }}
                                  >
                                    Pilih Semua ({q.options.length})
                                  </button>
                                  <span>·</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCustomAnswers({
                                        ...customAnswers,
                                        [q.field]: q.defaultValue || q.options![0],
                                      })
                                    }
                                    className="text-slate-500 hover:text-slate-800 font-semibold"
                                  >
                                    Reset
                                  </button>
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {q.options.map((opt) => {
                                  const activeItems = (
                                    customAnswers[q.field] ||
                                    q.defaultValue ||
                                    ''
                                  )
                                    .split(' • ')
                                    .map((s) => s.trim());
                                  const isSelected = activeItems.includes(opt);
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() =>
                                        toggleMultiPillAnswer(q.field, opt, q.defaultValue)
                                      }
                                      className={`text-xs px-3 py-1.5 rounded-xl border transition text-left ${
                                        isSelected
                                          ? 'text-white font-bold shadow-xs'
                                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                                      }`}
                                      style={
                                        isSelected
                                          ? {
                                              backgroundColor: theme.primaryHex,
                                              borderColor: theme.primaryHex,
                                            }
                                          : undefined
                                      }
                                    >
                                      {isSelected ? '✓ ' : '+ '}
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* REQUIREMENT 5B: Detailed Modul Ajar Components Checklist */}
                  {isModul && (
                    <div className="pt-3 border-t border-slate-200 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                          <CheckSquare className="w-4 h-4 text-purple-600" />
                          <span>
                            Rincian Komponen Modul Ajar yang Dihasilkan (
                            {selectedModulComponents.length} dari{' '}
                            {MODUL_DETAILED_COMPONENTS.length} Komponen):
                          </span>
                        </label>

                        <div className="flex items-center gap-2 text-xs font-bold">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedModulComponents([...MODUL_DETAILED_COMPONENTS])
                            }
                            className="text-purple-700 hover:underline"
                          >
                            Pilih Semua Lengkap ({MODUL_DETAILED_COMPONENTS.length})
                          </button>
                          <span className="text-slate-300">·</span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedModulComponents([
                                MODUL_DETAILED_COMPONENTS[0],
                                MODUL_DETAILED_COMPONENTS[7],
                                MODUL_DETAILED_COMPONENTS[11],
                                MODUL_DETAILED_COMPONENTS[14],
                                MODUL_DETAILED_COMPONENTS[15],
                              ])
                            }
                            className="text-slate-600 hover:text-slate-900"
                          >
                            Mode Inti Ringkas (5)
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
                        {MODUL_DETAILED_COMPONENTS.map((comp) => {
                          const checked = selectedModulComponents.includes(comp);
                          return (
                            <button
                              key={comp}
                              type="button"
                              onClick={() => toggleModulComponent(comp)}
                              className={`p-2 rounded-lg border text-left text-xs transition flex items-start gap-2 ${
                                checked
                                  ? 'bg-purple-50 border-purple-300 text-purple-950 font-bold'
                                  : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-600'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center text-[10px] shrink-0 mt-0.5 ${
                                  checked
                                    ? 'bg-purple-600 text-white'
                                    : 'border border-slate-300 bg-white'
                                }`}
                              >
                                {checked ? '✓' : ''}
                              </span>
                              <span className="leading-snug">{comp}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Card 3: Profil Pelajar Pancasila & Pembelajaran Berdiferensiasi (atau Catatan Desain untuk Poster Umum) */}
              {isInfografis && visualScope === 'umum' ? (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    <span>3. Catatan Tambahan Desain Poster (Opsional)</span>
                  </div>
                  <textarea
                    rows={2}
                    value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    placeholder="Contoh: Gunakan warna dominan biru-emas, sediakan ruang kosong di pojok kanan bawah untuk logo & QR Code..."
                    className="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs focus:outline-hidden"
                  />
                </div>
              ) : (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                      <Sparkles className="w-4 h-4 text-purple-600" />
                      <span>3. Profil Pelajar Pancasila &amp; Pembelajaran Berdiferensiasi</span>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <label className="block text-xs font-bold text-slate-700">
                        {isModul
                          ? `Pilih Dimensi Profil Lulusan (Maks. 3 Pilihan — Terpilih ${Math.min(pancasilaDimensions.length, 3)}/3):`
                          : 'Pilih Dimensi Profil Pelajar Pancasila:'}
                      </label>
                      {isModul && (
                        <span className="text-[10.5px] font-bold text-purple-700">
                          8 Dimensi Lulusan
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(isModul ? DEEP_LEARNING_8_DIMENSIONS : PANCASILA_DIMENSIONS).map((dim) => {
                        const active = pancasilaDimensions.includes(dim);
                        return (
                          <button
                            key={dim}
                            type="button"
                            onClick={() => togglePancasila(dim)}
                            className={`text-xs px-2.5 py-1.5 rounded-lg border transition ${
                              active
                                ? 'bg-purple-100 text-purple-900 border-purple-300 font-bold'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {active ? '✓ ' : '+ '}
                            {dim}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-800">
                        Aktifkan Pendekatan Pembelajaran Berdiferensiasi
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Menyesuaikan materi untuk 3 kelompok kesiapan belajar (bimbingan, reguler,
                        pengayaan).
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={differentiation}
                      onChange={(e) => setDifferentiation(e.target.checked)}
                      className="w-5 h-5 rounded-md text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                  </div>

                  <div className="pt-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Catatan Tambahan Guru (Opsional):
                    </label>
                    <textarea
                      rows={2}
                      value={additionalNotes}
                      onChange={(e) => setAdditionalNotes(e.target.value)}
                      placeholder="Contoh: Gunakan contoh dari kehidupan sehari-hari siswa, tambahkan kunci jawaban..."
                      className="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs focus:outline-hidden"
                    />
                  </div>
                </div>
              )}

              {/* Prominent Direct AI Generation Banner at Bottom of Modul Ajar Form */}
              {isModul && (
                <div className="bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 rounded-2xl p-4 sm:p-5 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-sm font-black flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                      <span>Lihat Hasil Modul Ajar Pembelajaran Mendalam Sekarang</span>
                    </div>
                    <p className="text-xs text-purple-100 leading-relaxed">
                      Langsung susun dokumen lengkap (Halaman Depan + Bagian 1, 2, 3) dengan AI berformat A4 Times New Roman siap salin ke MS Word, unduh .doc, atau PDF.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('test');
                      if (!isTesting) {
                        runLiveTestWithGemini(selectedTestAI);
                      }
                    }}
                    disabled={isTesting}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm shadow-sm transition active:scale-95 shrink-0 disabled:opacity-60"
                  >
                    {isTesting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Menyusun Modul...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-4 h-4" />
                        <span>Buat Langsung dengan AI</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PROMPT PREVIEW */}
          {activeTab === 'preview' && (
            <div className="space-y-4 print:hidden modul-print-hide">
              <div className="flex items-center justify-between bg-slate-100 border border-slate-200 rounded-2xl p-3 text-xs text-slate-800">
                <div className="flex items-center gap-2">
                  <Sparkles
                    className="w-4 h-4 text-emerald-600 shrink-0"
                    style={{ color: theme.primaryHex }}
                  />
                  <span>
                    Prompt tersusun otomatis untuk model{' '}
                    <strong>{targetAI.toUpperCase()}</strong> dengan sasaran{' '}
                    <strong>
                      {isInfografis && visualScope === 'umum'
                        ? generalPosterAudience
                        : gradeClass}
                    </strong>
                    .
                  </span>
                </div>
                <button
                  onClick={() => setActiveTab('form')}
                  className="shrink-0 hover:underline font-bold ml-2 whitespace-nowrap"
                  style={{ color: theme.primaryHex }}
                >
                  Ubah Parameter &gt;
                </button>
              </div>

              {hasDirectOutputPrompt && (
                <div className="bg-emerald-50/90 border border-emerald-200 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
                    <span>
                      {isLkpd &&
                        `Prompt Desainer LKPD A4 (${lkpdPageCount} Halaman · ${lkpdQuestionCount} Soal · ${illustrationStyle})`}
                      {isKuis &&
                        `Prompt Kuis & Evaluasi Database (${activeQuizTypeName.split('(')[0].trim()} · ${lkpdQuestionCount} Soal · Kunci & Workbook A4)`}
                      {isGame &&
                        `Prompt Game Edukasi Siap Dimainkan + Perangkat Guru (${
                          customAnswers.duration || '10-15 Menit'
                        })`}
                      {isInfografis &&
                        `Prompt Buat Poster Jadi + Infografis Utuh (${
                          visualScope === 'umum' ? 'Mode Poster Umum' : 'Mode Pembelajaran'
                        })`}
                      {isAudio &&
                        `Prompt Lagu Pembelajaran Audio Siap Putar & Didengar (${
                          customAnswers.audioDuration || '2–3 Menit'
                        })`}
                      {isVideo &&
                        `Prompt Video Pembelajaran Siap Putar & Dilihat (${
                          customAnswers.videoDuration || '1–3 Menit'
                        })`}
                      {isCetak &&
                        `Prompt Buat Langsung Media Cetak & Alat Peraga (${
                          customAnswers.paperSize || 'Ukuran Kertas A4 / A3'
                        })`}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 p-1 bg-white rounded-xl border border-emerald-200 text-xs font-bold self-start sm:self-auto shadow-2xs flex-wrap">
                    <button
                      type="button"
                      onClick={() => setPromptVariantMode('filled')}
                      className={`px-3 py-1 rounded-lg transition flex items-center gap-1.5 whitespace-nowrap ${
                        promptVariantMode === 'filled'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>
                        {isGame
                          ? 'Game Interaktif Siap Main (HTML5 / Canva)'
                          : isInfografis
                          ? 'Poster Jadi + Infografis'
                          : isAudio
                          ? 'Audio Lagu Siap Putar'
                          : isVideo
                          ? 'Video 1–3 Menit Siap Putar'
                          : isCetak
                          ? 'Desain Cetak A4/A3'
                          : isKuis
                          ? 'Prompt Kuis Tersinkron (Siap Pakai)'
                          : 'Versi Terisi (Siap Pakai)'}
                      </span>
                    </button>

                    {(isInfografis || isGame) && (
                      <button
                        type="button"
                        onClick={() => setPromptVariantMode('blueprint')}
                        className={`px-3 py-1 rounded-lg transition flex items-center gap-1.5 whitespace-nowrap ${
                          promptVariantMode === 'blueprint'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Layers className="w-3 h-3" />
                        <span>
                          {isGame
                            ? 'Skenario Game Kelas Offline'
                            : 'Konsep Teks & Canva'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setPromptVariantMode('raw')}
                      className={`px-3 py-1 rounded-lg transition flex items-center gap-1.5 whitespace-nowrap ${
                        promptVariantMode === 'raw'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <FileText className="w-3 h-3" />
                      <span>Template Mentah</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="relative bg-slate-900 text-slate-100 rounded-2xl p-4 sm:p-5 font-mono text-xs sm:text-[13px] leading-relaxed shadow-inner overflow-x-auto border border-slate-800">
                <pre className="whitespace-pre-wrap font-sans">{generatedPrompt}</pre>
              </div>
            </div>
          )}

          {/* TAB 3: DEDICATED WORKBOOK A4 VIEW */}
          {activeTab === 'workbook' && (
            <div className="space-y-4">
              <LkpdWorkbookView
                mode={isKuis ? 'kuis' : 'lkpd'}
                topic={effectiveDisplayTopic}
                subject={subject}
                educationLevel={educationLevel}
                gradeClass={gradeClass}
                learningObjectives={learningObjectives}
                lkpdType={lkpdType}
                lkpdPageCount={lkpdPageCount}
                lkpdQuestionCount={lkpdQuestionCount}
                pictureActivities={selectedPictureActivities}
                includeExercises={selectedExercises}
                illustrationStyle={illustrationStyle}
                quizTypeName={isKuis ? activeQuizTypeName : undefined}
                quizTitle={isKuis ? quizTitle || autoQuizTitlePresets[0] : undefined}
                showDynamicIllustrations={isKuis ? quizShowIllustrations : true}
                includeAnswerKey={isKuis ? quizIncludeAnswerKey : false}
                onPageCountChange={setLkpdPageCount}
                onQuestionCountChange={(count) => {
                  setLkpdQuestionCount(count);
                  if (isKuis) {
                    const qDef = category.quickQuestions.find((q) => q.field === 'questionCount');
                    const matchedOpt = qDef?.options?.find((o) => parseInt(o, 10) === count);
                    setCustomAnswers((prev) => ({
                      ...prev,
                      questionCount: matchedOpt || `${count} Soal`,
                    }));
                  }
                }}
                onStyleChange={setIllustrationStyle}
                onTypeChange={setLkpdType}
                onQuizTypeChange={(qt) => {
                  setCustomAnswers((prev) => ({ ...prev, quizType: qt }));
                }}
                onQuizTitleChange={(title) => {
                  setQuizTitleMode('manual');
                  setQuizTitle(title);
                }}
                onShowIllustrationsChange={setQuizShowIllustrations}
                onIncludeAnswerKeyChange={setQuizIncludeAnswerKey}
              />
            </div>
          )}

          {/* TAB 4: LIVE TEST WITH DYNAMIC AI MODEL SELECTION */}
          {activeTab === 'test' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3 print:hidden modul-print-hide">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <Cpu className="w-4 h-4 text-purple-600" />
                      <span>Pilih AI Penguji Hasil Prompt:</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Pilih model AI di bawah untuk mengeksekusi prompt dan melihat hasil nyata
                      media ajarnya.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={selectedTestAI}
                      onChange={(e) => {
                        const newAi = e.target.value as TargetAI;
                        setSelectedTestAI(newAi);
                        runLiveTestWithGemini(newAi);
                      }}
                      className="bg-purple-50 text-purple-900 border border-purple-200 rounded-xl px-3 py-1.5 text-xs font-extrabold focus:outline-hidden focus:ring-2 focus:ring-purple-400 shadow-2xs"
                    >
                      <option value="gemini">Google Gemini 3.8 Flash</option>
                      <option value="canva">Canva Magic &amp; Code</option>
                      <option value="dola">Dola AI (dola.com)</option>
                      <option value="chatgpt">ChatGPT (GPT-4o)</option>
                      <option value="claude">Claude (Claude 3.7)</option>
                      <option value="suno">Suno AI Music (Lagu Siap Putar)</option>
                      <option value="invideo">InVideo / Video AI (Video 1–3 Menit)</option>
                      <option value="deepseek">DeepSeek AI</option>
                      <option value="quizizz">Quizizz AI</option>
                      <option value="copilot">Microsoft Copilot</option>
                      <option value="perplexity">Perplexity AI</option>
                      <option value="gamma">Gamma App</option>
                    </select>

                    <button
                      onClick={() => runLiveTestWithGemini(selectedTestAI)}
                      disabled={isTesting}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold disabled:opacity-50 text-xs shadow-xs transition active:scale-95 whitespace-nowrap"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
                      <span>{isTesting ? 'Menyusun...' : 'Uji Sekarang'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
                  {[
                    {
                      id: 'gemini',
                      label: 'Google Gemini',
                      color: 'bg-blue-50 text-blue-800 border-blue-200',
                    },
                    {
                      id: 'canva',
                      label: 'Canva Code',
                      color: 'bg-sky-50 text-sky-800 border-sky-200',
                    },
                    {
                      id: 'suno',
                      label: 'Suno AI Lagu',
                      color: 'bg-orange-50 text-orange-800 border-orange-200',
                    },
                    {
                      id: 'invideo',
                      label: 'InVideo 1–3 Menit',
                      color: 'bg-teal-50 text-teal-800 border-teal-200',
                    },
                    {
                      id: 'dola',
                      label: 'Dola AI (dola.com)',
                      color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                    },
                    {
                      id: 'chatgpt',
                      label: 'ChatGPT-4o',
                      color: 'bg-teal-50 text-teal-800 border-teal-200',
                    },
                    {
                      id: 'claude',
                      label: 'Claude 3.7',
                      color: 'bg-amber-50 text-amber-800 border-amber-200',
                    },
                    {
                      id: 'deepseek',
                      label: 'DeepSeek AI',
                      color: 'bg-indigo-50 text-indigo-800 border-indigo-200',
                    },
                    {
                      id: 'gamma',
                      label: 'Gamma Slide',
                      color: 'bg-violet-50 text-violet-800 border-violet-200',
                    },
                  ].map((m) => {
                    const isSelected = selectedTestAI === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          const next = m.id as TargetAI;
                          setSelectedTestAI(next);
                          runLiveTestWithGemini(next);
                        }}
                        className={`text-[11px] px-2.5 py-1 rounded-lg border font-bold transition flex items-center gap-1 ${
                          isSelected
                            ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                            : `${m.color} hover:bg-white`
                        }`}
                      >
                        {isSelected ? '✓ ' : ''}
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {isTesting && !testResult && (
                <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center flex flex-col items-center justify-center space-y-3 print:hidden modul-print-hide">
                  <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
                  <p className="text-sm font-bold text-slate-800">
                    Menyusun Media Ajar dengan AI ({selectedTestAI.toUpperCase()})...
                  </p>
                  <p className="text-xs text-slate-500">
                    Menganalisis materi &ldquo;{effectiveDisplayTopic}&rdquo; untuk {gradeClass}.
                  </p>
                </div>
              )}

              {isTesting && testResult && (
                <div className="bg-purple-50 border border-purple-200 rounded-xl px-4 py-2 flex items-center gap-2 text-xs font-bold text-purple-900 print:hidden modul-print-hide">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600 shrink-0" />
                  <span>
                    AI sedang menyusun &amp; melengkapi hasil secara langsung ({testResult.length} karakter)...
                  </span>
                </div>
              )}

              {testResult && (
                <div className="space-y-3">
                  <div className="bg-white rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2.5 print:hidden modul-print-hide">
                    <div className="flex items-center gap-2 text-xs font-bold text-purple-800">
                      <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                      <span>Hasil Uji Model: {selectedTestAI.toUpperCase()}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-500 tabular-nums">
                        {testResult.length} Karakter
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {extractedGameHtml && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setGameViewMode(gameViewMode === 'play' ? 'code' : 'play')
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold transition active:scale-95 ${
                              gameViewMode === 'play'
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                            }`}
                          >
                            {gameViewMode === 'play' ? (
                              <>
                                <Code2 className="w-3.5 h-3.5" />
                                <span>Lihat Kode &amp; Dokumen</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5" />
                                <span>Mainkan Game Langsung</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={handleDownloadHtmlGame}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold transition active:scale-95 shadow-xs"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Unduh Game (.html)</span>
                          </button>
                        </>
                      )}

                      {isModul && (
                        <>
                          <button
                            type="button"
                            onClick={handleCopyModulForWord}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition active:scale-95 shadow-xs"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Salin Rapi ke MS Word</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              printModulAjarDocumentOnly(() => {
                                showNotice('Cetak langsung diblokir browser. Gunakan Unduh PDF A4 atau Word (.doc).');
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition active:scale-95"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Cetak</span>
                          </button>
                        </>
                      )}

                      <button
                        onClick={handleDownloadWordResult}
                        disabled={exportingType !== null}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-bold transition active:scale-95 disabled:opacity-50"
                      >
                        {exportingType === 'word' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                        ) : (
                          <FileText className="w-3.5 h-3.5 text-blue-600" />
                        )}
                        <span>Unduh Word (.doc)</span>
                      </button>

                      <button
                        onClick={handleDownloadImageResult}
                        disabled={exportingType !== null}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 text-xs font-bold transition active:scale-95 disabled:opacity-50"
                      >
                        {exportingType === 'image' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" />
                        ) : (
                          <ImageIcon className="w-3.5 h-3.5 text-purple-600" />
                        )}
                        <span>Unduh Foto (PNG)</span>
                      </button>

                      <button
                        onClick={handleDownloadPdfResult}
                        disabled={exportingType !== null}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-bold transition active:scale-95 disabled:opacity-50"
                      >
                        {exportingType === 'pdf' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
                        ) : (
                          <Download className="w-3.5 h-3.5 text-rose-600" />
                        )}
                        <span>Unduh PDF</span>
                      </button>

                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(testResult);
                          showNotice('Hasil pengujian disalin ke clipboard.');
                        }}
                        className="text-xs text-slate-700 hover:text-slate-900 font-bold flex items-center gap-1 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl transition"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Salin Teks</span>
                      </button>

                      <button
                        onClick={() => handleOpenExternalAI(selectedTestAI)}
                        className="text-xs text-purple-700 hover:text-purple-900 font-bold flex items-center gap-1 bg-purple-50 hover:bg-purple-100 px-3 py-1.5 rounded-xl transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Buka di {selectedTestAI.toUpperCase()}</span>
                      </button>
                    </div>
                  </div>

                  {extractedGameHtml && gameViewMode === 'play' && (
                    <div className="bg-white rounded-2xl border-2 border-emerald-300 shadow-sm overflow-hidden">
                      <div className="bg-emerald-700 text-white px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-bold">
                        <div className="flex items-center gap-2">
                          <Gamepad2 className="w-4 h-4 text-emerald-200" />
                          <span>Game Edukasi Interaktif Siap Dimainkan</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsGameExpanded(!isGameExpanded)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-[11px] font-bold transition"
                        >
                          {isGameExpanded ? (
                            <>
                              <Minimize2 className="w-3.5 h-3.5" />
                              <span>Kecilkan Layar</span>
                            </>
                          ) : (
                            <>
                              <Maximize2 className="w-3.5 h-3.5" />
                              <span>Perbesar Layar</span>
                            </>
                          )}
                        </button>
                      </div>
                      <iframe
                        title="Preview Game Edukasi Interaktif"
                        srcDoc={extractedGameHtml}
                        sandbox="allow-scripts allow-downloads"
                        className={`w-full bg-white transition-all ${
                          isGameExpanded ? 'h-[760px]' : 'h-[540px]'
                        }`}
                      />
                    </div>
                  )}

                  {(!extractedGameHtml || gameViewMode === 'code') && (
                    <div
                      ref={aiResultRef}
                      id="ai-test-result-container"
                      className={`bg-white rounded-2xl border border-slate-300 shadow-sm text-black print:border-0 print:shadow-none print:rounded-none print:p-0 ${
                        isModul
                          ? 'a4-print-page p-6 sm:px-[30mm] sm:pt-[25mm] sm:pb-[20mm] space-y-4 leading-[1.15] text-[12pt]'
                          : 'p-6 sm:p-8 space-y-4 text-slate-800 leading-[1.15] text-sm'
                      }`}
                      style={
                        isModul
                          ? { fontFamily: "'Times New Roman', Times, Georgia, serif" }
                          : undefined
                      }
                    >
                      {isModul ? (
                        /* HALAMAN DEPAN MODUL AJAR PEMBELAJARAN MENDALAM */
                        <div className="text-center border-b-2 border-dashed border-slate-300 pb-8 mb-6 space-y-5 a4-print-break">
                          <div className="flex justify-center">
                            {modulSchoolLogo ? (
                              <img
                                src={modulSchoolLogo}
                                alt="Logo Sekolah"
                                className="w-20 h-20 object-contain"
                              />
                            ) : (
                              <div className="w-20 h-20 rounded-full border-2 border-slate-500 flex items-center justify-center text-[10pt] font-bold text-slate-600 uppercase leading-tight px-2">
                                Logo Sekolah
                              </div>
                            )}
                          </div>
                          <div>
                            <h1 className="text-[16pt] font-bold uppercase tracking-wide text-black">
                              MODUL AJAR PEMBELAJARAN MENDALAM
                            </h1>
                            <p className="text-[11.5pt] italic text-slate-700 mt-1">
                              Berlandaskan Capaian Pembelajaran Keputusan Kepala BSKAP No. 046 Tahun 2025
                            </p>
                          </div>

                          <div className="border border-slate-600 bg-slate-50/70 p-4 max-w-xl mx-auto text-left space-y-2.5">
                            <div className="text-[14pt] font-bold text-center uppercase text-black border-b border-slate-300 pb-2">
                              {modulExportMeta.topic}
                            </div>
                            <table className="w-full text-[12pt] border-collapse">
                              <tbody>
                                <tr>
                                  <td className="py-1 font-bold w-36 align-top">Mata Pelajaran</td>
                                  <td className="py-1">: {modulExportMeta.subject}</td>
                                </tr>
                                <tr>
                                  <td className="py-1 font-bold align-top">Jenjang / Kelas</td>
                                  <td className="py-1">: {modulExportMeta.gradeClass}</td>
                                </tr>
                                <tr>
                                  <td className="py-1 font-bold align-top">Fase</td>
                                  <td className="py-1">: {modulExportMeta.phaseLabel}</td>
                                </tr>
                                <tr>
                                  <td className="py-1 font-bold align-top">Semester</td>
                                  <td className="py-1">: {modulExportMeta.semester}</td>
                                </tr>
                              </tbody>
                            </table>
                          </div>

                          <div className="pt-6 text-[12pt] space-y-1 text-black">
                            <div>
                              <strong>Penyusun:</strong> {modulExportMeta.authorName}
                            </div>
                            <div className="text-[14pt] font-bold uppercase pt-1">
                              {modulExportMeta.schoolName}
                            </div>
                            <div className="font-bold">
                              Tahun Ajaran {modulExportMeta.academicYear}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="border-b-2 border-emerald-600 pb-3">
                          <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-700 mb-1">
                            <span>Lembar Media Ajar · Kurikulum Merdeka</span>
                            <span aria-hidden="true">·</span>
                            <span>AI: {selectedTestAI.toUpperCase()}</span>
                          </div>
                          <h2 className="text-xl font-black text-slate-900 tracking-tight">
                            {effectiveDisplayTopic}
                          </h2>
                          <p className="text-xs text-slate-600 mt-0.5 font-medium">
                            {isInfografis && visualScope === 'umum' ? (
                              <>
                                Kategori Poster:{' '}
                                <span className="font-bold text-emerald-700">
                                  {activeGeneralPosterCategory.label}
                                </span>{' '}
                                · Sasaran Audiens:{' '}
                                <span className="font-bold text-slate-800">
                                  {generalPosterAudience}
                                </span>
                              </>
                            ) : (
                              <>
                                Mata Pelajaran:{' '}
                                <span className="font-bold text-emerald-700">{subject}</span> · Jenjang
                                &amp; Kelas:{' '}
                                <span className="font-bold text-slate-800">{gradeClass}</span> (
                                {educationLevel})
                              </>
                            )}
                          </p>
                        </div>
                      )}

                      <div
                        className={
                          isModul
                            ? 'space-y-3 text-[12pt] leading-[1.15] text-black text-justify'
                            : 'space-y-2.5 text-xs sm:text-[13.5px] leading-relaxed text-slate-800 pt-1'
                        }
                      >
                        {(() => {
                          const lines = testResult.split('\n');
                          const nodes: React.ReactNode[] = [];
                          let idx = 0;

                          const renderInline = (text: string) => {
                            const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
                            return parts.map((part, pIdx) => {
                              if (part.startsWith('**') && part.endsWith('**')) {
                                return (
                                  <strong key={pIdx} className="font-extrabold text-slate-950">
                                    {part.slice(2, -2)}
                                  </strong>
                                );
                              }
                              if (part.startsWith('`') && part.endsWith('`')) {
                                return (
                                  <code
                                    key={pIdx}
                                    className="px-1.5 py-0.5 rounded bg-slate-100 text-indigo-800 text-[11px] font-mono"
                                  >
                                    {part.slice(1, -1)}
                                  </code>
                                );
                              }
                              if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
                                return (
                                  <em key={pIdx} className="italic text-slate-700">
                                    {part.slice(1, -1)}
                                  </em>
                                );
                              }
                              return <React.Fragment key={pIdx}>{part}</React.Fragment>;
                            });
                          };

                          while (idx < lines.length) {
                            const line = lines[idx].trim();
                            if (!line) {
                              idx++;
                              continue;
                            }
                            if (line === '---' || line === '***') {
                              nodes.push(<hr key={idx} className="border-slate-200 my-3" />);
                              idx++;
                              continue;
                            }

                            if (
                              line.startsWith('|') &&
                              idx + 1 < lines.length &&
                              lines[idx + 1].trim().startsWith('|')
                            ) {
                              const tableLines: string[] = [];
                              while (idx < lines.length && lines[idx].trim().startsWith('|')) {
                                tableLines.push(lines[idx].trim());
                                idx++;
                              }
                              const parseRow = (r: string) =>
                                r
                                  .replace(/^\|/, '')
                                  .replace(/\|$/, '')
                                  .split('|')
                                  .map((c) => c.trim());
                              const headerCells = parseRow(tableLines[0]);
                              const bodyRows = tableLines.slice(2).map(parseRow);
                              nodes.push(
                                <div key={`tbl-${idx}`} className="overflow-x-auto my-2">
                                  <table
                                    className={
                                      isModul
                                        ? 'w-full text-[11.5pt] leading-[1.15] border-collapse border border-slate-600 text-black'
                                        : 'w-full text-[11.5px] border-collapse border border-slate-400'
                                    }
                                  >
                                    <thead className={isModul ? 'bg-slate-100 text-black' : 'bg-slate-100 text-slate-900'}>
                                      <tr>
                                        {headerCells.map((hc, cIdx) => (
                                          <th
                                            key={cIdx}
                                            className={
                                              isModul
                                                ? 'border border-slate-600 px-2.5 py-1.5 text-left font-bold'
                                                : 'border border-slate-400 px-2.5 py-1.5 text-left font-bold'
                                            }
                                          >
                                            {renderInline(hc)}
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {bodyRows.map((row, rIdx) => (
                                        <tr
                                          key={rIdx}
                                          className={rIdx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}
                                        >
                                          {row.map((cell, cIdx) => (
                                            <td
                                              key={cIdx}
                                              className={
                                                isModul
                                                  ? 'border border-slate-600 px-2.5 py-1.5 align-top text-left'
                                                  : 'border border-slate-400 px-2.5 py-1.5 align-top'
                                              }
                                            >
                                              {renderInline(cell)}
                                            </td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              );
                              continue;
                            }

                            if (line.startsWith('# ')) {
                              nodes.push(
                                <h1
                                  key={idx}
                                  className={
                                    isModul
                                      ? 'text-[16pt] font-bold uppercase text-center text-black border-b-2 border-slate-800 pb-2 pt-2'
                                      : 'text-base sm:text-lg font-black text-slate-950 border-b-2 border-purple-200 pb-1.5 pt-1'
                                  }
                                >
                                  {renderInline(line.slice(2))}
                                </h1>
                              );
                            } else if (line.startsWith('## ')) {
                              nodes.push(
                                <h2
                                  key={idx}
                                  className={
                                    isModul
                                      ? 'text-[14pt] font-bold uppercase text-black border-b border-slate-700 pb-1 mt-5'
                                      : 'text-sm sm:text-base font-black text-purple-950 bg-purple-50/80 border-l-4 border-purple-600 px-3 py-1.5 rounded-r-lg mt-3'
                                  }
                                >
                                  {renderInline(line.slice(3))}
                                </h2>
                              );
                            } else if (line.startsWith('### ')) {
                              nodes.push(
                                <h3
                                  key={idx}
                                  className={
                                    isModul
                                      ? 'text-[12pt] font-bold text-black bg-slate-50 border-l-[3px] border-slate-800 px-2.5 py-1 mt-3'
                                      : 'text-xs sm:text-sm font-black text-slate-900 border-b border-slate-200 pb-1 mt-2.5'
                                  }
                                >
                                  {renderInline(line.slice(4))}
                                </h3>
                              );
                            } else if (line.startsWith('>')) {
                              nodes.push(
                                <div
                                  key={idx}
                                  className={
                                    isModul
                                      ? 'border border-slate-400 border-l-4 border-l-slate-800 bg-slate-50 px-3.5 py-2.5 text-[12pt] leading-[1.15] text-black text-justify my-2'
                                      : 'border-l-4 border-amber-400 bg-amber-50/70 px-3 py-2 rounded-r-lg text-xs text-slate-800'
                                  }
                                >
                                  {renderInline(line.replace(/^>\s*/, ''))}
                                </div>
                              );
                            } else if (/^[-*]\s+/.test(line)) {
                              nodes.push(
                                <div
                                  key={idx}
                                  className={
                                    isModul
                                      ? 'pl-4 flex items-start gap-2 text-[12pt] leading-[1.15] text-justify'
                                      : 'pl-3 flex items-start gap-2 text-xs sm:text-[13px]'
                                  }
                                >
                                  <span className={isModul ? 'text-black font-bold' : 'text-purple-700 font-black mt-0.5'}>•</span>
                                  <div className="flex-1">{renderInline(line.replace(/^[-*]\s+/, ''))}</div>
                                </div>
                              );
                            } else {
                              nodes.push(
                                <p
                                  key={idx}
                                  className={
                                    isModul
                                      ? 'text-[12pt] leading-[1.15] text-black text-justify'
                                      : 'text-xs sm:text-[13.5px] leading-relaxed text-slate-800'
                                  }
                                >
                                  {renderInline(line)}
                                </p>
                              );
                            }
                            idx++;
                          }
                          return nodes;
                        })()}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {testError && !isTesting && (
                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-800 print:hidden modul-print-hide">
                  {testError}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="bg-white border-t border-slate-200 p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 print:hidden modul-print-hide">
          <div className="flex items-center gap-2 relative">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowDownloadMenu(!showDownloadMenu)}
                disabled={exportingType !== null}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm hover:shadow transition active:scale-95 disabled:opacity-50"
              >
                {exportingType !== null ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                ) : (
                  <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                )}
                <span>Unduh Media / Prompt</span>
              </button>

              {showDownloadMenu && (
                <div className="absolute bottom-full left-0 mb-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 space-y-1">
                  <div className="px-3 py-1.5 text-[11px] font-black text-slate-500 border-b border-slate-100 flex items-center justify-between">
                    <span>Pilih Format Unduhan:</span>
                    <button
                      type="button"
                      onClick={() => setShowDownloadMenu(false)}
                      className="text-slate-400 hover:text-slate-600 text-sm font-bold"
                    >
                      ×
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadWordResult}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-800 rounded-xl transition text-left"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <div>Dokumen Word (.doc)</div>
                      <div className="text-[10.5px] text-slate-400 font-normal">
                        Dapat diedit di MS Word &amp; Google Docs
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadPdfResult}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-800 rounded-xl transition text-left"
                  >
                    <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                    <div>
                      <div>Dokumen PDF (.pdf)</div>
                      <div className="text-[10.5px] text-slate-400 font-normal">
                        Format A4 portrait rapi siap cetak
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadImageResult}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-purple-50 hover:text-purple-800 rounded-xl transition text-left"
                  >
                    <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                      <ImageIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <div>Foto / Gambar (.png)</div>
                      <div className="text-[10.5px] text-slate-400 font-normal">
                        Resolusi tinggi untuk media ajar &amp; WA
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownload}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-xl transition text-left border-t border-slate-100 mt-1"
                  >
                    <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                    <div>
                      <div>File Teks Mentah (.txt)</div>
                      <div className="text-[10.5px] text-slate-400 font-normal">
                        Prompt format teks untuk disalin
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={handleSave}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-bold transition ${
                isSaved
                  ? 'border-amber-400 bg-amber-50 text-amber-900'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${isSaved ? 'fill-amber-500 text-amber-500' : ''}`} />
              <span>{isSaved ? 'Tersimpan' : 'Favorit'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isModul && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('test');
                  if (!isTesting) {
                    runLiveTestWithGemini(selectedTestAI);
                  }
                }}
                disabled={isTesting}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs sm:text-sm font-extrabold shadow-sm transition active:scale-95 disabled:opacity-60"
              >
                {isTesting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Wand2 className="w-4 h-4" />
                )}
                <span>{isTesting ? 'Menyusun Modul...' : 'Buat Langsung dengan AI'}</span>
              </button>
            )}

            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-sm transition active:scale-95"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-green-400" />
                  <span className="text-green-400">Tersalin!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Salin Prompt</span>
                </>
              )}
            </button>

            <button
              onClick={() => handleOpenExternalAI()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs sm:text-sm font-extrabold shadow-md hover:shadow-lg transition active:scale-95"
              style={{ backgroundColor: theme.primaryHex }}
            >
              <span>Buka di {targetAI.toUpperCase()}</span>
              <ExternalLink className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
