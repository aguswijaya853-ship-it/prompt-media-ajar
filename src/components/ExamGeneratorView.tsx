import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AppTheme,
  TargetAI,
  DocumentFontFamily,
  getDocumentFontOption,
} from '../types';
import { APP_THEMES } from '../data/themes';
import {
  AI_MODELS_LIST,
  CURRICULUM_DATABASE,
  buildAutoLearningObjectives,
} from '../data/curriculumData';
import {
  EXAM_CURRICULUMS,
  EXAM_SCHOOL_STAGES,
  EXAM_APPROACH_OPTIONS,
  ASSESSMENT_GROUPED_CATALOG,
  EXAM_LANGUAGES,
  EXAM_QUICK_PRESETS,
  COGNITIVE_LEVEL_OPTIONS,
  DEFAULT_EXAM_CONFIG,
  VISUAL_DESIGN_STYLES_36,
  EXAM_PAPER_SIZES,
  getExamPaperSpec,
  splitItemsIntoExamSheets,
  getVisualDesignStyleByLabel,
  getAssessmentTypesGroupedByStage,
  ExamGeneratorConfig,
  ExamSchoolStage,
  ExamLanguage,
  ExamPaperSize,
  QuestionTypeCounts,
  VisualMultimediaCounts,
  QuickPresetDefinition,
  KopLogoLayout,
  KopBorderStyle,
  SheetLayoutMode,
  IllustratedSheetPromptItem,
  sumQuestionCounts,
  buildFullExamPrompt,
  buildIllustratedSheetPrompts,
} from '../data/examGeneratorData';
import {
  ExamVisualRenderer,
  ExamVisualRole,
  buildStyledImagePrompt,
  getVisualRoleTitle,
} from './ExamVisualRenderer';
import {
  exportToWordDoc,
  exportStructuredExamToWordDoc,
  copyFormattedExamToClipboard,
  StructuredExamExportPayload,
  exportToPdf,
  exportToImage,
  exportToPrintHtml,
  triggerNativePrintWithFallback,
} from '../utils/exportUtils';
import {
  ExamPrintPreviewModal,
  PrintPreviewScope,
} from './ExamPrintPreviewModal';
import {
  Zap,
  ChevronUp,
  ChevronDown,
  Save,
  RotateCcw,
  BookOpen,
  FileText,
  Upload,
  Sliders,
  Check,
  Copy,
  ExternalLink,
  Sparkles,
  Loader2,
  Star,
  Image as ImageIcon,
  BarChart3,
  Network,
  KeyRound,
  Table2,
  Printer,
  Download,
  Wand2,
  Minus,
  Plus,
  Award,
  Layers,
  Smile,
  Moon,
  Eye,
  GraduationCap,
  CheckCircle2,
  Search,
  Building2,
  Trash2,
  History,
  Share2,
  Clock,
  Edit3,
  Link2,
  FileJson,
  FolderInput,
  Users,
  X,
  ListChecks,
  LayoutGrid,
  BookCheck,
  FileCode2,
  ImagePlus,
  Shuffle,
  Gamepad2,
  PieChart,
  Send,
  CreditCard,
  Settings,
  AlertCircle,
} from 'lucide-react';
import {
  ExamQuizTab,
  ExamAnalysisTab,
  ExamKartuSoalTab,
  ExamLjkTab,
  ExamCbtModal,
  PdfAnalysisState,
  ExamQuestionPreviewItem,
} from './ExamExtraTabs';

const MAX_PDF_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

interface CustomExamQuestion {
  id: string;
  typeLabel: string;
  level: string;
  difficultyLabel: 'Mudah' | 'Sedang' | 'Sulit';
  stem: string;
  optionsText: string;
  answerKey: string;
  scoreWeight: number;
  explanation: string;
  chapterTitle?: string;
}

interface ExamGeneratorViewProps {
  currentTheme: AppTheme;
  defaultAI?: TargetAI;
  documentFont?: DocumentFontFamily;
  initialShareId?: string | null;
  onClearInitialShare?: () => void;
  onSaveToFavorites?: (item: {
    id: string;
    categoryId: string;
    categoryTitle: string;
    topic: string;
    subject: string;
    educationLevel: string;
    targetAI: TargetAI;
    promptText: string;
    createdAt: number;
  }) => void;
}

interface ExamHistorySession {
  id: string;
  createdAt: number;
  updatedAt: number;
  title: string;
  configSnapshot: ExamGeneratorConfig;
  generatedOutput: string;
  totalQuestions: number;
}

interface SharedExamPackage {
  id?: string;
  createdAt: number;
  title: string;
  sharedBy: string;
  schoolName: string;
  subject: string;
  gradeLabel: string;
  assessmentType: string;
  configSnapshot: ExamGeneratorConfig;
  fullPrompt: string;
  generatedOutput: string;
}

const STORAGE_PRESET_IDENTITY_KEY = 'exam_gen_preset_identity_v1';
const STORAGE_SAVED_FORM_KEY = 'exam_gen_saved_form_v1';
const STORAGE_EXAM_HISTORY_KEY = 'exam_gen_session_history_v1';

function sanitizeConfigForPersistence(cfg: ExamGeneratorConfig): ExamGeneratorConfig {
  const logoTooLarge = (cfg.kopSoal?.logoDataUrl || '').length > 16000;
  const secTooLarge = (cfg.kopSoal?.secondaryLogoDataUrl || '').length > 16000;
  return {
    ...cfg,
    referenceText: (cfg.referenceText || '').slice(0, 4000),
    kopSoal: {
      ...cfg.kopSoal,
      logoDataUrl: logoTooLarge ? '' : cfg.kopSoal?.logoDataUrl || '',
      secondaryLogoDataUrl: secTooLarge ? '' : cfg.kopSoal?.secondaryLogoDataUrl || '',
    },
  };
}

function extractReadableTextFromPdfBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let raw = '';
  const maxBytes = Math.min(bytes.length, 450000);
  for (let i = 0; i < maxBytes; i++) {
    const code = bytes[i];
    if ((code >= 32 && code <= 126) || code === 10 || code === 13 || code === 9) {
      raw += String.fromCharCode(code);
    } else {
      raw += ' ';
    }
  }

  // Try extracting literal strings inside PDF parentheses (...) from content streams
  const textRuns: string[] = [];
  const regex = /\(([^()\\]{3,160})\)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    const candidate = match[1].replace(/\s+/g, ' ').trim();
    if (
      candidate.length >= 4 &&
      /[a-zA-Z]{2,}/.test(candidate) &&
      !/^(Adobe|Creator|Producer|PDF|Type|Font|Filter|FlateDecode|Identity)/i.test(candidate)
    ) {
      textRuns.push(candidate);
    }
    if (textRuns.length >= 180) break;
  }

  const joined = textRuns.join(' ').replace(/\s+/g, ' ').trim();
  return joined.slice(0, 4000);
}

export const ExamGeneratorView: React.FC<ExamGeneratorViewProps> = ({
  currentTheme,
  documentFont = 'times-new-roman',
  initialShareId,
  onClearInitialShare,
  onSaveToFavorites,
}) => {
  const theme = APP_THEMES[currentTheme] || APP_THEMES['forest-green'];
  const fontOption = getDocumentFontOption(documentFont);

  // Saved identity (Nama Guru & Nama Sekolah) persisted in browser
  const [presetTeacherName, setPresetTeacherName] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PRESET_IDENTITY_KEY);
      return raw ? JSON.parse(raw).teacherName || '' : '';
    } catch {
      return '';
    }
  });
  const [presetSchoolName, setPresetSchoolName] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PRESET_IDENTITY_KEY);
      return raw ? JSON.parse(raw).schoolName || '' : '';
    } catch {
      return '';
    }
  });

  const [config, setConfig] = useState<ExamGeneratorConfig>(() => {
    try {
      const savedForm = localStorage.getItem(STORAGE_SAVED_FORM_KEY);
      if (savedForm) {
        const parsed = JSON.parse(savedForm);
        return {
          ...DEFAULT_EXAM_CONFIG,
          ...parsed,
          kopSoal: { ...DEFAULT_EXAM_CONFIG.kopSoal, ...(parsed.kopSoal || {}) },
          imageDesignStyle:
            typeof parsed.imageDesignStyle === 'string' && parsed.imageDesignStyle
              ? parsed.imageDesignStyle
              : DEFAULT_EXAM_CONFIG.imageDesignStyle,
          sheetLayoutMode:
            parsed.sheetLayoutMode === 'formal-exam' ? 'formal-exam' : 'illustrated-lks',
          paperSize:
            parsed.paperSize === 'Legal' || parsed.paperSize === 'Folio'
              ? parsed.paperSize
              : 'A4',
          sheetCountMode: parsed.sheetCountMode === 'manual' ? 'manual' : 'auto',
          manualSheetCount:
            typeof parsed.manualSheetCount === 'number' && parsed.manualSheetCount >= 1
              ? Math.min(20, Math.round(parsed.manualSheetCount))
              : DEFAULT_EXAM_CONFIG.manualSheetCount,
          targetAI: 'claude',
        };
      }
    } catch {}
    return {
      ...DEFAULT_EXAM_CONFIG,
      teacherName: presetTeacherName,
      schoolName: presetSchoolName,
      targetAI: 'claude',
    };
  });

  // 10-Session History Panel State
  const [historySessions, setHistorySessions] = useState<ExamHistorySession[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_EXAM_HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
    } catch {
      return [];
    }
  });
  const [showHistoryPanel, setShowHistoryPanel] = useState<boolean>(true);
  const [activeHistoryId, setActiveHistoryId] = useState<string>('');

  // Share & Collaboration State
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [sharePayload, setSharePayload] = useState<SharedExamPackage | null>(null);
  const [isCreatingShareLink, setIsCreatingShareLink] = useState<boolean>(false);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [shareCopied, setShareCopied] = useState<'link' | 'wa' | ''>('');
  const [incomingShareRecord, setIncomingShareRecord] = useState<SharedExamPackage | null>(null);
  const [isLoadingIncomingShare, setIsLoadingIncomingShare] = useState<boolean>(false);
  const [incomingShareError, setIncomingShareError] = useState<string>('');

  const [showPresetPanel, setShowPresetPanel] = useState<boolean>(true);
  const [activePresetId, setActivePresetId] = useState<string>('');
  const [topicMode, setTopicMode] = useState<'auto' | 'manual'>('auto');
  const [objectiveMode, setObjectiveMode] = useState<'auto' | 'manual'>('auto');
  const [aiTopicIdeas, setAiTopicIdeas] = useState<string[]>([]);
  const [isLoadingTopicIdeas, setIsLoadingTopicIdeas] = useState<boolean>(false);
  const [isLoadingObjectiveAI, setIsLoadingObjectiveAI] = useState<boolean>(false);
  const [notice, setNotice] = useState<string>('');

  // Assessment selector & approach extra UI states
  const [showAllAssessmentList, setShowAllAssessmentList] = useState<boolean>(true);
  const [assessmentSearchQuery, setAssessmentSearchQuery] = useState<string>('');
  const [showMoreApproaches, setShowMoreApproaches] = useState<boolean>(false);

  // Gaya Desain Visual & Kop Soal UI states
  const [styleSearchQuery, setStyleSearchQuery] = useState<string>('');
  const [showKopPanel, setShowKopPanel] = useState<boolean>(true);
  const [copiedVisualPromptId, setCopiedVisualPromptId] = useState<string>('');

  // Generation & output workspace states
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generatedOutput, setGeneratedOutput] = useState<string>('');
  const [outputTab, setOutputTab] = useState<
    | 'result'
    | 'naskah'
    | 'kisi'
    | 'kunci'
    | 'kuis'
    | 'analisis'
    | 'prompt-gambar'
    | 'prompt'
    | 'kartu'
    | 'ljk'
  >('naskah');
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [copiedResult, setCopiedResult] = useState<boolean>(false);
  const [copiedWordFormat, setCopiedWordFormat] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [bundlePrintMode, setBundlePrintMode] = useState<'none' | 'soal-kunci'>('none');
  const [customQuestionImages, setCustomQuestionImages] = useState<Record<number, string>>({});
  const [pendingUploadQuestionNo, setPendingUploadQuestionNo] = useState<number | null>(null);
  const [showPrintPreviewModal, setShowPrintPreviewModal] = useState<boolean>(false);
  const [printPreviewScope, setPrintPreviewScope] = useState<PrintPreviewScope>('naskah');
  const [showPrintFallbackModal, setShowPrintFallbackModal] = useState<{
    visible: boolean;
    mode: 'active' | 'bundle';
  }>({ visible: false, mode: 'active' });

  // PDF 50MB analysis, chapter summary & auto-generated question states
  const [pdfAnalysis, setPdfAnalysis] = useState<PdfAnalysisState | null>(null);
  const [isAnalyzingPdf, setIsAnalyzingPdf] = useState<boolean>(false);
  const [isRegeneratingPdfQuestions, setIsRegeneratingPdfQuestions] = useState<boolean>(false);
  const [pdfUploadError, setPdfUploadError] = useState<string>('');

  // Output toolbar menus & CBT modal
  const [showSettingsMenu, setShowSettingsMenu] = useState<boolean>(false);
  const [showExportCbtMenu, setShowExportCbtMenu] = useState<boolean>(false);
  const [showCbtModal, setShowCbtModal] = useState<boolean>(false);

  // Automatic sequential numbering, shuffle, & manual custom question composer
  const [shuffleSeed, setShuffleSeed] = useState<number>(0);
  const [customQuestions, setCustomQuestions] = useState<CustomExamQuestion[]>([]);
  const [showQuestionOrderTools, setShowQuestionOrderTools] = useState<boolean>(false);
  const [newQType, setNewQType] = useState<string>('Pilihan Ganda');
  const [newQLevel, setNewQLevel] = useState<string>('C3');
  const [newQDiff, setNewQDiff] = useState<'Mudah' | 'Sedang' | 'Sulit'>('Sedang');
  const [newQStem, setNewQStem] = useState<string>('');
  const [newQOptions, setNewQOptions] = useState<string>(
    'A. Opsi jawaban pertama\nB. Opsi jawaban kedua\nC. Opsi jawaban ketiga\nD. Opsi jawaban keempat'
  );
  const [newQAnswer, setNewQAnswer] = useState<string>('A');
  const [newQWeight, setNewQWeight] = useState<number>(2);
  const [newQExplanation, setNewQExplanation] = useState<string>('');

  const editorTopRef = useRef<HTMLDivElement>(null);
  const outputSectionRef = useRef<HTMLDivElement>(null);
  const printSheetRef = useRef<HTMLDivElement>(null);
  const kisiSheetRef = useRef<HTMLDivElement>(null);
  const kunciSheetRef = useRef<HTMLDivElement>(null);
  const kartuSheetRef = useRef<HTMLDivElement>(null);
  const ljkSheetRef = useRef<HTMLDivElement>(null);
  const resultDocRef = useRef<HTMLDivElement>(null);
  const bundlePrintRef = useRef<HTMLDivElement>(null);
  const questionImageInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const txtInputRef = useRef<HTMLInputElement>(null);
  const logoLeftInputRef = useRef<HTMLInputElement>(null);
  const logoRightInputRef = useRef<HTMLInputElement>(null);
  const collabImportInputRef = useRef<HTMLInputElement>(null);
  const examBankImportInputRef = useRef<HTMLInputElement>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3600);
  };

  // Persist preset teacher & school identity automatically
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_PRESET_IDENTITY_KEY,
        JSON.stringify({
          teacherName: presetTeacherName,
          schoolName: presetSchoolName,
        })
      );
    } catch {}
  }, [presetTeacherName, presetSchoolName]);

  // Persist last 10 exam generation sessions
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_EXAM_HISTORY_KEY,
        JSON.stringify(historySessions.slice(0, 10))
      );
    } catch {}
  }, [historySessions]);

  // Load incoming shared package if URL has ?examShare=<id>
  useEffect(() => {
    if (!initialShareId) return;
    let cancelled = false;
    setIsLoadingIncomingShare(true);
    setIncomingShareError('');
    fetch(`/api/exam-shares/${encodeURIComponent(initialShareId)}`)
      .then(async (res) => {
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.error || 'Tautan kolaborasi tidak ditemukan.');
        }
        return res.json();
      })
      .then((data: SharedExamPackage) => {
        if (cancelled) return;
        setIncomingShareRecord(data);
        if (data.configSnapshot) {
          setTopicMode('manual');
          setObjectiveMode('manual');
          setConfig((prev) => ({
            ...DEFAULT_EXAM_CONFIG,
            ...data.configSnapshot,
            kopSoal: {
              ...DEFAULT_EXAM_CONFIG.kopSoal,
              ...(data.configSnapshot.kopSoal || {}),
              logoDataUrl: data.configSnapshot.kopSoal?.logoDataUrl || prev.kopSoal.logoDataUrl,
              secondaryLogoDataUrl:
                data.configSnapshot.kopSoal?.secondaryLogoDataUrl ||
                prev.kopSoal.secondaryLogoDataUrl,
            },
          }));
        }
        if (data.generatedOutput) {
          setGeneratedOutput(data.generatedOutput);
        }
        setOutputTab('kisi');
        flashNotice('Paket kolaborasi guru berhasil dimuat! Anda bisa langsung mengakses Kisi-Kisi, Kunci Jawaban, dan Prompt.');
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setIncomingShareError(err.message || 'Gagal membuka tautan kolaborasi.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingIncomingShare(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialShareId]);

  const stageConfig = EXAM_SCHOOL_STAGES[config.schoolStage];

  const availableSubjects = useMemo(() => {
    if (config.curriculum === 'kbc') {
      return [...stageConfig.madrasahSubjects, ...stageConfig.subjects];
    }
    return [...stageConfig.subjects, ...stageConfig.madrasahSubjects];
  }, [stageConfig, config.curriculum]);

  const mappedEducationLevel = useMemo(
    () => stageConfig.mapEducationLevel(config.gradeLabel),
    [stageConfig, config.gradeLabel]
  );

  // Automatic topic suggestions matched from CURRICULUM_DATABASE
  const autoTopicSuggestions = useMemo(() => {
    const levelDb = CURRICULUM_DATABASE[mappedEducationLevel];
    if (levelDb) {
      const cleanSubj = config.subject.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
      for (const key of Object.keys(levelDb)) {
        const kLower = key.toLowerCase();
        if (
          kLower === config.subject.toLowerCase() ||
          kLower.includes(cleanSubj) ||
          cleanSubj.includes(kLower.split(' ')[0])
        ) {
          if (levelDb[key]?.length) return levelDb[key];
        }
      }
    }

    if (config.subject.toLowerCase().includes('arab')) {
      return [
        'المفردات اليومية والحوار في المدرسة (Kosakata & Percakapan di Sekolah)',
        'الأسرة والبيت (Keluarga dan Rumah)',
        'الأفعال اليومية والتعريف بالنفس (Kata Kerja Harian & Perkenalan)',
        'القراءة والفهم النصي (Membaca & Memahami Teks Arab)',
      ];
    }
    if (config.subject.toLowerCase().includes('fiqih')) {
      return [
        'Thaharah (Bersuci), Wudhu & Tayammum sesuai Tuntunan',
        'Ketentuan Shalat Fardhu, Sunnah & Berjamaah',
        'Zakat, Infak, Sedekah & Kepedulian Sosial',
        'Muamalah Islami, Halal-Haram & Adab Sehari-hari',
      ];
    }
    if (config.subject.toLowerCase().includes('aqidah') || config.subject.toLowerCase().includes('pabp')) {
      return [
        'Asmaul Husna & Meneladani Sifat Mulia dalam Kehidupan',
        'Akhlak Terpuji: Jujur, Amanah, Toleransi & Hormat pada Orang Tua',
        'Beriman kepada Kitab-Kitab Allah & Rasul Teladan',
        'Moderasi Beragama & Kerukunan Antarumat Beragama',
      ];
    }
    if (config.subject.toLowerCase().includes('tka') || config.subject.toLowerCase().includes('literasi & numerasi')) {
      return [
        'Pemahaman Teks Informasi, Inferensi Makna & Penalaran Data Numerasi',
        'Pemecahan Masalah Kontekstual, Pola Bilangan & Grafik Statistik',
        'Analisis Argumen Logis, Evaluasi Bukti & Perbandingan Teks',
        'Penalaran Kritis Sains, Sosial & Aplikasi Matematika Terapan',
      ];
    }

    return [
      `Konsep Dasar & Pemahaman Inti ${config.subject}`,
      `Penerapan ${config.subject} dalam Kehidupan Sehari-hari`,
      `Studi Kasus Kontekstual & Analisis HOTS ${config.subject}`,
      `Evaluasi Pemecahan Masalah ${config.subject} (${config.gradeLabel})`,
    ];
  }, [mappedEducationLevel, config.subject, config.gradeLabel]);

  const autoObjectivePresets = useMemo(
    () =>
      buildAutoLearningObjectives(
        mappedEducationLevel,
        config.gradeLabel,
        config.subject,
        config.topic || autoTopicSuggestions[0],
        config.assessmentType
      ),
    [mappedEducationLevel, config.gradeLabel, config.subject, config.topic, autoTopicSuggestions, config.assessmentType]
  );

  // Auto-sync Learning Objective when objectiveMode === 'auto'
  useEffect(() => {
    if (objectiveMode === 'auto' && autoObjectivePresets.length > 0) {
      setConfig((prev) => ({
        ...prev,
        learningObjective: autoObjectivePresets[0].text,
      }));
    }
  }, [objectiveMode, autoObjectivePresets]);

  const activeCurriculum = useMemo(
    () => EXAM_CURRICULUMS.find((c) => c.id === config.curriculum) || EXAM_CURRICULUMS[0],
    [config.curriculum]
  );

  const activeLangInfo = useMemo(
    () => EXAM_LANGUAGES.find((l) => l.id === config.language) || EXAM_LANGUAGES[0],
    [config.language]
  );

  const baseQuestionCount = useMemo(
    () => sumQuestionCounts(config.questionCounts),
    [config.questionCounts]
  );

  const totalQuestionCount = baseQuestionCount + customQuestions.length;

  const totalDifficultyPct =
    config.difficulty.mudah + config.difficulty.sedang + config.difficulty.sulit;

  const assessmentGroups = useMemo(
    () => getAssessmentTypesGroupedByStage(config.schoolStage),
    [config.schoolStage]
  );

  const activeDesignStyle = useMemo(
    () => getVisualDesignStyleByLabel(config.imageDesignStyle),
    [config.imageDesignStyle]
  );

  const filteredDesignStyles = useMemo(() => {
    const q = styleSearchQuery.trim().toLowerCase();
    if (!q) return VISUAL_DESIGN_STYLES_36;
    return VISUAL_DESIGN_STYLES_36.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.promptDirective.toLowerCase().includes(q) ||
        String(item.index).includes(q)
    );
  }, [styleSearchQuery]);

  const paperSpec = useMemo(
    () => getExamPaperSpec(config.paperSize),
    [config.paperSize]
  );

  const fullPrompt = useMemo(() => buildFullExamPrompt(config), [config]);

  const handleApplyPreset = (preset: QuickPresetDefinition) => {
    setActivePresetId(preset.id);
    setTopicMode('manual');
    setConfig((prev) => ({
      ...prev,
      ...preset.patch,
      teacherName: presetTeacherName || prev.teacherName,
      schoolName: presetSchoolName || prev.schoolName,
    }));
    flashNotice(`Preset "${preset.label}" (${preset.count} soal) berhasil dimuat ke seluruh form.`);
  };

  const handleSaveCurrentForm = () => {
    try {
      localStorage.setItem(STORAGE_SAVED_FORM_KEY, JSON.stringify(config));
      if (config.teacherName.trim()) setPresetTeacherName(config.teacherName.trim());
      if (config.schoolName.trim()) setPresetSchoolName(config.schoolName.trim());
      flashNotice('Pengaturan form soal & Kop Sekolah berhasil disimpan di browser.');
    } catch {
      flashNotice('Gagal menyimpan form ke penyimpanan lokal (ukuran logo mungkin terlalu besar).');
    }
  };

  const handleResetToDefault = () => {
    setActivePresetId('');
    setTopicMode('auto');
    setObjectiveMode('auto');
    setConfig({
      ...DEFAULT_EXAM_CONFIG,
      teacherName: presetTeacherName,
      schoolName: presetSchoolName,
      targetAI: 'claude',
    });
    flashNotice('Form dikembalikan ke pengaturan awal.');
  };

  const handleStageChange = (nextStage: ExamSchoolStage) => {
    const nextCfg = EXAM_SCHOOL_STAGES[nextStage];
    const nextSubject = nextCfg.subjects[0];
    const level = nextCfg.mapEducationLevel(nextCfg.defaultClass);
    const dbTopics = CURRICULUM_DATABASE[level]?.[nextSubject];
    const nextAutoTopic =
      dbTopics?.[0] || `Konsep Dasar & Penerapan ${nextSubject} (${nextCfg.defaultClass})`;

    const stageGroups = getAssessmentTypesGroupedByStage(nextStage);
    const validStageOptions = stageGroups[0]?.items || [];
    const recommendedAssessment =
      validStageOptions[0]?.label || config.assessmentType;

    setConfig((prev) => {
      const currentMatchesStage =
        !prev.assessmentType.includes('TKA ') &&
        !prev.assessmentType.includes('PAUD') &&
        !prev.assessmentType.includes('UKK SMK');
      return {
        ...prev,
        schoolStage: nextStage,
        gradeLabel: nextCfg.defaultClass,
        subject: nextSubject,
        pgOptionsCount: nextCfg.defaultPgOptions,
        assessmentType: currentMatchesStage ? prev.assessmentType : recommendedAssessment,
        topic: topicMode === 'auto' ? nextAutoTopic : prev.topic,
      };
    });
  };

  const handleLogoUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: 'logoDataUrl' | 'secondaryLogoDataUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      // Resize raster images onto a clean max-240px canvas to preserve crisp print quality & small footprint
      if (file.type === 'image/svg+xml') {
        setConfig((prev) => ({
          ...prev,
          kopSoal: { ...prev.kopSoal, [slot]: result, enabled: true },
        }));
        flashNotice('Logo SVG berhasil diunggah ke Kop Soal.');
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 240;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/png');
          setConfig((prev) => ({
            ...prev,
            kopSoal: { ...prev.kopSoal, [slot]: compressed, enabled: true },
          }));
          flashNotice(`Logo "${file.name}" berhasil dipasang di Kop Soal.`);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const handleUploadQuestionImage = (qNumber: number, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      if (file.type === 'image/svg+xml') {
        setCustomQuestionImages((prev) => ({ ...prev, [qNumber]: result }));
        flashNotice(`Gambar SVG untuk Soal #${qNumber} berhasil dipasang & siap cetak!`);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxWidth = 900;
        const maxHeight = 680;
        const scale = Math.min(
          1,
          maxWidth / Math.max(1, img.width),
          maxHeight / Math.max(1, img.height)
        );
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const compressed = canvas.toDataURL(mime, 0.9);
          setCustomQuestionImages((prev) => ({ ...prev, [qNumber]: compressed }));
          flashNotice(`Gambar untuk Soal #${qNumber} berhasil diunggah & siap cetak!`);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveQuestionImage = (qNumber: number) => {
    setCustomQuestionImages((prev) => {
      const next = { ...prev };
      delete next[qNumber];
      return next;
    });
    flashNotice(`Gambar unggahan pada Soal #${qNumber} dihapus.`);
  };

  const handleSubjectChange = (nextSubject: string) => {
    const levelDb = CURRICULUM_DATABASE[mappedEducationLevel];
    let nextTopic = config.topic;
    if (topicMode === 'auto') {
      const cleanSubj = nextSubject.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
      let found: string | undefined;
      if (levelDb) {
        for (const key of Object.keys(levelDb)) {
          if (
            key.toLowerCase() === nextSubject.toLowerCase() ||
            key.toLowerCase().includes(cleanSubj) ||
            cleanSubj.includes(key.toLowerCase().split(' ')[0])
          ) {
            found = levelDb[key]?.[0];
            break;
          }
        }
      }
      nextTopic = found || `Konsep Esensial & Penalaran ${nextSubject} (${config.gradeLabel})`;
    }
    setConfig((prev) => ({
      ...prev,
      subject: nextSubject,
      topic: nextTopic,
    }));
  };

  const handleGenerateTopicsAI = async () => {
    setIsLoadingTopicIdeas(true);
    try {
      const prompt = `Berikan daftar 6 topik / materi ajar paling penting untuk siswa ${config.gradeLabel} (${stageConfig.label}) mata pelajaran "${config.subject}" sesuai ${activeCurriculum.descTitle}.
Format jawaban WAJIB HANYA berupa JSON string array tanpa markdown.`;
      const res = await fetch('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      if (!res.ok) throw new Error('Network error');
      const data = await res.json();
      let raw = (data.text || '').trim();
      raw = raw.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        setAiTopicIdeas(parsed.slice(0, 6).map(String));
        return;
      }
    } catch {
      setAiTopicIdeas(autoTopicSuggestions);
    } finally {
      setIsLoadingTopicIdeas(false);
    }
  };

  const handleGenerateObjectiveAI = async () => {
    setIsLoadingObjectiveAI(true);
    try {
      const prompt = `Tuliskan 1 kalimat Tujuan Pembelajaran (TP) yang spesifik, jelas, dan terukur untuk ${config.gradeLabel} (${stageConfig.label}) mata pelajaran "${config.subject}" topik "${config.topic}" pada ${config.assessmentType}. Langsung berikan 1 kalimat TP tanpa tanda kutip atau awalan.`;
      const res = await fetch('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      if (!res.ok) throw new Error('Error');
      const data = await res.json();
      const clean = (data.text || '').trim().split('\n')[0];
      if (clean && clean.length > 10 && !clean.startsWith('✨')) {
        setObjectiveMode('manual');
        setConfig((prev) => ({ ...prev, learningObjective: clean }));
      }
    } catch {
      setObjectiveMode('auto');
    } finally {
      setIsLoadingObjectiveAI(false);
    }
  };

  const updateQuestionTypeCount = (key: keyof QuestionTypeCounts, deltaOrVal: number, absolute = false) => {
    setConfig((prev) => {
      const nextVal = absolute
        ? Math.max(0, Math.min(60, deltaOrVal))
        : Math.max(0, Math.min(60, prev.questionCounts[key] + deltaOrVal));
      return {
        ...prev,
        questionCounts: {
          ...prev.questionCounts,
          [key]: nextVal,
        },
      };
    });
  };

  const updateVisualCount = (key: keyof VisualMultimediaCounts, deltaOrVal: number, absolute = false) => {
    setConfig((prev) => {
      const nextVal = absolute
        ? Math.max(0, Math.min(30, deltaOrVal))
        : Math.max(0, Math.min(30, prev.visualCounts[key] + deltaOrVal));
      return {
        ...prev,
        visualCounts: {
          ...prev.visualCounts,
          [key]: nextVal,
        },
      };
    });
  };

  const toggleCognitiveLevel = (lvl: string) => {
    setConfig((prev) => {
      const exists = prev.cognitiveLevels.includes(lvl);
      if (exists && prev.cognitiveLevels.length <= 1) return prev;
      return {
        ...prev,
        cognitiveLevels: exists
          ? prev.cognitiveLevels.filter((x) => x !== lvl)
          : [...prev.cognitiveLevels, lvl],
      };
    });
  };

  const handleTxtUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      setConfig((prev) => ({
        ...prev,
        referenceMode: 'txt',
        referenceFileName: file.name,
        referenceText: txt.slice(0, 6000),
      }));
      flashNotice(`File "${file.name}" berhasil dibaca (${Math.min(txt.length, 6000)} karakter).`);
    } catch {
      flashNotice('Gagal membaca file TXT.');
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfUploadError('');

    if (file.size > MAX_PDF_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      const errMsg = `Ukuran PDF "${file.name}" (${sizeMb} MB) melebihi batas maksimal 50 MB per file.`;
      setPdfUploadError(errMsg);
      flashNotice(errMsg);
      e.target.value = '';
      return;
    }

    setIsAnalyzingPdf(true);
    setConfig((prev) => ({
      ...prev,
      referenceMode: 'pdf',
      referenceFileName: file.name,
    }));

    try {
      const query = new URLSearchParams({
        fileName: file.name,
        subject: config.subject,
        gradeLabel: config.gradeLabel,
        topic: config.topic || '',
        selectedChapter: 'ALL',
        pgOptionsCount: String(config.pgOptionsCount),
        questionCount: String(Math.min(25, Math.max(8, totalQuestionCount || 10))),
        language: activeLangInfo.label,
      });

      const response = await fetch(`/api/exam/analyze-pdf?${query.toString()}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/pdf',
          'x-file-name': encodeURIComponent(file.name),
        },
        body: file,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || `Gagal memproses file PDF (HTTP ${response.status}).`);
      }

      const nextExtracted = String(data.extractedText || '').trim();
      const nextSummary = String(data.summaryMarkdown || '').trim();
      const nextChapters = Array.isArray(data.chapters) ? data.chapters : [];
      const nextQuestions = Array.isArray(data.questions) ? data.questions : [];

      const referenceSummaryText =
        nextSummary ||
        nextExtracted ||
        `[Referensi PDF: ${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)]`;

      setPdfAnalysis({
        fileName: file.name,
        fileSizeBytes: file.size,
        extractedText: nextExtracted,
        documentTitle: data.documentTitle || file.name.replace(/\.pdf$/i, ''),
        detectedTopic: data.detectedTopic || config.topic,
        learningObjective: data.learningObjective || '',
        summaryMarkdown: nextSummary,
        chapters: nextChapters,
        questions: nextQuestions,
        selectedChapter: 'ALL',
        aiAvailable: Boolean(data.aiAvailable),
        aiError: data.aiError,
      });

      setConfig((prev) => ({
        ...prev,
        referenceMode: 'pdf',
        referenceFileName: file.name,
        referenceText: referenceSummaryText.slice(0, 12000),
      }));

      if (data.aiError) {
        setPdfUploadError(String(data.aiError));
      }

      if (nextQuestions.length > 0) {
        flashNotice(
          `PDF "${file.name}" dianalisis! ${nextChapters.length} bab & ${nextQuestions.length} soal akurat dari isi dokumen otomatis dibuat.`
        );
      } else {
        flashNotice(
          `PDF "${file.name}" dimuat (${nextChapters.length} bab terdeteksi).`
        );
      }
    } catch (err: any) {
      // Fallback client buffer text extraction so user is never blocked
      try {
        const buffer = await file.arrayBuffer();
        const extracted = extractReadableTextFromPdfBuffer(buffer);
        setConfig((prev) => ({
          ...prev,
          referenceMode: 'pdf',
          referenceFileName: file.name,
          referenceText: extracted || `[Referensi PDF: ${file.name}]`,
        }));
      } catch {}
      const msg = err?.message || 'Gagal menganalisis file PDF di server.';
      setPdfUploadError(msg);
      flashNotice(msg);
    } finally {
      setIsAnalyzingPdf(false);
      e.target.value = '';
    }
  };

  const handleRegeneratePdfQuestions = async (chapterOverride?: string) => {
    if (!pdfAnalysis) return;
    const chosenChapter = chapterOverride ?? pdfAnalysis.selectedChapter;
    setIsRegeneratingPdfQuestions(true);
    setPdfUploadError('');
    try {
      const response = await fetch('/api/exam/pdf-chapter-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: pdfAnalysis.fileName,
          extractedText: pdfAnalysis.extractedText,
          chapters: pdfAnalysis.chapters,
          selectedChapter: chosenChapter,
          subject: config.subject,
          gradeLabel: config.gradeLabel,
          topic: config.topic,
          pgOptionsCount: config.pgOptionsCount,
          questionCount: Math.min(25, Math.max(8, totalQuestionCount || 10)),
          language: activeLangInfo.label,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Gagal membuat ulang soal dari bab PDF.');
      }
      setPdfAnalysis((prev) =>
        prev
          ? {
              ...prev,
              selectedChapter: chosenChapter,
              summaryMarkdown: data.summaryMarkdown || prev.summaryMarkdown,
              questions: Array.isArray(data.questions) ? data.questions : prev.questions,
              aiAvailable: true,
              aiError: undefined,
            }
          : prev
      );
      flashNotice(
        `Soal diperbarui akurat sesuai ${
          chosenChapter === 'ALL' ? 'seluruh bab PDF' : `Bab "${chosenChapter}"`
        } & materi "${config.topic}"!`
      );
    } catch (err: any) {
      const msg = err?.message || 'Gagal memperbarui soal dari bab PDF.';
      setPdfUploadError(msg);
      flashNotice(msg);
    } finally {
      setIsRegeneratingPdfQuestions(false);
    }
  };

  const saveSessionToHistory = (
    cfgSnapshot: ExamGeneratorConfig,
    outputText: string,
    existingId?: string
  ) => {
    const cleanConfig = sanitizeConfigForPersistence(cfgSnapshot);
    const totalQ = Math.max(sumQuestionCounts(cleanConfig.questionCounts), 1);
    const now = Date.now();
    const sessionId = existingId || `hist-${now}-${Math.random().toString(36).slice(2, 6)}`;
    const newEntry: ExamHistorySession = {
      id: sessionId,
      createdAt: now,
      updatedAt: now,
      title: cleanConfig.topic || cleanConfig.subject,
      configSnapshot: cleanConfig,
      generatedOutput: outputText.slice(0, 60000),
      totalQuestions: totalQ,
    };

    setHistorySessions((prev) => {
      const filtered = prev.filter((item) => item.id !== sessionId);
      return [newEntry, ...filtered].slice(0, 10);
    });
    setActiveHistoryId(sessionId);
    return newEntry;
  };

  const handleQuickEditHistorySession = (
    session: ExamHistorySession,
    targetMode: 'edit' | 'view' = 'edit'
  ) => {
    setTopicMode('manual');
    setObjectiveMode('manual');
    setActiveHistoryId(session.id);
    setConfig((prev) => ({
      ...DEFAULT_EXAM_CONFIG,
      ...session.configSnapshot,
      kopSoal: {
        ...DEFAULT_EXAM_CONFIG.kopSoal,
        ...session.configSnapshot.kopSoal,
        logoDataUrl: session.configSnapshot.kopSoal?.logoDataUrl || prev.kopSoal.logoDataUrl,
        secondaryLogoDataUrl:
          session.configSnapshot.kopSoal?.secondaryLogoDataUrl ||
          prev.kopSoal.secondaryLogoDataUrl,
      },
    }));
    setGeneratedOutput(session.generatedOutput || '');
    if (targetMode === 'view') {
      setOutputTab(session.generatedOutput ? 'result' : 'naskah');
      setTimeout(() => {
        outputSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
      flashNotice(`Sesi "${session.title}" dibuka di pratinjau dokumen.`);
    } else {
      setTimeout(() => {
        editorTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
      flashNotice(`Mode Edit Cepat aktif untuk "${session.title}" — ubah bagian yang diperlukan lalu klik Buat Soal.`);
    }
  };

  const handleDeleteHistorySession = (id: string) => {
    setHistorySessions((prev) => prev.filter((s) => s.id !== id));
    if (activeHistoryId === id) setActiveHistoryId('');
    flashNotice('Sesi histori dihapus.');
  };

  const handleOpenShareModal = (override?: {
    configSnapshot: ExamGeneratorConfig;
    generatedOutput: string;
  }) => {
    const targetCfg = override?.configSnapshot || config;
    const targetPrompt = override ? buildFullExamPrompt(targetCfg) : fullPrompt;
    const targetOut = override?.generatedOutput ?? generatedOutput;
    setSharePayload({
      createdAt: Date.now(),
      title: targetCfg.topic || targetCfg.subject,
      sharedBy: targetCfg.teacherName || presetTeacherName || 'Guru Pengajar',
      schoolName: targetCfg.schoolName || presetSchoolName || '',
      subject: targetCfg.subject,
      gradeLabel: targetCfg.gradeLabel,
      assessmentType: targetCfg.assessmentType,
      configSnapshot: sanitizeConfigForPersistence(targetCfg),
      fullPrompt: targetPrompt,
      generatedOutput: targetOut,
    });
    setShareUrl('');
    setShareCopied('');
    setShowShareModal(true);
  };

  const handleCreateUniqueShareLink = async () => {
    if (!sharePayload) return;
    setIsCreatingShareLink(true);
    try {
      const res = await fetch('/api/exam-shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sharePayload),
      });
      if (!res.ok) throw new Error('Gagal membuat tautan');
      const data = await res.json();
      const url = new URL(window.location.href);
      url.search = `?examShare=${encodeURIComponent(data.id)}`;
      setShareUrl(url.toString());
      flashNotice('Tautan kolaborasi unik berhasil dibuat!');
    } catch {
      flashNotice('Gagal terhubung ke server untuk membuat tautan unik. Gunakan Ekspor Paket Kolaborasi (.json).');
    } finally {
      setIsCreatingShareLink(false);
    }
  };

  const handleExportCollaborationJson = () => {
    const pkg = sharePayload || {
      createdAt: Date.now(),
      title: config.topic || config.subject,
      sharedBy: config.teacherName || 'Guru',
      schoolName: config.schoolName || '',
      subject: config.subject,
      gradeLabel: config.gradeLabel,
      assessmentType: config.assessmentType,
      configSnapshot: sanitizeConfigForPersistence(config),
      fullPrompt,
      generatedOutput,
    };
    const bundle = {
      schemaVersion: 1,
      app: 'MediaAjar-Kolaborasi-Guru',
      ...pkg,
      kisiKisiPreview: structuredPreviewQuestions.map((q) => ({
        no: q.number,
        bentuk: q.typeLabel,
        level: q.level,
        kesulitan: q.difficultyLabel,
        indikator: `Menganalisis & menyelesaikan indikator #${q.number} materi ${pkg.configSnapshot.topic}`,
        visual: q.visualLabel,
      })),
      kunciJawabanPreview: structuredPreviewQuestions.map((q) => ({
        no: q.number,
        bentuk: q.typeLabel,
        kunci: q.answerKey,
        pembahasan: q.explanation,
      })),
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Kolaborasi-Soal-${pkg.subject.replace(/[^a-z0-9]/gi, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashNotice('File Paket Kolaborasi (.json) berisi Prompt, Kisi-Kisi & Kunci Jawaban berhasil diunduh!');
  };

  const handleImportCollaborationJson = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed.configSnapshot) {
        flashNotice('Format file kolaborasi tidak dikenali.');
        return;
      }
      setTopicMode('manual');
      setObjectiveMode('manual');
      const mergedCfg: ExamGeneratorConfig = {
        ...DEFAULT_EXAM_CONFIG,
        ...parsed.configSnapshot,
        kopSoal: {
          ...DEFAULT_EXAM_CONFIG.kopSoal,
          ...(parsed.configSnapshot.kopSoal || {}),
          logoDataUrl: parsed.configSnapshot.kopSoal?.logoDataUrl || config.kopSoal.logoDataUrl,
          secondaryLogoDataUrl:
            parsed.configSnapshot.kopSoal?.secondaryLogoDataUrl ||
            config.kopSoal.secondaryLogoDataUrl,
        },
      };
      setConfig(mergedCfg);
      setGeneratedOutput(parsed.generatedOutput || '');
      saveSessionToHistory(mergedCfg, parsed.generatedOutput || '');
      setOutputTab('kisi');
      flashNotice(`Paket kolaborasi "${parsed.title || file.name}" berhasil diimpor!`);
    } catch {
      flashNotice('Gagal membaca file kolaborasi (.json).');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportCollaborationTeacherPackWord = () => {
    const pkgCfg = sharePayload?.configSnapshot || config;
    if (!generatedOutput) {
      exportStructuredExamToWordDoc(
        `Paket-Kolaborasi-Guru-${pkgCfg.subject}-${pkgCfg.gradeLabel}`,
        {
          ...structuredExportPayload,
          includeKisiKisi: true,
          includeAnswerKey: true,
          metadata: {
            ...structuredExportPayload.metadata,
            title: `PAKET KOLABORASI GURU (NASKAH, KISI-KISI & KUNCI JAWABAN) - ${pkgCfg.subject}`,
            categoryTitle: pkgCfg.schoolName || 'Kolaborasi Guru KKG/MGMP',
          },
        }
      );
    } else {
      const syncedMd = buildSynchronizedWordbookMarkdown();
      exportToWordDoc(`Paket-Kolaborasi-Guru-${pkgCfg.subject}-${pkgCfg.gradeLabel}`, syncedMd, {
        title: `PAKET KOLABORASI GURU (KISI-KISI & KUNCI JAWABAN) - ${pkgCfg.subject}`,
        topic: pkgCfg.topic,
        subject: pkgCfg.subject,
        gradeClass: pkgCfg.gradeLabel,
        categoryTitle: pkgCfg.schoolName || 'Kolaborasi Guru KKG/MGMP',
        targetAI: pkgCfg.targetAI,
        fontFamily: documentFont,
        kopSoal: {
          ...pkgCfg.kopSoal,
          schoolName: pkgCfg.schoolName,
          teacherName: pkgCfg.teacherName,
        },
        customQuestionImages,
      });
    }
    flashNotice('Paket Guru (Naskah, Kunci Jawaban & Kisi-Kisi .doc) siap diunduh!');
  };

  const handleAddCustomQuestion = () => {
    if (!newQStem.trim()) {
      flashNotice('Tuliskan teks pertanyaan soal terlebih dahulu.');
      return;
    }
    const added: CustomExamQuestion = {
      id: `cq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      typeLabel: newQType,
      level: newQLevel,
      difficultyLabel: newQDiff,
      stem: newQStem.trim(),
      optionsText: newQOptions.trim(),
      answerKey: newQAnswer.trim() || 'Sesuai rubrik guru',
      scoreWeight: Math.max(1, Math.min(30, newQWeight || 2)),
      explanation: newQExplanation.trim(),
    };
    setCustomQuestions((prev) => [...prev, added]);
    setNewQStem('');
    setNewQExplanation('');
    flashNotice(
      `Soal baru ditambahkan! Total soal sekarang ${totalQuestionCount + 1} dengan penomoran otomatis 1–${totalQuestionCount + 1}.`
    );
  };

  const handleRemoveCustomQuestion = (id: string) => {
    setCustomQuestions((prev) => prev.filter((q) => q.id !== id));
    flashNotice('Soal tambahan dihapus dan nomor urut soal diperbarui otomatis.');
  };

  const handleShuffleQuestions = () => {
    setShuffleSeed((prev) => prev + 1);
    flashNotice(
      `Urutan ${totalQuestionCount} soal diacak dengan penomoran otomatis tetap berurutan 1–${totalQuestionCount}!`
    );
  };

  const handleResetQuestionOrder = () => {
    setShuffleSeed(0);
    flashNotice('Urutan soal dikembalikan ke susunan standar per bentuk soal (1–N).');
  };

  const handleGenerateExamNow = async () => {
    if (totalQuestionCount <= 0) {
      flashNotice('Minimal pilih 1 butir soal pada salah satu tipe soal.');
      return;
    }

    setIsGenerating(true);
    setGeneratedOutput('');
    setOutputTab('result');

    setTimeout(() => {
      outputSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);

    const modelName =
      AI_MODELS_LIST.find((m) => m.id === config.targetAI)?.name || 'Claude AI';
    const systemInstruction = `Kamu adalah ${modelName}, pakar asesmen Kurikulum Merdeka, TKA, ANBK, dan Madrasah Indonesia. Susunlah naskah soal lengkap dengan Kisi-Kisi, Stimulus Visual/Gambar, Kunci Jawaban merata & Pembahasan Langkah Demi Langkah, serta Rubrik Penskoran.`;

    let finalAccumulated = '';

    try {
      const response = await fetch('/api/gemini/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: fullPrompt,
          systemInstruction,
        }),
      });

      if (!response.ok || !response.body) {
        const singleRes = await fetch('/api/gemini/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: fullPrompt, systemInstruction }),
        });
        const data = await singleRes.json();
        finalAccumulated = data.text || '';
        setGeneratedOutput(finalAccumulated);
        saveSessionToHistory(config, finalAccumulated);
        setIsGenerating(false);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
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
          const payload = trimmed.replace(/^data:\s*/, '');
          if (payload === '[DONE]') break;
          try {
            const parsed = JSON.parse(payload);
            if (parsed.text) {
              finalAccumulated += parsed.text;
              setGeneratedOutput(finalAccumulated);
            }
          } catch {}
        }
      }
      saveSessionToHistory(config, finalAccumulated);
    } catch {
      flashNotice('Terjadi kendala koneksi, mencoba mode ringkas...');
      saveSessionToHistory(config, finalAccumulated);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleOpenInSelectedAI = () => {
    navigator.clipboard.writeText(fullPrompt);
    const chosen = AI_MODELS_LIST.find((m) => m.id === config.targetAI) || AI_MODELS_LIST[3];
    const anchor = document.createElement('a');
    anchor.href = chosen.url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.click();
    flashNotice(`Prompt tersalin ke clipboard dan membuka ${chosen.name}!`);
  };

  // Build dynamic structured preview items with rich stems, data tables & thorough explanations
  const structuredPreviewQuestions = useMemo(() => {
    const list: ExamQuestionPreviewItem[] = [];

    const buckets: { label: string; code: string; count: number; scoreWeight: number }[] = [
      { label: 'Pilihan Ganda', code: 'PG', count: config.questionCounts.pg, scoreWeight: 2 },
      { label: 'Isian Singkat', code: 'IS', count: config.questionCounts.isian, scoreWeight: 3 },
      { label: 'Essay / Uraian', code: 'UR', count: config.questionCounts.essay, scoreWeight: 10 },
      { label: 'PG Kompleks', code: 'PGK', count: config.questionCounts.pgKompleks, scoreWeight: 4 },
      { label: 'Benar / Salah', code: 'BS', count: config.questionCounts.benarSalah, scoreWeight: 2 },
      { label: 'Menjodohkan', code: 'JD', count: config.questionCounts.menjodohkan, scoreWeight: 6 },
      { label: 'Urutan', code: 'UT', count: config.questionCounts.urutan, scoreWeight: 4 },
      { label: 'Isi Tabel', code: 'TB', count: config.questionCounts.isiTabel, scoreWeight: 6 },
      { label: 'Sebab-Akibat', code: 'SA', count: config.questionCounts.sebabAkibat, scoreWeight: 4 },
    ];

    const letters =
      config.pgOptionsCount === 3
        ? ['A', 'B', 'C']
        : config.pgOptionsCount === 4
        ? ['A', 'B', 'C', 'D']
        : ['A', 'B', 'C', 'D', 'E'];

    const cogList = config.cognitiveLevels.length ? config.cognitiveLevels : ['C2', 'C3', 'C4'];
    const totalVisualRequested =
      config.visualCounts.ilustrasi +
      config.visualCounts.diagram +
      config.visualCounts.petaKonsep;

    const cleanTopic = config.topic.replace(/\([^)]*\)/g, '').trim() || config.subject;

    // Prioritize selected PDF chapter context when PDF mode is active
    const activeChapterObj =
      config.referenceMode === 'pdf' && pdfAnalysis && pdfAnalysis.selectedChapter !== 'ALL'
        ? pdfAnalysis.chapters.find((ch) => ch.title === pdfAnalysis.selectedChapter)
        : undefined;

    const effectiveRefSource = activeChapterObj
      ? `${activeChapterObj.summary} ${(activeChapterObj.keyPoints || []).join('. ')}`
      : config.referenceText || '';

    const refSentences = effectiveRefSource
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 22);

    const pdfPool =
      config.referenceMode === 'pdf' && pdfAnalysis && pdfAnalysis.questions.length > 0
        ? pdfAnalysis.selectedChapter === 'ALL'
          ? pdfAnalysis.questions
          : pdfAnalysis.questions.filter(
              (pq) =>
                !pq.chapterTitle ||
                pq.chapterTitle.toLowerCase() === pdfAnalysis.selectedChapter.toLowerCase()
            )
        : [];
    const effectivePdfPool =
      pdfPool.length > 0
        ? pdfPool
        : config.referenceMode === 'pdf' && pdfAnalysis
        ? pdfAnalysis.questions
        : [];
    const usedPdfIndices = new Set<number>();

    const focusAngles = [
      `konsep inti dan unsur pembentuk ${cleanTopic}`,
      `mekanisme proses serta hubungan antarbagian pada ${cleanTopic}`,
      `analisis data pengamatan dan perbandingan sifat ${cleanTopic}`,
      `penerapan nyata ${cleanTopic} dalam kehidupan sehari-hari`,
      `evaluasi dampak dan pemecahan masalah berbasis ${cleanTopic}`,
    ];

    const pgStemTemplates = [
      (q: string, angle: string, visCue: string) =>
        `${visCue}${q ? `Cermati informasi berikut: "${q}" ` : ''}Berdasarkan pengamatan mengenai ${angle}, simpulan yang paling tepat untuk materi "${cleanTopic}" adalah ....`,
      (q: string, angle: string, visCue: string) =>
        `${visCue}${q ? `Diketahui konteks: "${q}" ` : ''}Dalam kajian ${config.subject} (${config.gradeLabel}), faktor kunci yang paling menentukan keberhasilan ${angle} adalah ....`,
      (q: string, angle: string, visCue: string) =>
        `${visCue}${q ? `Perhatikan kasus: "${q}" ` : ''}Apabila salah satu komponen pendukung dalam ${angle} mengalami gangguan, dampak paling logis terhadap sistem "${cleanTopic}" adalah ....`,
      (q: string, angle: string, visCue: string) =>
        `${visCue}Perhatikan data perbandingan pada materi "${cleanTopic}" terkait ${angle}! Pernyataan analitis yang paling sesuai dengan fakta pengamatan adalah ....`,
    ];

    let qNo = 1;
    let pgIdx = 0;
    const total = Math.max(totalQuestionCount, 1);

    for (const b of buckets) {
      for (let i = 0; i < b.count; i++) {
        const pct = (qNo / total) * 100;
        const difficultyLabel =
          pct <= config.difficulty.mudah
            ? 'Mudah'
            : pct <= config.difficulty.mudah + config.difficulty.sedang
            ? 'Sedang'
            : 'Sulit';
        const cog = cogList[(qNo - 1) % cogList.length];
        const angle = focusAngles[(qNo - 1) % focusAngles.length];
        const refQuote = refSentences.length > 0 ? refSentences[(qNo - 1) % refSentences.length] : '';

        let visualRole: ExamVisualRole | null = null;
        if (config.includeDynamicImages) {
          if (qNo <= config.visualCounts.ilustrasi) {
            visualRole = 'ilustrasi';
          } else if (qNo <= config.visualCounts.ilustrasi + config.visualCounts.diagram) {
            visualRole = 'diagram';
          } else if (qNo <= totalVisualRequested) {
            visualRole = 'petaKonsep';
          }
        }

        const visualLabel = visualRole
          ? `${getVisualRoleTitle(visualRole)} (${activeDesignStyle.label})`
          : 'Teks / Non-Visual';
        const imagePrompt = visualRole
          ? buildStyledImagePrompt(
              config.imageDesignStyle,
              visualRole,
              qNo,
              config.subject,
              config.topic,
              config.gradeLabel
            )
          : '';

        // Match PDF-generated question first if available
        let matchedPdfIdx = -1;
        if (effectivePdfPool.length > 0) {
          matchedPdfIdx = effectivePdfPool.findIndex(
            (pq, idx) => !usedPdfIndices.has(idx) && pq.typeLabel === b.label
          );
          if (matchedPdfIdx === -1 && (b.label === 'Pilihan Ganda' || b.label === 'Isian Singkat' || b.label === 'Essay / Uraian' || b.label === 'Benar / Salah')) {
            matchedPdfIdx = effectivePdfPool.findIndex((_pq, idx) => !usedPdfIndices.has(idx));
          }
        }

        if (matchedPdfIdx !== -1) {
          usedPdfIndices.add(matchedPdfIdx);
          const pq = effectivePdfPool[matchedPdfIdx];
          const normalizedOptions =
            b.label === 'Pilihan Ganda' || b.label === 'PG Kompleks'
              ? (pq.options && pq.options.length > 0
                  ? pq.options.slice(0, letters.length)
                  : letters.map((ltr, idx) => `${ltr}. Opsi ${idx + 1} terkait ${pq.coreConcept || cleanTopic}`))
              : undefined;
          const stepList =
            Array.isArray(pq.stepAnalysis) && pq.stepAnalysis.length > 0
              ? pq.stepAnalysis
              : [`Analisis isi materi ${pq.chapterTitle || cleanTopic} dari dokumen PDF.`];
          const pdfExplanation = `${pq.coreConcept} Langkah: ${stepList.join(' → ')} (${pq.distractorNotes || ''})`;

          list.push({
            number: qNo,
            typeLabel: b.label,
            sectionCode: b.code,
            level: pq.level || cog,
            difficultyLabel: pq.difficultyLabel || difficultyLabel,
            visualRole,
            visualLabel,
            imagePrompt,
            indicator: pq.indicator || `Menganalisis materi ${pq.chapterTitle || cleanTopic}`,
            stem: pq.stem,
            options: normalizedOptions,
            answerKey: pq.answerKey || 'A',
            scoreWeight: b.scoreWeight,
            coreConcept: pq.coreConcept || `Konsep inti ${cleanTopic}`,
            stepAnalysis: stepList,
            distractorNotes: pq.distractorNotes || 'Sesuai dokumen PDF referensi.',
            explanation: pdfExplanation,
            chapterTitle: pq.chapterTitle || activeChapterObj?.title,
          });
          qNo++;
          continue;
        }

        const isArab = config.language === 'arab';
        const visualCueText = visualRole
          ? `Perhatikan ${getVisualRoleTitle(visualRole).toLowerCase()} berikut! `
          : '';

        let stem = '';
        let dataTable: { headers: string[]; rows: string[][] } | undefined;
        let options: string[] | undefined;
        let answerKey = 'Sesuai rubrik konsep inti';
        let coreConcept = `Penguasaan konsep ${angle} pada materi "${cleanTopic}".`;
        let stepAnalysis: string[] = [
          `Identifikasi informasi penting dan kata kunci pada stimulus soal nomor ${qNo}.`,
          `Hubungkan konteks "${cleanTopic}" dengan prinsip utama ${config.subject} (${cog}).`,
          `Verifikasi kesesuaian jawaban terhadap Tujuan Pembelajaran yang diujikan.`,
        ];
        let distractorNotes = `Opsi pengecoh lainnya mengandung kekeliruan logika sebab-akibat atau simpulan parsial.`;
        let indicator = `Menganalisis ${angle} pada materi ${cleanTopic} (${cog})`;

        if (b.label === 'Pilihan Ganda') {
          const correctPos = config.balanceAnswerKey ? pgIdx % letters.length : 0;
          pgIdx++;
          const distractorBank = [
            `Menukar posisi fungsi penyebab dan akibat dalam mekanisme ${cleanTopic}.`,
            `Mengabaikan peran komponen utama saat kondisi lingkungan berubah.`,
            `Kesimpulan sebagian yang belum memenuhi kaidah umum ${config.subject}.`,
            `Pernyataan bertolak belakang dengan data pengamatan pada ${angle}.`,
          ];
          let dIdx = 0;
          options = letters.map((ltr, idx) => {
            if (idx === correctPos) {
              return isArab
                ? `${ltr}. التحليل الصحيح لمفهوم "${cleanTopic}" وفق قواعد ${config.subject}`
                : `${ltr}. Keterkaitan langsung komponen utama "${cleanTopic}" yang bekerja sistematis dan terbukti sesuai prinsip ${config.subject}.`;
            }
            const dText = distractorBank[dIdx % distractorBank.length];
            dIdx++;
            return isArab ? `${ltr}. خيار تمويهي غير دقيق لموضوع "${cleanTopic}"` : `${ltr}. ${dText}`;
          });
          if (visualRole === 'diagram' && i % 2 === 1) {
            dataTable = {
              headers: ['Komponen / Tahap', 'Hasil Pengamatan', 'Keterangan'],
              rows: [
                [`Unsur Utama A (${cleanTopic})`, 'Tinggi / Optimal', 'Berperan langsung'],
                ['Unsur Pendukung B', 'Sedang / Stabil', 'Menjaga keseimbangan'],
                ['Variabel Pembanding C', 'Rendah / Terbatas', 'Dampak tidak langsung'],
              ],
            };
          }
          stem = isArab
            ? `اقرأ النص التالي حول "${cleanTopic}" (${cog})، ثم اختر الإجابة الصحيحة!`
            : pgStemTemplates[i % pgStemTemplates.length](refQuote, angle, visualCueText);
          answerKey = letters[correctPos];
          const wrongLetters = letters.filter((l) => l !== answerKey).join(', ');
          stepAnalysis = [
            `Cermati fokus pertanyaan pada ${angle} di nomor ${qNo}.`,
            `Eliminasi pernyataan yang menukar fungsi variabel atau bertentangan dengan hukum ${config.subject}.`,
            `Opsi ${answerKey} merangkum hubungan paling akurat antara prinsip "${cleanTopic}" dan bukti pengamatan.`,
          ];
          distractorNotes = `Opsi ${wrongLetters} kurang tepat karena memuat penukaran sebab-akibat, klaim parsial, atau pengabaian variabel kunci.`;
        } else if (b.label === 'Isian Singkat') {
          indicator = `Menentukan istilah atau komponen kunci ${angle}`;
          stem = isArab
            ? `أكمل الفراغ التالي: المفهوم الأساسي في موضوع "${cleanTopic}" يسمى ..................`
            : `${visualCueText}${refQuote ? `Merujuk keterangan "${refQuote}", ` : ''}Istilah atau komponen kunci yang berperan penting menggerakkan ${angle} pada materi "${cleanTopic}" disebut ..................`;
          answerKey = isArab ? 'المفهوم الأساسي' : `Unsur/Prinsip Inti ${cleanTopic}`;
          coreConcept = `Penguasaan istilah baku dan fungsi komponen utama pada "${cleanTopic}".`;
          stepAnalysis = [
            `Baca petunjuk fungsi yang diminta pada kalimat rumpang.`,
            `Tentukan istilah ilmiah ${config.subject} yang paling tepat dan ringkas.`,
          ];
          distractorNotes = `Skor penuh (${b.scoreWeight}) jika istilah tepat & baku; skor sebagian jika menggunakan padanan makna yang benar.`;
        } else if (b.label === 'Essay / Uraian') {
          indicator = `Menjelaskan proses dan penerapan ${angle} secara argumentatif`;
          stem = isArab
            ? `اشرح بأسلوبك أهمية موضوع "${cleanTopic}" مع ذكر مثالين من الحياة اليومية!`
            : `${visualCueText}${refQuote ? `Cermati konteks: "${refQuote}" ` : ''}Jelaskan secara runtut mekanisme kerja ${angle} pada materi "${cleanTopic}", uraikan dua faktor penentunya, dan tuliskan contoh penerapannya di kehidupan sehari-hari!`;
          answerKey = `Uraian Analitis (Maks ${b.scoreWeight} Poin)`;
          coreConcept = `Penjelasan argumentatif, keterkaitan sebab-akibat, dan contoh nyata "${cleanTopic}".`;
          stepAnalysis = [
            `Definisi/konsep pokok "${cleanTopic}" dijabarkan dengan benar (bobot 3 poin).`,
            `Menjelaskan alur mekanisme & 2 faktor penentu secara logis (bobot 4 poin).`,
            `Menyertakan contoh konkret yang relevan dengan ${config.gradeLabel} (bobot 3 poin).`,
          ];
          distractorNotes = `Rubrik Uraian: 9–10 = Lengkap & analitis; 6–8 = Tepat namun kurang contoh; 1–5 = Penjelasan belum runtut.`;
        } else if (b.label === 'PG Kompleks') {
          const posA = letters[pgIdx % letters.length];
          const posB = letters[(pgIdx + 1) % letters.length];
          pgIdx++;
          indicator = `Memverifikasi pernyataan majemuk yang benar tentang ${angle}`;
          stem = `${visualCueText}Pilihlah lebih dari satu pernyataan yang BENAR terkait ${angle} pada materi "${cleanTopic}"!`;
          options = letters.map((ltr, idx) => {
            if (ltr === posA) return `${ltr}. Komponen utama "${cleanTopic}" saling mendukung menjaga keseimbangan proses.`;
            if (ltr === posB) return `${ltr}. Perubahan variabel inti berdampak langsung pada hasil pengamatan ${config.subject}.`;
            return `${ltr}. Proses ${cleanTopic} tetap identik meskipun unsur utamanya dihilangkan (${idx + 1}).`;
          });
          answerKey = `${posA} & ${posB}`;
          stepAnalysis = [
            `Uji kebenaran setiap pernyataan satu per satu secara mandiri.`,
            `Pernyataan ${posA} dan ${posB} memenuhi kaidah ilmiah ${config.subject}.`,
          ];
          distractorNotes = `Pernyataan pengecoh keliru karena mengabaikan syarat mutlak berjalannya proses "${cleanTopic}".`;
        } else if (b.label === 'Benar / Salah') {
          const isTrue = qNo % 2 === 1;
          indicator = `Mengevaluasi kebenaran pernyataan tentang ${angle}`;
          stem = `${visualCueText}Tentukan status pernyataan berikut (Benar / Salah): "Dalam materi ${cleanTopic}, konsep dasar dan bukti penerapannya ${isTrue ? 'memiliki keterkaitan kausalitas yang saling menguatkan' : 'tidak saling berhubungan dan dapat diabaikan satu sama lain'}."`;
          answerKey = isTrue ? 'Benar' : 'Salah';
          stepAnalysis = [
            `Perhatikan klausa penentu kebenaran pada kalimat pernyataan.`,
            `Bandingkan dengan prinsip dasar "${cleanTopic}" pada ${config.subject}.`,
          ];
          distractorNotes = `Kesalahan sering terjadi jika siswa tergesa-gesa melewati kata negasi ("tidak saling").`;
        } else if (b.label === 'Menjodohkan') {
          indicator = `Memasangkan konsep, indikator, dan contoh pada ${angle}`;
          stem = `${visualCueText}Pasangkan Premis (Kolom Kiri) dengan Respon yang tepat (Kolom Kanan) mengenai "${cleanTopic}":`;
          dataTable = {
            headers: ['Premis (Kolom A)', 'Pilihan Respon (Kolom B)'],
            rows: [
              [`1. Konsep Inti ${cleanTopic}`, 'A. Contoh penerapan nyata sehari-hari'],
              ['2. Indikator Pengamatan', `B. Definisi & aturan baku ${config.subject}`],
              ['3. Aplikasi Kontekstual', `C. Tolok ukur keberhasilan proses ${cleanTopic}`],
            ],
          };
          answerKey = '1–B, 2–C, 3–A';
          stepAnalysis = [
            `Pasangkan konsep abstrak dengan definisinya (1 → B).`,
            `Padankan indikator dengan tolok ukur keberhasilan (2 → C), lalu aplikasi dengan contoh nyata (3 → A).`,
          ];
          distractorNotes = `Setiap pasangan tepat bernilai 2 poin (total maksimal 6 poin).`;
        } else if (b.label === 'Urutan') {
          indicator = `Mengurutkan langkah sistematis ${angle}`;
          stem = `${visualCueText}Urutkan tahapan logis memahami dan menerapkan "${cleanTopic}" dari awal hingga akhir: (1) Evaluasi simpulan akhir · (2) Identifikasi unsur dasar · (3) Analisis hubungan variabel · (4) Penerapan pada studi kasus.`;
          answerKey = '2 → 3 → 4 → 1';
          stepAnalysis = [
            `Langkah awal selalu dimulai dari identifikasi unsur dasar (2).`,
            `Dilanjutkan analisis variabel (3), penerapan kasus (4), dan ditutup evaluasi (1).`,
          ];
          distractorNotes = `Tahap evaluasi (1) tidak boleh mendahului tahap analisis dan penerapan.`;
        } else if (b.label === 'Isi Tabel') {
          indicator = `Melengkapi matriks analisis aspek ${angle}`;
          stem = `${visualCueText}Lengkapilah kolom kosong pada tabel pengamatan "${cleanTopic}" di bawah ini dengan tepat!`;
          dataTable = {
            headers: ['Aspek Pengamatan', 'Fungsi / Prinsip Utama', 'Contoh Konkret'],
            rows: [
              [`Komponen Pokok ${cleanTopic}`, '....................', '....................'],
              ['Faktor Pengaruh Lingkungan', '....................', '....................'],
            ],
          };
          answerKey = 'Kelengkapan 4 Sel Tabel (Maks 6 Poin)';
          stepAnalysis = [
            `Isi kolom Fungsi dengan definisi singkat sesuai konsep "${cleanTopic}".`,
            `Isi kolom Contoh dengan fenomena nyata yang teramati di sekitar peserta didik.`,
          ];
          distractorNotes = `Setiap sel yang terisi akurat & selaras topik mendapat 1,5 poin.`;
        } else {
          // Sebab-Akibat
          indicator = `Menganalisis hubungan kausalitas (sebab-akibat) ${angle}`;
          stem = `${visualCueText}PERNYATAAN: Penguasaan ${angle} pada materi "${cleanTopic}" meningkatkan ketepatan siswa menyelesaikan soal penalaran. SEBAB: Materi "${cleanTopic}" melatih kemampuan menghubungkan bukti pengamatan dengan prinsip ilmiah ${config.subject}.`;
          options = [
            'A. Pernyataan benar, alasan benar, keduanya menunjukkan hubungan sebab-akibat',
            'B. Pernyataan benar, alasan benar, tetapi tidak ada hubungan sebab-akibat',
            'C. Pernyataan benar dan alasan salah',
            'D. Pernyataan salah dan alasan benar',
          ].slice(0, letters.length);
          answerKey = 'A';
          stepAnalysis = [
            `Uji kebenaran kalimat Pernyataan → bernilai BENAR.`,
            `Uji kebenaran kalimat Alasan (Sebab) → bernilai BENAR.`,
            `Hubungkan dengan kata "KARENA" → terbukti memiliki hubungan kausalitas langsung (A).`,
          ];
          distractorNotes = `Opsi B salah karena ada hubungan sebab-akibat langsung antara kedua kalimat.`;
        }

        const explanation = `${coreConcept} Langkah: ${stepAnalysis.join(' → ')} (${distractorNotes})`;

        list.push({
          number: qNo,
          typeLabel: b.label,
          sectionCode: b.code,
          level: cog,
          difficultyLabel,
          visualRole,
          visualLabel,
          imagePrompt,
          indicator,
          stem,
          dataTable,
          options,
          answerKey,
          scoreWeight: b.scoreWeight,
          coreConcept,
          stepAnalysis,
          distractorNotes,
          explanation,
          chapterTitle: activeChapterObj?.title,
        });
        qNo++;
      }
    }

    const customTypeCodeMap: Record<string, string> = {
      'Pilihan Ganda': 'PG',
      'Isian Singkat': 'IS',
      'Essay / Uraian': 'UR',
      'PG Kompleks': 'PGK',
      'Benar / Salah': 'BS',
      Menjodohkan: 'JD',
      Urutan: 'UT',
      'Isi Tabel': 'TB',
      'Sebab-Akibat': 'SA',
    };

    const mappedCustom = customQuestions.map((cq, cIdx) => {
      const hasOptions =
        cq.typeLabel === 'Pilihan Ganda' ||
        cq.typeLabel === 'PG Kompleks' ||
        cq.typeLabel === 'Sebab-Akibat';
      const parsedOptions = hasOptions
        ? cq.optionsText
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
        : undefined;
      const coreConcept =
        cq.explanation ||
        `Penguasaan konsep tambahan guru pada materi "${cleanTopic}" (${cq.level}).`;
      const stepAnalysis = [
        `Cermati stimulus dan pokok pertanyaan (${cq.typeLabel} · ${cq.level}).`,
        `Cocokkan dengan konsep "${cleanTopic}" sesuai kunci: ${cq.answerKey}.`,
      ];
      const distractorNotes = `Soal tambahan guru (bobot ${cq.scoreWeight} poin).`;
      return {
        number: list.length + cIdx + 1,
        typeLabel: cq.typeLabel,
        sectionCode: customTypeCodeMap[cq.typeLabel] || 'PG',
        level: cq.level,
        difficultyLabel: cq.difficultyLabel,
        visualRole: null as ExamVisualRole | null,
        visualLabel: 'Teks / Soal Tambahan Guru',
        imagePrompt: '',
        indicator: `Menyelesaikan soal ${cq.typeLabel} materi ${cleanTopic} (${cq.level})`,
        stem: cq.stem,
        dataTable: undefined as { headers: string[]; rows: string[][] } | undefined,
        options: parsedOptions && parsedOptions.length > 0 ? parsedOptions : undefined,
        answerKey: cq.answerKey,
        scoreWeight: cq.scoreWeight,
        coreConcept,
        stepAnalysis,
        distractorNotes,
        explanation: `${coreConcept} (${distractorNotes})`,
        chapterTitle: cq.chapterTitle,
      };
    });

    const combined = [...list, ...mappedCustom];

    if (shuffleSeed > 0 && combined.length > 1) {
      let s = (shuffleSeed * 2654435761 + 1013904223) >>> 0;
      const nextRand = () => {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        return s / 4294967296;
      };
      for (let i = combined.length - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        const tmp = combined[i];
        combined[i] = combined[j];
        combined[j] = tmp;
      }
    }

    // Automatic sequential numbering 1..N guaranteed after shuffle or manual additions
    return combined.map((item, idx) => ({
      ...item,
      number: idx + 1,
    }));
  }, [config, totalQuestionCount, activeDesignStyle.label, customQuestions, shuffleSeed, pdfAnalysis]);

  const naskahSectionRomanMap = useMemo(() => {
    const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
    const map = new Map<string, string>();
    let idx = 0;
    for (const q of structuredPreviewQuestions) {
      if (!map.has(q.typeLabel)) {
        map.set(q.typeLabel, romanNumerals[idx % romanNumerals.length]);
        idx++;
      }
    }
    return map;
  }, [structuredPreviewQuestions]);

  const totalMaxScore = useMemo(
    () => structuredPreviewQuestions.reduce((acc, q) => acc + q.scoreWeight, 0),
    [structuredPreviewQuestions]
  );

  const illustratedSheetPrompts: IllustratedSheetPromptItem[] = useMemo(
    () => buildIllustratedSheetPrompts(config),
    [config]
  );

  // Multi-page pagination (Otomatis sesuai ukuran kertas A4/Legal/Folio & panjang soal, atau Pilih Manual jumlah lembar)
  const naskahPages = useMemo(() => {
    type QItem = (typeof structuredPreviewQuestions)[number];
    if (structuredPreviewQuestions.length === 0) return [] as QItem[][];

    const getWeight = (q: QItem) => {
      let w = 0.85;
      const stemLen = q.stem ? q.stem.length : 0;
      if (stemLen > 120) {
        w += Math.min(1.4, (stemLen - 120) / 160);
      }
      if (q.options && q.options.length > 0) {
        const optsChars = q.options.reduce((sum, o) => sum + o.length, 0);
        w += 0.35 + Math.min(1.2, optsChars / 240);
      }
      if (q.visualRole || customQuestionImages[q.number]) {
        w += 1.65;
      }
      if (q.dataTable) {
        w += 0.9 + Math.min(1.0, (q.dataTable.rows?.length || 2) * 0.3);
      }
      if (q.typeLabel === 'Essay / Uraian') w += 0.7;
      else if (q.typeLabel === 'Menjodohkan' || q.typeLabel === 'Isi Tabel') w += 0.5;
      else if (q.typeLabel === 'Isian Singkat' || q.typeLabel === 'Benar / Salah') w -= 0.15;

      return Math.max(0.75, w);
    };

    return splitItemsIntoExamSheets(structuredPreviewQuestions, getWeight, {
      paperSize: config.paperSize,
      sheetCountMode: config.sheetCountMode,
      manualSheetCount: config.manualSheetCount,
      sheetLayoutMode: config.sheetLayoutMode,
      includeKisiOnFirstPage: config.includeKisiKisi,
    });
  }, [
    structuredPreviewQuestions,
    config.paperSize,
    config.sheetCountMode,
    config.manualSheetCount,
    config.sheetLayoutMode,
    config.includeKisiKisi,
    customQuestionImages,
  ]);

  // Automatic Multi-Page A4 Pagination for Kisi-Kisi
  const kisiPages = useMemo(() => {
    type QItem = (typeof structuredPreviewQuestions)[number];
    const pages: QItem[][] = [];
    const items = structuredPreviewQuestions;
    if (items.length <= 12) {
      pages.push(items);
    } else {
      pages.push(items.slice(0, 12));
      for (let i = 12; i < items.length; i += 16) {
        pages.push(items.slice(i, i + 16));
      }
    }
    return pages;
  }, [structuredPreviewQuestions]);

  // Automatic Multi-Page A4 Pagination for Kunci Jawaban & Pembahasan Detail
  const kunciPages = useMemo(() => {
    type QItem = (typeof structuredPreviewQuestions)[number];
    const pages: QItem[][] = [];
    const items = structuredPreviewQuestions;
    if (items.length <= 6) {
      pages.push(items);
    } else {
      pages.push(items.slice(0, 5));
      for (let i = 5; i < items.length; i += 6) {
        pages.push(items.slice(i, i + 6));
      }
    }
    return pages;
  }, [structuredPreviewQuestions]);

  const structuredExportPayload: StructuredExamExportPayload = useMemo(
    () => ({
      metadata: {
        title: `${config.kopSoal.examHeaderTitle || config.assessmentType} - ${config.subject}`,
        topic: config.topic,
        subject: config.subject,
        gradeClass: config.gradeLabel,
        categoryTitle: config.schoolName || 'Kuis & Soal Evaluasi',
        targetAI: config.targetAI,
        fontFamily: documentFont,
        paperSize: config.paperSize || 'A4',
        kopSoal: {
          ...config.kopSoal,
          schoolName: config.schoolName,
          teacherName: config.teacherName,
        },
        customQuestionImages,
      },
      assessmentType: config.assessmentType,
      learningObjective: config.learningObjective,
      includeKisiKisi: config.includeKisiKisi,
      includeAnswerKey: config.includeAnswerKey,
      includeScoringRubric: config.includeScoringRubric,
      totalMaxScore,
      questions: structuredPreviewQuestions,
    }),
    [config, customQuestionImages, totalMaxScore, structuredPreviewQuestions, documentFont]
  );

  const buildSynchronizedWordbookMarkdown = () => {
    const kisiRows = structuredPreviewQuestions
      .map(
        (q) =>
          `| ${q.number} | ${q.indicator} | ${q.typeLabel} | ${q.level} | ${q.difficultyLabel} | ${q.visualRole ? q.visualLabel : 'Non-Visual'} |`
      )
      .join('\n');

    const soalBody = naskahPages
      .map((pageItems, pIdx) => {
        const pageBanner =
          naskahPages.length > 1
            ? `### LEMBAR ${pIdx + 1} DARI ${naskahPages.length} (Soal No. ${pageItems[0].number}–${pageItems[pageItems.length - 1].number})\n\n`
            : '';
        const itemsMd = pageItems
          .map((q) => {
            const visBlock = q.visualRole
              ? `\n> **[STIMULUS GAMBAR — ${q.visualLabel}]**\n`
              : '';
            const optsBlock = q.options
              ? `\n${q.options.join('\n')}`
              : '\nJawaban: ______________________________';
            return `**${q.number}. [${q.typeLabel} — ${q.level} · ${q.difficultyLabel} · Bobot ${q.scoreWeight}]**${visBlock}\n${q.stem}${optsBlock}`;
          })
          .join('\n\n');
        return `${pageBanner}${itemsMd}`;
      })
      .join('\n\n---PAGEBREAK---\n\n');

    const kunciRows = structuredPreviewQuestions
      .map(
        (q) =>
          `| ${q.number} | ${q.typeLabel} | **${q.answerKey}** | ${q.scoreWeight} | **Konsep:** ${q.coreConcept}<br/>**Analisis:** ${q.stepAnalysis.join(' → ')}<br/>**Catatan:** ${q.distractorNotes} |`
      )
      .join('\n');

    const sheetPromptRows = illustratedSheetPrompts
      .map(
        (sp) =>
          `- **Lembar ${sp.sheetNumber}/${sp.totalSheets} (${sp.questionRangeLabel})**:\n  \`${sp.promptText.replace(/\n+/g, ' ')}\``
      )
      .join('\n\n');

    const promptGambarRows = structuredPreviewQuestions
      .filter((q) => q.visualRole)
      .map((q) => `- **Soal #${q.number} (${q.visualLabel})**:\n  \`${q.imagePrompt.replace(/\n/g, ' ')}\``)
      .join('\n\n');

    return `# ${config.kopSoal.examHeaderTitle || config.assessmentType}\n\n- **Sekolah / Madrasah**: ${config.schoolName || '-'}\n- **Penyusun**: ${config.teacherName || '-'}\n- **Kurikulum**: ${activeCurriculum.descTitle}\n- **Jenjang / Kelas**: ${stageConfig.label} — ${config.gradeLabel}\n- **Mata Pelajaran**: ${config.subject}\n- **Topik / Materi**: ${config.topic}\n\n### Petunjuk Pengerjaan\n1. Berdoalah sebelum mulai mengerjakan soal.\n2. Tulislah identitas diri pada kolom yang tersedia.\n3. Periksa kelengkapan nomor urut soal (1–${totalQuestionCount}) sebelum mengerjakan.\n4. Dahulukan soal yang dianggap mudah dan periksa kembali sebelum dikumpulkan.\n\n## A. Kisi-Kisi Penyusunan Soal\n| No | Indikator Soal | Bentuk Soal | Level | Kesulitan | Stimulus Visual |\n| :-: | :--- | :--- | :-: | :-: | :--- |\n${kisiRows}\n\n---PAGEBREAK---\n\n## B. Naskah Soal SAS Siap Cetak (${totalQuestionCount} Butir · ${naskahPages.length} Lembar ${paperSpec.label})\n\n${soalBody}\n\n---PAGEBREAK---\n\n## C. Kunci Jawaban & Pembahasan Detail Menyeluruh (Halaman Terpisah · Skor Maks: ${totalMaxScore})\n| No | Bentuk Soal | Kunci Jawaban | Bobot | Pembahasan Langkah Demi Langkah |\n| :-: | :--- | :-: | :-: | :--- |\n${kunciRows}\n\n---PAGEBREAK---\n\n## D. Prompt Hasil Jadi Lembar Soal Bergambar ${paperSpec.label} (${illustratedSheetPrompts.length} Lembar)\n\n${sheetPromptRows}${
      promptGambarRows
        ? `\n\n---\n\n## E. Daftar Prompt Gambar Stimulus AI (Gaya: ${activeDesignStyle.label})\n\n${promptGambarRows}`
        : ''
    }`;
  };

  const activeExportElement = () => {
    if (outputTab === 'naskah') return printSheetRef.current;
    if (outputTab === 'kisi') return kisiSheetRef.current;
    if (outputTab === 'kunci') return kunciSheetRef.current;
    if (outputTab === 'kartu') return kartuSheetRef.current;
    if (outputTab === 'ljk') return ljkSheetRef.current;
    if (outputTab === 'result' && generatedOutput && resultDocRef.current) {
      return resultDocRef.current;
    }
    return printSheetRef.current || resultDocRef.current;
  };

  const handleExportExamJson = () => {
    const payload = {
      schema: 'MediaAjar-ExamBank-v1',
      exportedAt: new Date().toISOString(),
      title: `${config.assessmentType} - ${config.subject} (${config.gradeLabel})`,
      config: sanitizeConfigForPersistence(config),
      pdfAnalysis: pdfAnalysis
        ? {
            fileName: pdfAnalysis.fileName,
            documentTitle: pdfAnalysis.documentTitle,
            summaryMarkdown: pdfAnalysis.summaryMarkdown,
            chapters: pdfAnalysis.chapters,
          }
        : null,
      questions: structuredPreviewQuestions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bank-Soal-${config.subject.replace(/[^a-z0-9]/gi, '-')}-${config.gradeLabel.replace(/[^a-z0-9]/gi, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashNotice(`File JSON (${structuredPreviewQuestions.length} soal + kisi-kisi + kunci) berhasil diunduh!`);
  };

  const handleImportExamJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      // Support collaboration json format too
      if (parsed.configSnapshot) {
        setTopicMode('manual');
        setObjectiveMode('manual');
        setConfig((prev) => ({
          ...DEFAULT_EXAM_CONFIG,
          ...parsed.configSnapshot,
          kopSoal: {
            ...DEFAULT_EXAM_CONFIG.kopSoal,
            ...(parsed.configSnapshot.kopSoal || {}),
            logoDataUrl: parsed.configSnapshot.kopSoal?.logoDataUrl || prev.kopSoal.logoDataUrl,
            secondaryLogoDataUrl:
              parsed.configSnapshot.kopSoal?.secondaryLogoDataUrl ||
              prev.kopSoal.secondaryLogoDataUrl,
          },
        }));
        if (parsed.generatedOutput) setGeneratedOutput(parsed.generatedOutput);
        flashNotice(`Paket soal "${parsed.title || file.name}" berhasil diimpor!`);
        return;
      }

      if (parsed.config) {
        setTopicMode('manual');
        setObjectiveMode('manual');
        setConfig((prev) => ({
          ...DEFAULT_EXAM_CONFIG,
          ...parsed.config,
          kopSoal: {
            ...DEFAULT_EXAM_CONFIG.kopSoal,
            ...(parsed.config.kopSoal || {}),
            logoDataUrl: parsed.config.kopSoal?.logoDataUrl || prev.kopSoal.logoDataUrl,
            secondaryLogoDataUrl:
              parsed.config.kopSoal?.secondaryLogoDataUrl || prev.kopSoal.secondaryLogoDataUrl,
          },
        }));
      }

      if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
        const importedQs: CustomExamQuestion[] = parsed.questions.map((q: any, idx: number) => ({
          id: `imp-${Date.now()}-${idx}`,
          typeLabel: q.typeLabel || 'Pilihan Ganda',
          level: q.level || 'C3',
          difficultyLabel:
            q.difficultyLabel === 'Mudah' || q.difficultyLabel === 'Sulit'
              ? q.difficultyLabel
              : 'Sedang',
          stem: String(q.stem || ''),
          optionsText: Array.isArray(q.options) ? q.options.join('\n') : '',
          answerKey: String(q.answerKey || 'A'),
          scoreWeight: Number(q.scoreWeight) || 2,
          explanation: String(q.coreConcept || q.explanation || ''),
          chapterTitle: q.chapterTitle,
        }));
        setCustomQuestions(importedQs);
        // Zero out generator counts when importing exact questions so imported questions appear cleanly 1..N
        setConfig((prev) => ({
          ...prev,
          questionCounts: {
            pg: 0,
            isian: 0,
            essay: 0,
            pgKompleks: 0,
            benarSalah: 0,
            menjodohkan: 0,
            urutan: 0,
            isiTabel: 0,
            sebabAkibat: 0,
          },
        }));
        setOutputTab('naskah');
        flashNotice(`Berhasil mengimpor ${importedQs.length} butir soal dari "${file.name}"!`);
      } else {
        flashNotice('File JSON tidak memuat daftar soal yang valid.');
      }
    } catch {
      flashNotice('Gagal membaca file JSON. Pastikan format file valid.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportCbtPackage = (format: 'json' | 'gift') => {
    setShowExportCbtMenu(false);
    const cleanSubj = config.subject.replace(/[^a-z0-9]/gi, '-');
    if (format === 'json') {
      const cbtData = {
        format: 'CBT-Exam-Package-v1',
        title: `${config.assessmentType} - ${config.subject}`,
        subject: config.subject,
        gradeLabel: config.gradeLabel,
        durationMinutes: parseInt(config.kopSoal.durationText || '90', 10) || 90,
        totalMaxScore,
        items: structuredPreviewQuestions.map((q) => ({
          no: q.number,
          type: q.typeLabel,
          cognitiveLevel: q.level,
          stem: q.stem,
          options: q.options || [],
          answerKey: q.answerKey,
          scoreWeight: q.scoreWeight,
          explanation: q.coreConcept,
        })),
      };
      const blob = new Blob([JSON.stringify(cbtData, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Export-CBT-${cleanSubj}.json`;
      a.click();
      URL.revokeObjectURL(url);
      flashNotice('Paket Export CBT (.json) siap diimpor ke aplikasi CBT!');
      return;
    }

    // Moodle GIFT format (.txt)
    const giftLines = structuredPreviewQuestions.map((q) => {
      const safeStem = q.stem.replace(/([~=#{}:])/g, '\\$1');
      if ((q.typeLabel === 'Pilihan Ganda' || q.typeLabel === 'Sebab-Akibat') && q.options?.length) {
        const keyChar = q.answerKey.trim().charAt(0).toUpperCase();
        const opts = q.options
          .map((opt) => {
            const ltr = opt.trim().charAt(0).toUpperCase();
            const cleanOpt = opt.replace(/^[A-E]\.\s*/i, '').replace(/([~=#{}:])/g, '\\$1');
            return `${ltr === keyChar ? '=' : '~'}${cleanOpt}`;
          })
          .join(' ');
        return `::Soal ${q.number}:: ${safeStem} { ${opts} }`;
      }
      if (q.typeLabel === 'Benar / Salah') {
        const isT = q.answerKey.toLowerCase().includes('benar');
        return `::Soal ${q.number}:: ${safeStem} {${isT ? 'TRUE' : 'FALSE'}}`;
      }
      if (q.typeLabel === 'Isian Singkat') {
        return `::Soal ${q.number}:: ${safeStem} { =${q.answerKey.replace(/([~=#{}:])/g, '\\$1')} }`;
      }
      return `::Soal ${q.number}:: ${safeStem} {}`;
    });

    const blob = new Blob([giftLines.join('\n\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Export-CBT-Moodle-GIFT-${cleanSubj}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    flashNotice('File CBT Moodle GIFT (.txt) berhasil diunduh!');
  };

  const handleExportPdf = async (forceBundle = false) => {
    const selectedPaper = config.paperSize || 'A4';
    if (forceBundle && bundlePrintRef.current) {
      setIsExporting(true);
      try {
        await exportToPdf(
          bundlePrintRef.current,
          `Paket-Lengkap-Soal-Kunci-${config.subject}-${config.gradeLabel}`,
          selectedPaper
        );
        flashNotice(`PDF ${paperSpec.label} (Soal + Kunci Jawaban) siap diunduh & dicetak!`);
      } finally {
        setIsExporting(false);
      }
      return;
    }

    const target = activeExportElement();
    if (!target) {
      setOutputTab('naskah');
      setTimeout(async () => {
        if (!printSheetRef.current) return;
        setIsExporting(true);
        try {
          await exportToPdf(
            printSheetRef.current,
            `Naskah-Soal-${selectedPaper}-${config.subject}-${config.gradeLabel}`,
            selectedPaper
          );
          flashNotice(`File PDF (${paperSpec.label}) siap cetak berhasil diunduh!`);
        } finally {
          setIsExporting(false);
        }
      }, 160);
      return;
    }

    setIsExporting(true);
    try {
      await exportToPdf(
        target,
        `Naskah-Soal-${selectedPaper}-${config.subject}-${config.gradeLabel}`,
        selectedPaper
      );
      flashNotice(`File PDF (${paperSpec.label}) siap cetak berhasil diunduh!`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportWord = () => {
    const selectedPaper = config.paperSize || 'A4';
    if (!generatedOutput) {
      exportStructuredExamToWordDoc(
        `Wordbook-${selectedPaper}-${config.subject}-${config.gradeLabel}`,
        structuredExportPayload
      );
    } else {
      exportToWordDoc(
        `Wordbook-${selectedPaper}-${config.subject}-${config.gradeLabel}`,
        generatedOutput,
        structuredExportPayload.metadata
      );
    }
    flashNotice(
      `Dokumen Word (${paperSpec.label} · ${fontOption.shortName} 12pt · Naskah & Kunci Terpisah) siap diunduh!`
    );
  };

  const handleCopyFormattedWord = async (): Promise<boolean> => {
    const ok = await copyFormattedExamToClipboard(structuredExportPayload);
    if (ok) {
      setCopiedWordFormat(true);
      setTimeout(() => setCopiedWordFormat(false), 2400);
      flashNotice(
        `Naskah Soal + Kunci Jawaban rapi tersalin! Tinggal tempel (Ctrl+V) ke Microsoft Word (${fontOption.shortName} 12pt).`
      );
    } else {
      flashNotice('Gagal menyalin otomatis. Silakan gunakan tombol Unduh Word (.doc).');
    }
    return ok;
  };

  const handleExportPrintHtml = (forceBundle = false) => {
    const selectedPaper = config.paperSize || 'A4';
    const docTitle = `${config.kopSoal.examHeaderTitle || config.assessmentType} — ${config.subject} (${config.gradeLabel})`;
    if (forceBundle && bundlePrintRef.current) {
      exportToPrintHtml(
        bundlePrintRef.current,
        `Paket-Soal-Kunci-${config.subject}-${config.gradeLabel}`,
        `${docTitle} (Soal & Kunci Jawaban)`,
        documentFont,
        selectedPaper
      );
      flashNotice(`File HTML Siap Cetak ${paperSpec.label} (Soal + Kunci) diunduh! Buka di browser untuk langsung print.`);
      return;
    }

    const target = activeExportElement();
    if (!target) {
      setOutputTab('naskah');
      setTimeout(() => {
        if (!printSheetRef.current) return;
        exportToPrintHtml(
          printSheetRef.current,
          `Naskah-${selectedPaper}-${config.subject}-${config.gradeLabel}`,
          docTitle,
          documentFont,
          selectedPaper
        );
        flashNotice(`File HTML Siap Cetak (${paperSpec.label}) diunduh! Buka file lalu klik "Cetak Sekarang".`);
      }, 160);
      return;
    }

    exportToPrintHtml(
      target,
      `Naskah-${selectedPaper}-${config.subject}-${config.gradeLabel}`,
      docTitle,
      documentFont,
      selectedPaper
    );
    flashNotice(`File HTML Siap Cetak (${paperSpec.label}) diunduh! Buka file lalu klik "Cetak Sekarang".`);
  };

  const handleExportImage = async () => {
    const target = activeExportElement();
    if (!target) {
      flashNotice('Buka tab Soal, Kisi-Kisi, Kunci, Kartu, atau LJK terlebih dahulu.');
      return;
    }
    setIsExporting(true);
    try {
      await exportToImage(target, `Workbook-${config.subject}-${config.gradeLabel}`, 'png');
    } finally {
      setIsExporting(false);
    }
  };

  const openPrintPreview = (scope: PrintPreviewScope) => {
    setBundlePrintMode('none');
    setPrintPreviewScope(scope);
    setShowPrintPreviewModal(true);
  };

  const handlePrintDocument = () => {
    if (outputTab === 'kartu' || outputTab === 'ljk') {
      setBundlePrintMode('none');
      triggerNativePrintWithFallback(() => {
        setShowPrintFallbackModal({ visible: true, mode: 'active' });
      });
      return;
    }
    const scope: PrintPreviewScope =
      outputTab === 'kisi'
        ? 'kisi'
        : outputTab === 'kunci'
        ? 'kunci'
        : 'naskah';
    openPrintPreview(scope);
  };

  const handlePrintBundleSoalKunci = () => {
    openPrintPreview('soal-kunci');
  };

  const renderPresetIcon = (key: QuickPresetDefinition['iconKey']) => {
    const cls = 'w-3.5 h-3.5 shrink-0';
    switch (key) {
      case 'award-sd':
      case 'award-smp':
      case 'award-sma':
        return <Award className={cls} />;
      case 'book':
        return <BookOpen className={cls} />;
      case 'bar-chart':
        return <BarChart3 className={cls} />;
      case 'zap':
        return <Zap className={cls} />;
      case 'layers':
        return <Layers className={cls} />;
      case 'file-text':
        return <FileText className={cls} />;
      case 'smile':
        return <Smile className={cls} />;
      case 'moon':
        return <Moon className={cls} />;
      case 'image':
        return <ImageIcon className={cls} />;
    }
  };

  const renderKopSoalHeader = (subtitleOverride?: string) => {
    if (!config.kopSoal.enabled) {
      return (
        <div className="border-b-2 border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-indigo-700">
              {config.schoolName || 'SATUAN PENDIDIKAN / SEKOLAH'} · {activeCurriculum.descTitle}
            </div>
            <h2 className="text-lg font-black text-slate-900">
              {subtitleOverride || config.assessmentType}
            </h2>
            <div className="text-xs text-slate-600 font-semibold">
              Mapel: {config.subject} · {config.gradeLabel} ({stageConfig.label}) · Guru:{' '}
              {config.teacherName || '-'}
            </div>
          </div>
          <div className="border border-slate-400 rounded-lg px-3 py-1.5 text-center shrink-0">
            <div className="text-[10px] font-bold text-slate-500">NILAI</div>
            <div className="text-sm font-black text-slate-400">_____</div>
          </div>
        </div>
      );
    }

    const borderClass =
      config.kopSoal.borderStyle === 'double'
        ? 'border-b-4 border-double border-slate-900'
        : config.kopSoal.borderStyle === 'thick'
        ? 'border-b-2 border-slate-900'
        : 'border-b border-slate-300';

    const leftLogo = config.kopSoal.logoDataUrl;
    const rightLogo = config.kopSoal.secondaryLogoDataUrl;

    return (
      <div className="space-y-3">
        <div className={`${borderClass} pb-3`}>
          {config.kopSoal.kopLayout === 'center-logo' ? (
            <div className="text-center space-y-1">
              {leftLogo && (
                <img
                  src={leftLogo}
                  alt="Logo Sekolah"
                  className="w-14 h-14 object-contain mx-auto mb-1"
                />
              )}
              {config.kopSoal.institutionLine1 && (
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  {config.kopSoal.institutionLine1}
                </div>
              )}
              {config.kopSoal.institutionLine2 && (
                <div className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                  {config.kopSoal.institutionLine2}
                </div>
              )}
              <div className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-900">
                {config.schoolName || 'NAMA SEKOLAH / MADRASAH'}
              </div>
              {config.kopSoal.schoolAddress && (
                <div className="text-[10.5px] text-slate-600">{config.kopSoal.schoolAddress}</div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 flex items-center justify-center">
                {leftLogo ? (
                  <img
                    src={leftLogo}
                    alt="Logo Sekolah"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-[9px] font-bold text-slate-400 text-center px-1">
                    Logo Sekolah
                  </div>
                )}
              </div>

              <div className="flex-1 text-center min-w-0">
                {config.kopSoal.institutionLine1 && (
                  <div className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    {config.kopSoal.institutionLine1}
                  </div>
                )}
                {config.kopSoal.institutionLine2 && (
                  <div className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wide text-slate-800">
                    {config.kopSoal.institutionLine2}
                  </div>
                )}
                <div className="text-sm sm:text-lg font-black uppercase tracking-tight text-slate-950 truncate">
                  {config.schoolName || 'NAMA SEKOLAH / MADRASAH'}
                </div>
                {config.kopSoal.schoolAddress && (
                  <div className="text-[10px] sm:text-[10.5px] text-slate-600">
                    {config.kopSoal.schoolAddress}
                  </div>
                )}
              </div>

              <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 flex items-center justify-center">
                {config.kopSoal.kopLayout === 'dual-logo' && rightLogo ? (
                  <img
                    src={rightLogo}
                    alt="Logo Instansi"
                    className="w-full h-full object-contain"
                  />
                ) : config.kopSoal.kopLayout === 'dual-logo' ? (
                  <div className="w-14 h-14 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-[9px] font-bold text-slate-400 text-center px-1">
                    Logo Pemda
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>

        {/* Sub-header Nama Ujian + Metadata */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
          <div>
            <div className="text-xs sm:text-sm font-black uppercase text-slate-900">
              {subtitleOverride || config.kopSoal.examHeaderTitle || config.assessmentType}
            </div>
            <div className="text-[11px] font-semibold text-slate-600">
              {config.assessmentType} · Tahun Ajaran {config.kopSoal.academicYear || '2026/2027'}
            </div>
          </div>
          <div className="text-[11px] font-bold text-slate-700 grid grid-cols-2 gap-x-4 gap-y-0.5 text-left sm:text-right">
            <span>Mapel: {config.subject}</span>
            <span>Waktu: {config.kopSoal.durationText || '90 Menit'}</span>
            <span>Kelas: {config.gradeLabel}</span>
            <span>Guru: {config.teacherName || '-'}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-5 print:max-w-none print:p-0 print:m-0 print:space-y-0">
      {/* Page Title Bar */}
      <div className="print:hidden bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-xl text-white flex items-center justify-center shadow-sm shrink-0"
            style={{ background: theme.primaryGradient }}
          >
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              Pembuat Soal Otomatis &amp; Asesmen Lengkap
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Mendukung TKA SD/SMP/SMA, ANBK, Kurikulum Merdeka, KBC Madrasah, K13, Kisi-Kisi, Gambar &amp; Kunci Jawaban · Rekomendasi Claude AI
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => handleOpenShareModal()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-xs font-extrabold text-indigo-800 transition whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Bagikan &amp; Kolaborasi</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (onSaveToFavorites) {
                onSaveToFavorites({
                  id: 'exam-' + Date.now(),
                  categoryId: 'kuis',
                  categoryTitle: 'Buat Soal Lengkap',
                  topic: config.topic,
                  subject: config.subject,
                  educationLevel: `${config.gradeLabel} (${stageConfig.label})`,
                  targetAI: config.targetAI,
                  promptText: fullPrompt,
                  createdAt: Date.now(),
                });
                flashNotice('Konfigurasi soal disimpan ke Favorit.');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition whitespace-nowrap"
          >
            <Star className="w-3.5 h-3.5 text-amber-500" />
            <span>Favorit</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="print:hidden bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="font-black text-emerald-700">
            ×
          </button>
        </div>
      )}

      {/* INCOMING SHARED COLLABORATION BANNER */}
      {isLoadingIncomingShare && (
        <div className="print:hidden bg-indigo-50 border border-indigo-200 rounded-2xl p-4 flex items-center gap-2.5 text-xs font-bold text-indigo-900">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
          <span>Memuat paket kolaborasi guru (Kisi-Kisi, Kunci Jawaban &amp; Prompt Soal)...</span>
        </div>
      )}

      {incomingShareError && (
        <div className="print:hidden bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-2 text-xs font-bold text-rose-900">
          <span>{incomingShareError}</span>
          {onClearInitialShare && (
            <button
              type="button"
              onClick={() => {
                setIncomingShareError('');
                onClearInitialShare();
              }}
              className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700"
            >
              Tutup
            </button>
          )}
        </div>
      )}

      {incomingShareRecord && (
        <div className="print:hidden bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 text-white rounded-2xl p-4 sm:p-5 shadow-md space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <div className="text-[11px] font-black uppercase tracking-wider text-indigo-100">
                  Paket Kolaborasi Guru Diterima
                </div>
                <h2 className="text-sm sm:text-base font-black leading-snug">
                  {incomingShareRecord.title}
                </h2>
                <p className="text-xs text-indigo-100 mt-0.5">
                  Dibagikan oleh <strong>{incomingShareRecord.sharedBy}</strong>
                  {incomingShareRecord.schoolName ? ` · ${incomingShareRecord.schoolName}` : ''} ·{' '}
                  {incomingShareRecord.subject} ({incomingShareRecord.gradeLabel})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setIncomingShareRecord(null);
                if (onClearInitialShare) onClearInitialShare();
              }}
              className="self-start sm:self-center p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white"
              aria-label="Tutup banner kolaborasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setOutputTab('kisi');
                outputSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="px-3 py-1.5 rounded-xl bg-white text-indigo-900 text-xs font-extrabold hover:bg-indigo-50 transition"
            >
              Buka Kisi-Kisi
            </button>
            <button
              type="button"
              onClick={() => {
                setOutputTab('kunci');
                outputSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="px-3 py-1.5 rounded-xl bg-white text-emerald-900 text-xs font-extrabold hover:bg-emerald-50 transition"
            >
              Buka Kunci Jawaban
            </button>
            <button
              type="button"
              onClick={() => {
                setOutputTab('prompt');
                outputSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition"
            >
              Lihat Prompt Soal
            </button>
            <button
              type="button"
              onClick={() => {
                saveSessionToHistory(config, generatedOutput);
                setIncomingShareRecord(null);
                if (onClearInitialShare) onClearInitialShare();
                flashNotice('Paket kolaborasi disalin ke Histori Anda dan siap diedit cepat.');
              }}
              className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition"
            >
              Duplikat &amp; Edit di Editor Saya
            </button>
          </div>
        </div>
      )}

      {/* PANEL HISTORI: 10 SESI PEMBUATAN SOAL TERAKHIR */}
      <section className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:px-5 sm:py-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2 text-sm sm:text-base font-black text-slate-900">
            <History className="w-4 h-4 text-indigo-600" />
            <span>Histori 10 Sesi Terakhir</span>
            <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-black tabular-nums">
              {historySessions.length}/10
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                saveSessionToHistory(config, generatedOutput);
                flashNotice('Sesi saat ini disimpan ke panel Histori (maksimal 10 sesi terakhir).');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition"
            >
              <Save className="w-3 h-3" />
              <span>Simpan Sesi Sekarang</span>
            </button>
            <button
              type="button"
              onClick={() => collabImportInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold transition"
            >
              <FolderInput className="w-3 h-3 text-emerald-600" />
              <span>Impor Kolaborasi</span>
            </button>
            <input
              ref={collabImportInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportCollaborationJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setShowHistoryPanel(!showHistoryPanel)}
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900 ml-1"
            >
              {showHistoryPanel ? (
                <>
                  <ChevronUp className="w-4 h-4" />
                  <span>Tutup</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4" />
                  <span>Buka</span>
                </>
              )}
            </button>
          </div>
        </div>

        {showHistoryPanel && (
          <div className="p-4 sm:p-5">
            {historySessions.length === 0 ? (
              <div className="text-center py-4 px-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 space-y-1">
                <p className="text-xs font-bold text-slate-700">
                  Belum ada histori sesi pembuatan soal.
                </p>
                <p className="text-[11px] text-slate-500">
                  Klik <strong>Buat Soal Otomatis</strong> atau <strong>Simpan Sesi Sekarang</strong> agar 10 sesi terakhir tersimpan otomatis dan bisa diedit cepat kapan saja.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {historySessions.map((sess, idx) => {
                  const isActive = activeHistoryId === sess.id;
                  const timeLabel = new Date(sess.createdAt).toLocaleString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <div
                      key={sess.id}
                      className={`p-3 rounded-2xl border transition flex flex-col justify-between gap-2.5 ${
                        isActive
                          ? 'border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-500/15'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-5 h-5 rounded-md bg-slate-900 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="text-xs font-black text-slate-900 truncate">
                              {sess.title}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 whitespace-nowrap shrink-0">
                            <Clock className="w-3 h-3" />
                            {timeLabel}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1 text-[10.5px]">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">
                            {sess.configSnapshot.subject}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 font-bold">
                            {sess.configSnapshot.gradeLabel}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-bold">
                            {sess.totalQuestions} Soal
                          </span>
                          {sess.generatedOutput && (
                            <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 font-bold">
                              + Hasil AI
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {sess.configSnapshot.assessmentType}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => handleQuickEditHistorySession(sess, 'edit')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit Cepat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickEditHistorySession(sess, 'view')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold transition"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Pratinjau</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenShareModal({
                              configSnapshot: sess.configSnapshot,
                              generatedOutput: sess.generatedOutput,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold transition"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>Bagikan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHistorySession(sess.id)}
                          aria-label="Hapus sesi"
                          className="ml-auto p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      <div ref={editorTopRef} className="print:hidden h-0" />

      {/* SECTION 1: QUICK PRESET (INCLUDING TKA SD, TKA SMP, TKA SMA) */}
      <section className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 flex items-center justify-between gap-2 border-b border-slate-100">
          <div className="flex items-center gap-2 text-sm sm:text-base font-black text-slate-900">
            <Zap className="w-4 h-4 text-amber-500 fill-amber-400" />
            <span>Quick Preset (Termasuk TKA SD, SMP &amp; SMA)</span>
          </div>
          <button
            type="button"
            onClick={() => setShowPresetPanel(!showPresetPanel)}
            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900 transition"
          >
            {showPresetPanel ? (
              <>
                <ChevronUp className="w-4 h-4" />
                <span>Sembunyikan</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4" />
                <span>Tampilkan</span>
              </>
            )}
          </button>
        </div>

        {showPresetPanel && (
          <div className="p-4 sm:p-5 space-y-4">
            <p className="text-xs text-slate-600">
              Isi seluruh form sekali klik untuk uji coba atau langsung pakai. Identitas guru &amp; sekolah di bawah otomatis dipakai semua preset.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Nama Guru (preset)
                </label>
                <input
                  type="text"
                  value={presetTeacherName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPresetTeacherName(val);
                    setConfig((prev) => ({ ...prev, teacherName: val }));
                  }}
                  placeholder="Nama guru uji coba / nama Anda"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-300"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Nama Sekolah (preset)
                </label>
                <input
                  type="text"
                  value={presetSchoolName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPresetSchoolName(val);
                    setConfig((prev) => ({ ...prev, schoolName: val }));
                  }}
                  placeholder="Nama sekolah uji coba / sekolah Anda"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-300"
                />
              </div>
            </div>

            <p className="text-[11px] text-amber-700 font-semibold">
              Tersimpan otomatis di browser ini.
            </p>

            {/* Quick Preset Chips Grid */}
            <div className="flex flex-wrap gap-2">
              {EXAM_QUICK_PRESETS.map((preset) => {
                const isActive = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition whitespace-nowrap ${
                      preset.colorClasses
                    } ${isActive ? 'ring-2 ring-indigo-500 shadow-xs' : ''}`}
                  >
                    {renderPresetIcon(preset.iconKey)}
                    <span>{preset.label}</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-white/80 text-[10px] font-black tabular-nums border border-black/10">
                      {preset.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleSaveCurrentForm}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Form Ini</span>
              </button>
              <button
                type="button"
                onClick={handleResetToDefault}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset ke Default</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 2: PILIH KURIKULUM */}
      <section className="print:hidden bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-sm sm:text-base font-black text-slate-900">
          <BookOpen className="w-4 h-4 text-indigo-600" />
          <span>Pilih Kurikulum</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {EXAM_CURRICULUMS.map((curr) => {
            const active = config.curriculum === curr.id;
            return (
              <button
                key={curr.id}
                type="button"
                onClick={() => setConfig((prev) => ({ ...prev, curriculum: curr.id }))}
                className={`p-3 rounded-2xl border text-left transition flex flex-col gap-1 ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/20 shadow-2xs'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs sm:text-sm font-black text-slate-900">
                    {curr.title}
                  </span>
                  {active && <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />}
                </div>
                <span className="text-[11px] font-semibold text-slate-500">{curr.subtitle}</span>
              </button>
            );
          })}
        </div>

        {/* Active Curriculum Info Box */}
        <div
          className={`rounded-2xl p-3.5 border ${activeCurriculum.accentBg} ${activeCurriculum.accentBorder} space-y-2`}
        >
          <div className={`text-xs font-extrabold ${activeCurriculum.accentText}`}>
            {activeCurriculum.descTitle}
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">{activeCurriculum.description}</p>
          <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px] font-semibold text-slate-700">
            {activeCurriculum.tags.map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-0.5 rounded-lg bg-white/85 border border-black/10"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3: IDENTITAS SOAL */}
      <section className="print:hidden bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-sm sm:text-base font-black text-slate-900">
          <FileText className="w-4 h-4 text-sky-600" />
          <span>Identitas Soal</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nama Guru</label>
            <input
              type="text"
              value={config.teacherName}
              onChange={(e) => setConfig((prev) => ({ ...prev, teacherName: e.target.value }))}
              placeholder="Masukkan nama guru"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-hidden"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nama Sekolah</label>
            <input
              type="text"
              value={config.schoolName}
              onChange={(e) => setConfig((prev) => ({ ...prev, schoolName: e.target.value }))}
              placeholder="SDN / SMPN / SMAN / Madrasah..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-hidden"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Jenjang</label>
            <select
              value={config.schoolStage}
              onChange={(e) => handleStageChange(e.target.value as ExamSchoolStage)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold text-slate-800 bg-white focus:outline-hidden"
            >
              {(Object.keys(EXAM_SCHOOL_STAGES) as ExamSchoolStage[]).map((stageKey) => (
                <option key={stageKey} value={stageKey}>
                  {EXAM_SCHOOL_STAGES[stageKey].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Kelas</label>
            <select
              value={config.gradeLabel}
              onChange={(e) => setConfig((prev) => ({ ...prev, gradeLabel: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold text-slate-800 bg-white focus:outline-hidden"
            >
              {stageConfig.classes.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Mata Pelajaran</label>
          <select
            value={config.subject}
            onChange={(e) => handleSubjectChange(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold text-slate-800 bg-white focus:outline-hidden"
          >
            {availableSubjects.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>
        </div>

        {/* Topik/Materi: Otomatis muncul & Bisa Manual */}
        <div className="bg-slate-50/80 rounded-2xl p-3.5 border border-slate-200 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="text-xs font-extrabold text-slate-800">
              Topik / Materi <span className="text-rose-600">*</span>
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 p-0.5 bg-white rounded-lg border border-slate-200 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setTopicMode('auto');
                    if (autoTopicSuggestions.length > 0) {
                      setConfig((prev) => ({ ...prev, topic: autoTopicSuggestions[0] }));
                    }
                  }}
                  className={`px-2.5 py-1 rounded-md transition ${
                    topicMode === 'auto'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Otomatis
                </button>
                <button
                  type="button"
                  onClick={() => setTopicMode('manual')}
                  className={`px-2.5 py-1 rounded-md transition ${
                    topicMode === 'manual'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Manual
                </button>
              </div>
              <button
                type="button"
                onClick={handleGenerateTopicsAI}
                disabled={isLoadingTopicIdeas}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 text-[11px] font-bold transition disabled:opacity-50"
              >
                {isLoadingTopicIdeas ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                <span>Ide Topik AI</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(aiTopicIdeas.length > 0 ? aiTopicIdeas : autoTopicSuggestions).map((tItem) => {
              const selected = config.topic === tItem;
              return (
                <button
                  key={tItem}
                  type="button"
                  onClick={() => {
                    setTopicMode('auto');
                    setConfig((prev) => ({ ...prev, topic: tItem }));
                  }}
                  className={`text-[11px] px-2.5 py-1 rounded-lg border text-left transition ${
                    selected
                      ? 'bg-indigo-600 text-white border-indigo-600 font-bold'
                      : 'bg-white hover:bg-indigo-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {selected ? '✓ ' : ''}
                  {tItem}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={config.topic}
            onChange={(e) => {
              setTopicMode('manual');
              setConfig((prev) => ({ ...prev, topic: e.target.value }));
            }}
            placeholder="Contoh: Teorema Pythagoras, Fotosintesis, Operasi Hitung Pecahan..."
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-hidden"
          />
        </div>

        {/* Tujuan Pembelajaran: Otomatis muncul & Bisa Manual */}
        <div className="bg-slate-50/80 rounded-2xl p-3.5 border border-slate-200 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="text-xs font-extrabold text-slate-800">
              Tujuan Pembelajaran (Otomatis / Manual)
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 p-0.5 bg-white rounded-lg border border-slate-200 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setObjectiveMode('auto')}
                  className={`px-2.5 py-1 rounded-md transition ${
                    objectiveMode === 'auto'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Otomatis
                </button>
                <button
                  type="button"
                  onClick={() => setObjectiveMode('manual')}
                  className={`px-2.5 py-1 rounded-md transition ${
                    objectiveMode === 'manual'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Manual
                </button>
              </div>
              <button
                type="button"
                onClick={handleGenerateObjectiveAI}
                disabled={isLoadingObjectiveAI}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold transition disabled:opacity-50"
              >
                {isLoadingObjectiveAI ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                <span>Susun TP AI</span>
              </button>
            </div>
          </div>

          {objectiveMode === 'auto' && (
            <div className="flex flex-wrap gap-1.5">
              {autoObjectivePresets.map((p) => {
                const active = config.learningObjective === p.text;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, learningObjective: p.text }))}
                    className={`text-[11px] px-2.5 py-1 rounded-lg border transition ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                        : 'bg-white hover:bg-emerald-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {p.label}
                  </button>
                );
              })}
            </div>
          )}

          <textarea
            rows={2}
            value={config.learningObjective}
            onChange={(e) => {
              setObjectiveMode('manual');
              setConfig((prev) => ({ ...prev, learningObjective: e.target.value }));
            }}
            placeholder="Contoh: Siswa mampu menjelaskan proses fotosintesis dan menganalisis faktor yang mempengaruhinya..."
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-800 focus:outline-hidden"
          />
          <p className="text-[11px] text-slate-500">
            Jika diisi, soal akan lebih fokus sesuai tujuan ini. Jika dikosongkan, AI akan menentukan otomatis.
          </p>
        </div>

        {/* Bahasa Pengantar Soal */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Bahasa Pengantar Soal (Opsional)
          </label>
          <select
            value={config.language}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, language: e.target.value as ExamLanguage }))
            }
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold text-slate-800 bg-white focus:outline-hidden"
          >
            {EXAM_LANGUAGES.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.flag} {lang.label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500 mt-1">
            {activeLangInfo.hint ||
              'Pilih "Arab" agar seluruh soal, pilihan ganda, dan teks bacaan ditulis full huruf Hijaiyah.'}
          </p>
        </div>
      </section>

      {/* SECTION 3B: MENU KOP SOAL RESMI & UPLOAD LOGO SEKOLAH */}
      <section className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 flex items-center justify-between gap-2 border-b border-slate-100">
          <div className="flex items-center gap-2 text-sm sm:text-base font-black text-slate-900">
            <Building2 className="w-4 h-4 text-emerald-600" />
            <span>Kop Soal Resmi &amp; Upload Logo Sekolah</span>
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.kopSoal.enabled}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    kopSoal: { ...prev.kopSoal, enabled: e.target.checked },
                  }))
                }
                className="w-4 h-4 rounded text-emerald-600"
              />
              <span>Aktifkan Kop</span>
            </label>
            <button
              type="button"
              onClick={() => setShowKopPanel(!showKopPanel)}
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900"
            >
              {showKopPanel ? (
                <>
                  <ChevronUp className="w-4 h-4" />
                  <span>Tutup</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4" />
                  <span>Atur Kop</span>
                </>
              )}
            </button>
          </div>
        </div>

        {showKopPanel && (
          <div className="p-4 sm:p-5 space-y-4">
            {/* Upload Logo Sekolah & Logo Instansi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl border border-slate-300 bg-white flex items-center justify-center overflow-hidden shrink-0">
                  {config.kopSoal.logoDataUrl ? (
                    <img
                      src={config.kopSoal.logoDataUrl}
                      alt="Logo Sekolah"
                      className="w-full h-full object-contain p-1"
                    />
                  ) : (
                    <Building2 className="w-6 h-6 text-slate-300" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="text-xs font-extrabold text-slate-900">
                    Logo Sekolah / Madrasah (Kiri)
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => logoLeftInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Upload Logo</span>
                    </button>
                    {config.kopSoal.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            kopSoal: { ...prev.kopSoal, logoDataUrl: '' },
                          }))
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl border border-slate-300 bg-white flex items-center justify-center overflow-hidden shrink-0">
                  {config.kopSoal.secondaryLogoDataUrl ? (
                    <img
                      src={config.kopSoal.secondaryLogoDataUrl}
                      alt="Logo Instansi Kanan"
                      className="w-full h-full object-contain p-1"
                    />
                  ) : (
                    <Award className="w-6 h-6 text-slate-300" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="text-xs font-extrabold text-slate-900">
                    Logo Pemda / Kemenag (Opsional Kanan)
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => logoRightInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Upload Logo 2</span>
                    </button>
                    {config.kopSoal.secondaryLogoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            kopSoal: { ...prev.kopSoal, secondaryLogoDataUrl: '' },
                          }))
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <input
              ref={logoLeftInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleLogoUpload(e, 'logoDataUrl')}
              className="hidden"
            />
            <input
              ref={logoRightInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleLogoUpload(e, 'secondaryLogoDataUrl')}
              className="hidden"
            />

            {/* Fields Kop Soal */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Baris Instansi 1 (Pemda / Kementerian / Yayasan)
                </label>
                <input
                  type="text"
                  value={config.kopSoal.institutionLine1}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      kopSoal: { ...prev.kopSoal, institutionLine1: e.target.value },
                    }))
                  }
                  placeholder="PEMERINTAH KABUPATEN / KEMENTERIAN AGAMA RI"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Baris Instansi 2 (Dinas / Kantor Kemenag)
                </label>
                <input
                  type="text"
                  value={config.kopSoal.institutionLine2}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      kopSoal: { ...prev.kopSoal, institutionLine2: e.target.value },
                    }))
                  }
                  placeholder="DINAS PENDIDIKAN DAN KEBUDAYAAN"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Alamat, Telepon &amp; Website Sekolah
                </label>
                <input
                  type="text"
                  value={config.kopSoal.schoolAddress}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      kopSoal: { ...prev.kopSoal, schoolAddress: e.target.value },
                    }))
                  }
                  placeholder="Jl. Pendidikan No. 1 · Telp. (0511) ... · Laman: sekolah.sch.id"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-800"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Judul Kop Naskah Ujian
                </label>
                <input
                  type="text"
                  value={config.kopSoal.examHeaderTitle}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      kopSoal: { ...prev.kopSoal, examHeaderTitle: e.target.value },
                    }))
                  }
                  placeholder="NASKAH SOAL PENILAIAN SUMATIF / TKA"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Tahun Ajaran
                  </label>
                  <input
                    type="text"
                    value={config.kopSoal.academicYear}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        kopSoal: { ...prev.kopSoal, academicYear: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Alokasi Waktu
                  </label>
                  <input
                    type="text"
                    value={config.kopSoal.durationText}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        kopSoal: { ...prev.kopSoal, durationText: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Tata Letak Logo Kop
                </label>
                <select
                  value={config.kopSoal.kopLayout}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      kopSoal: { ...prev.kopSoal, kopLayout: e.target.value as KopLogoLayout },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 bg-white"
                >
                  <option value="left-logo">1 Logo Sekolah di Kiri</option>
                  <option value="dual-logo">2 Logo Resmi (Kiri Sekolah + Kanan Pemda/Kemenag)</option>
                  <option value="center-logo">Logo di Tengah Atas</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Gaya Garis Pembatas Kop
                </label>
                <select
                  value={config.kopSoal.borderStyle}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      kopSoal: { ...prev.kopSoal, borderStyle: e.target.value as KopBorderStyle },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 bg-white"
                >
                  <option value="double">Garis Ganda Resmi (Standar Ujian)</option>
                  <option value="thick">Garis Tunggal Tebal</option>
                  <option value="clean">Garis Minimalis</option>
                </select>
              </div>
            </div>

            {/* Pratinjau Langsung Kop Soal */}
            <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/80 space-y-2">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide">
                Pratinjau Kop Soal Resmi
              </div>
              <div className="bg-white rounded-xl p-3 border border-slate-200">
                {renderKopSoalHeader()}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 4: MATERI REFERENSI (OPSIONAL — DUKUNG PDF HINGGA 50 MB + RINGKASAN & SOAL SESUAI BAB) */}
      <section className="print:hidden bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm sm:text-base font-black text-slate-900">
              <BookOpen className="w-4 h-4 text-emerald-600" />
              <span>Materi Referensi (Opsional)</span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Unggah PDF (maksimal <strong>50 MB</strong> per file) untuk otomatis membuat ringkasan &amp; pertanyaan akurat sesuai bab yang dipelajari dan materi yang ditulis.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-[10.5px] font-extrabold text-rose-700">
            Maks. PDF 50 MB / file
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => {
              setPdfAnalysis(null);
              setPdfUploadError('');
              setConfig((prev) => ({
                ...prev,
                referenceMode: 'none',
                referenceText: '',
                referenceFileName: '',
              }));
            }}
            className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold transition ${
              config.referenceMode === 'none'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            Tanpa Materi
          </button>

          <button
            type="button"
            disabled={isAnalyzingPdf}
            onClick={() => {
              setConfig((prev) => ({ ...prev, referenceMode: 'pdf' }));
              pdfInputRef.current?.click();
            }}
            className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold transition inline-flex items-center justify-center gap-1.5 disabled:opacity-60 ${
              config.referenceMode === 'pdf'
                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            {isAnalyzingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>{isAnalyzingPdf ? 'Menganalisis...' : 'PDF (Maks 50 MB)'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setConfig((prev) => ({ ...prev, referenceMode: 'txt' }));
              txtInputRef.current?.click();
            }}
            className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold transition inline-flex items-center justify-center gap-1.5 ${
              config.referenceMode === 'txt'
                ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>TXT</span>
          </button>

          <button
            type="button"
            onClick={() => setConfig((prev) => ({ ...prev, referenceMode: 'manual' }))}
            className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold transition ${
              config.referenceMode === 'manual'
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            Ketik Manual
          </button>
        </div>

        <input
          ref={pdfInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handlePdfUpload}
          className="hidden"
        />
        <input
          ref={txtInputRef}
          type="file"
          accept=".txt,.md,.csv,text/plain"
          onChange={handleTxtUpload}
          className="hidden"
        />

        {isAnalyzingPdf && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-xs font-bold text-rose-900">
            <Loader2 className="w-4 h-4 animate-spin text-rose-600 shrink-0" />
            <span>
              Membaca dokumen PDF, menyusun ringkasan otomatis, memetakan bab, dan membuat pertanyaan akurat sesuai materi...
            </span>
          </div>
        )}

        {pdfUploadError && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-2 text-xs font-semibold text-amber-950">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex-1">{pdfUploadError}</div>
          </div>
        )}

        {config.referenceMode === 'pdf' && pdfAnalysis && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-black text-rose-950 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-rose-600" />
                  <span>Ringkasan Otomatis PDF: {pdfAnalysis.documentTitle}</span>
                </div>
                <div className="text-[11px] text-rose-800 mt-0.5">
                  File: <strong>{pdfAnalysis.fileName}</strong> (
                  {(pdfAnalysis.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB) ·{' '}
                  {pdfAnalysis.chapters.length} Bab terdeteksi ·{' '}
                  {pdfAnalysis.questions.length} soal berbasis dokumen siap pakai
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {pdfAnalysis.detectedTopic && (
                  <button
                    type="button"
                    onClick={() => {
                      setTopicMode('manual');
                      if (pdfAnalysis.learningObjective) setObjectiveMode('manual');
                      setConfig((prev) => ({
                        ...prev,
                        topic: pdfAnalysis.detectedTopic || prev.topic,
                        learningObjective:
                          pdfAnalysis.learningObjective || prev.learningObjective,
                      }));
                      flashNotice('Topik & Tujuan Pembelajaran dari PDF diterapkan ke form!');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-100 border border-rose-300 text-rose-900 text-[11px] font-extrabold transition"
                  >
                    Terapkan Topik PDF
                  </button>
                )}
                <button
                  type="button"
                  disabled={isRegeneratingPdfQuestions}
                  onClick={() => handleRegeneratePdfQuestions()}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition"
                >
                  {isRegeneratingPdfQuestions ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  <span>Buat Soal Sesuai Bab &amp; Materi</span>
                </button>
              </div>
            </div>

            {pdfAnalysis.summaryMarkdown && (
              <div className="bg-white rounded-xl border border-rose-200/80 p-3 text-xs text-slate-800 leading-relaxed whitespace-pre-line max-h-52 overflow-y-auto">
                {pdfAnalysis.summaryMarkdown}
              </div>
            )}

            {pdfAnalysis.chapters.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold text-slate-700">
                  Pilih Fokus Bab dari PDF (Soal akan menyesuaikan bab &amp; materi yang ditulis):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPdfAnalysis((prev) =>
                        prev ? { ...prev, selectedChapter: 'ALL' } : prev
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                      pdfAnalysis.selectedChapter === 'ALL'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Semua Bab ({pdfAnalysis.chapters.length})
                  </button>
                  {pdfAnalysis.chapters.map((ch, idx) => {
                    const active = pdfAnalysis.selectedChapter === ch.title;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setPdfAnalysis((prev) =>
                            prev ? { ...prev, selectedChapter: ch.title } : prev
                          );
                          setTopicMode('manual');
                          setConfig((prev) => ({
                            ...prev,
                            topic: ch.title,
                          }));
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition text-left ${
                          active
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-slate-700 border-rose-200 hover:bg-rose-50'
                        }`}
                      >
                        {ch.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {config.referenceMode !== 'none' && (
          <div className="space-y-1.5 pt-1">
            {config.referenceFileName && (
              <div className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
                <span>File aktif: {config.referenceFileName}</span>
                <button
                  type="button"
                  onClick={() =>
                    config.referenceMode === 'pdf'
                      ? pdfInputRef.current?.click()
                      : txtInputRef.current?.click()
                  }
                  className="text-indigo-700 hover:underline"
                >
                  Ganti File
                </button>
              </div>
            )}
            <textarea
              rows={4}
              value={config.referenceText}
              onChange={(e) => setConfig((prev) => ({ ...prev, referenceText: e.target.value }))}
              placeholder="Ringkasan otomatis PDF atau tempelkan bacaan, ringkasan buku ajar, maupun materi referensi di sini..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs text-slate-800 focus:outline-hidden"
            />
          </div>
        )}
      </section>

      {/* SECTION 5: KONFIGURASI SOAL (DESAIN MENARIK PERSIS REFERENSI FOTO 1 & FOTO 2) */}
      <section className="print:hidden bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm sm:text-base font-black text-slate-900">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <span>Konfigurasi Soal</span>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-extrabold">
            {config.assessmentType}
          </span>
        </div>

        {/* JENIS ASESMEN TERSTRUKTUR PERSIS URUTAN FOTO 1 DENGAN DESAIN MENARIK */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/60 overflow-hidden">
          <div className="p-3.5 bg-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <ListChecks className="w-4 h-4 text-indigo-600" />
                <span>Jenis Asesmen (Urutan PAUD/TK → SLB → Merdeka → K13 → Madrasah → ANBK → Lainnya)</span>
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                Terpilih saat ini: <strong className="text-indigo-700">{config.assessmentType}</strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowAllAssessmentList(!showAllAssessmentList)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[11px] font-extrabold self-start sm:self-auto shrink-0"
            >
              {showAllAssessmentList ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Ringkas Daftar</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Pilih Jenis Asesmen</span>
                </>
              )}
            </button>
          </div>

          {showAllAssessmentList && (
            <div className="p-3 sm:p-4 space-y-3">
              {/* Quick search inside assessment types */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={assessmentSearchQuery}
                  onChange={(e) => setAssessmentSearchQuery(e.target.value)}
                  placeholder="Cari jenis asesmen (misal: Sumatif, Madrasah, ANBK, Ceklis, TKA)..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-300"
                />
              </div>

              <div className="max-h-96 overflow-y-auto space-y-3 pr-1">
                {ASSESSMENT_GROUPED_CATALOG.map((group) => {
                  const q = assessmentSearchQuery.trim().toLowerCase();
                  const filteredItems = q
                    ? group.items.filter(
                        (item) =>
                          item.label.toLowerCase().includes(q) ||
                          group.title.toLowerCase().includes(q)
                      )
                    : group.items;
                  if (filteredItems.length === 0) return null;

                  return (
                    <div
                      key={group.id}
                      className={`rounded-2xl border ${group.accentBorder} overflow-hidden bg-white shadow-2xs`}
                    >
                      <div
                        className={`px-3.5 py-2 ${group.accentBg} border-b ${group.accentBorder} flex items-center justify-between gap-2`}
                      >
                        <div className={`text-xs font-black flex items-center gap-1.5 ${group.accentText}`}>
                          <span className="text-sm leading-none">{group.emoji}</span>
                          <span>{group.title}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-white/85 text-[10px] font-bold text-slate-600 border border-black/5">
                          {group.badgeText}
                        </span>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {filteredItems.map((item) => {
                          const isSelected = config.assessmentType === item.label;
                          const matchesStage = item.levels.includes(config.schoolStage);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() =>
                                setConfig((prev) => ({ ...prev, assessmentType: item.label }))
                              }
                              className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition ${
                                isSelected
                                  ? 'bg-indigo-50/90 text-indigo-950 font-extrabold'
                                  : 'hover:bg-slate-50 text-slate-800 font-semibold'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xs sm:text-[13px] leading-snug">
                                  {item.label}
                                </span>
                                {matchesStage && item.primaryStage === config.schoolStage && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9.5px] font-black shrink-0">
                                    Sesuai Jenjang
                                  </span>
                                )}
                              </div>
                              <span
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                                  isSelected
                                    ? 'border-indigo-600 bg-indigo-600/10'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {isSelected && (
                                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* PENDEKATAN SOAL — DESAIN KARTU RADIO INTERAKTIF PERSIS FOTO 2 */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-extrabold text-slate-800">
              Pendekatan Soal
            </label>
            <button
              type="button"
              onClick={() => setShowMoreApproaches(!showMoreApproaches)}
              className="text-[11px] font-bold text-indigo-700 hover:underline"
            >
              {showMoreApproaches ? 'Tampilkan 3 Utama' : '+ Pendekatan Lainnya (HOTS, Kontekstual, Saintifik)'}
            </button>
          </div>

          {/* 3 Kartu Utama (Standar / Kurikuler, Literasi (AKM), Numerasi (AKM)) */}
          <div className="rounded-2xl bg-slate-900 p-2 shadow-sm border border-slate-800 divide-y divide-slate-800/90">
            {EXAM_APPROACH_OPTIONS.filter((opt) => opt.primary).map((opt) => {
              const isSelected = config.approach === opt.label;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, approach: opt.label }))}
                  className={`w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left transition rounded-xl ${
                    isSelected
                      ? 'bg-slate-800/95 text-white'
                      : 'text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-lg sm:text-xl leading-none shrink-0">{opt.emoji}</span>
                    <div className="min-w-0">
                      <div className="text-sm sm:text-[15px] font-bold tracking-tight text-white">
                        {opt.label}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{opt.subtitle}</div>
                    </div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                      isSelected ? 'border-indigo-400' : 'border-slate-500'
                    }`}
                  >
                    {isSelected && <span className="w-2.5 h-2.5 rounded-full bg-indigo-400" />}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Opsi Tambahan Pendekatan (HOTS, Kontekstual, Ramah Anak, Saintifik) */}
          {(showMoreApproaches || !EXAM_APPROACH_OPTIONS.find((o) => o.label === config.approach)?.primary) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {EXAM_APPROACH_OPTIONS.filter((opt) => !opt.primary).map((opt) => {
                const isSelected = config.approach === opt.label;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, approach: opt.label }))}
                    className={`px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-950 font-extrabold ring-2 ring-indigo-500/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base shrink-0">{opt.emoji}</span>
                      <span className="text-xs truncate">{opt.label}</span>
                    </div>
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        isSelected ? 'border-indigo-600' : 'border-slate-300'
                      }`}
                    >
                      {isSelected && <span className="w-2 h-2 rounded-full bg-indigo-600" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Opsi Jawaban (PG) & Pemerataan Kunci */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
          <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-center">
            <label className="block text-[11px] font-extrabold text-slate-700 mb-1.5">
              Opsi Jawaban (PG)
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {([3, 4, 5] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, pgOptionsCount: cnt }))}
                  className={`py-1.5 rounded-lg text-xs font-black border transition ${
                    config.pgOptionsCount === cnt
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cnt} Opsi
                </button>
              ))}
            </div>
          </div>

          <label className="sm:col-span-2 flex items-start gap-3 p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 cursor-pointer">
            <input
              type="checkbox"
              checked={config.balanceAnswerKey}
              onChange={(e) => setConfig((prev) => ({ ...prev, balanceAnswerKey: e.target.checked }))}
              className="w-4 h-4 mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
            />
            <div className="text-xs leading-relaxed">
              <div className="font-extrabold text-indigo-950">
                Ratakan sebaran kunci jawaban PG
              </div>
              <div className="text-slate-600 text-[11px]">
                Posisi jawaban benar diatur merata ke A/B/C/D{config.pgOptionsCount === 5 ? '/E' : ''} agar distribusi kunci proporsional dan tidak mudah ditebak.
              </div>
            </div>
          </label>
        </div>

        {/* Jumlah Per Tipe Soal (9 cards) — Desain Menarik Persis Foto 2 */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-800">
              <ListChecks className="w-4 h-4 text-indigo-600" />
              <span>Jumlah Per Tipe Soal</span>
            </div>
            <span className="px-3 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-black tabular-nums">
              Total: {totalQuestionCount}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { key: 'pg', label: 'Pilihan Ganda', tint: 'bg-slate-50/90 border-slate-200', badge: 'text-indigo-700' },
                { key: 'isian', label: 'Isian Singkat', tint: 'bg-slate-50/90 border-slate-200', badge: 'text-slate-700' },
                { key: 'essay', label: 'Essay/Uraian', tint: 'bg-slate-50/90 border-slate-200', badge: 'text-slate-700' },
                { key: 'pgKompleks', label: 'PG Kompleks', tint: 'bg-sky-50/80 border-sky-200', badge: 'text-sky-800' },
                { key: 'benarSalah', label: 'Benar/Salah', tint: 'bg-emerald-50/80 border-emerald-200', badge: 'text-emerald-800' },
                { key: 'menjodohkan', label: 'Menjodohkan', tint: 'bg-purple-50/80 border-purple-200', badge: 'text-purple-800' },
                { key: 'urutan', label: 'Urutan', tint: 'bg-amber-50/80 border-amber-200', badge: 'text-amber-800' },
                { key: 'isiTabel', label: 'Isi Tabel', tint: 'bg-yellow-50/80 border-yellow-200', badge: 'text-yellow-800' },
                { key: 'sebabAkibat', label: 'Sebab-Akibat', tint: 'bg-rose-50/80 border-rose-200', badge: 'text-rose-800' },
              ] as { key: keyof QuestionTypeCounts; label: string; tint: string; badge: string }[]
            ).map((item) => {
              const val = config.questionCounts[item.key];
              return (
                <div
                  key={item.key}
                  className={`p-2.5 rounded-2xl border flex flex-col justify-between gap-2 transition ${item.tint} ${
                    val > 0 ? 'ring-2 ring-indigo-500/20 shadow-2xs' : ''
                  }`}
                >
                  <span className={`text-[11px] font-extrabold leading-tight ${val > 0 ? item.badge : 'text-slate-700'}`}>
                    {item.label}
                  </span>
                  <div className="flex items-center justify-between gap-1 bg-white rounded-xl border border-slate-200/90 p-1 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => updateQuestionTypeCount(item.key, -1)}
                      aria-label={`Kurangi ${item.label}`}
                      className="w-6 h-6 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={val}
                      onChange={(e) =>
                        updateQuestionTypeCount(item.key, parseInt(e.target.value, 10) || 0, true)
                      }
                      className="w-9 text-center text-xs font-black text-slate-900 tabular-nums focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => updateQuestionTypeCount(item.key, 1)}
                      aria-label={`Tambah ${item.label}`}
                      className="w-6 h-6 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Penomoran Otomatis, Acak Urutan & Tambah Soal Manual */}
        <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                <Shuffle className="w-4 h-4 text-indigo-600" />
                <span>Penomoran Otomatis Berurutan (1–{totalQuestionCount}), Acak &amp; Tambah Soal</span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Nomor soal dijamin selalu berurutan 1 s.d. {totalQuestionCount} pada Naskah, Kisi-Kisi, Kunci Jawaban, Word, PDF &amp; Cetak meskipun diacak atau ditambah manual.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleShuffleQuestions}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold transition"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Acak Urutan Soal</span>
              </button>
              {shuffleSeed > 0 && (
                <button
                  type="button"
                  onClick={handleResetQuestionOrder}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-[11px] font-bold transition"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Urutkan Standar</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowQuestionOrderTools((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-100/70 border border-indigo-200 text-indigo-900 text-[11px] font-extrabold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {showQuestionOrderTools
                    ? 'Tutup Form Tambah Soal'
                    : `Tambah Soal Manual${customQuestions.length > 0 ? ` (${customQuestions.length})` : ''}`}
                </span>
              </button>
            </div>
          </div>

          {shuffleSeed > 0 && (
            <div className="text-[11px] font-bold text-indigo-900 bg-white/80 border border-indigo-200 rounded-xl px-3 py-1.5 flex items-center justify-between gap-2">
              <span>
                Mode Acak Aktif (Variasi #{shuffleSeed}) — Penomoran otomatis tetap urut 1 s.d. {totalQuestionCount}.
              </span>
            </div>
          )}

          {showQuestionOrderTools && (
            <div className="rounded-xl border border-indigo-200 bg-white p-3.5 space-y-3">
              <div className="text-xs font-black text-slate-900">
                Tambah Butir Soal Sendiri (Otomatis Masuk Nomor Urut #{totalQuestionCount + 1})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                    Bentuk Soal
                  </label>
                  <select
                    value={newQType}
                    onChange={(e) => setNewQType(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 bg-white"
                  >
                    {[
                      'Pilihan Ganda',
                      'Isian Singkat',
                      'Essay / Uraian',
                      'PG Kompleks',
                      'Benar / Salah',
                      'Sebab-Akibat',
                    ].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                    Level Kognitif
                  </label>
                  <select
                    value={newQLevel}
                    onChange={(e) => setNewQLevel(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 bg-white"
                  >
                    {['C1', 'C2', 'C3', 'C4', 'C5', 'C6'].map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                    Kesulitan
                  </label>
                  <select
                    value={newQDiff}
                    onChange={(e) => setNewQDiff(e.target.value as 'Mudah' | 'Sedang' | 'Sulit')}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 bg-white"
                  >
                    <option value="Mudah">Mudah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Sulit">Sulit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                    Bobot Skor
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={newQWeight}
                    onChange={(e) => setNewQWeight(parseInt(e.target.value, 10) || 2)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                  Teks Pertanyaan Soal
                </label>
                <textarea
                  rows={2}
                  value={newQStem}
                  onChange={(e) => setNewQStem(e.target.value)}
                  placeholder="Tuliskan pertanyaan soal yang ingin ditambahkan..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-800"
                />
              </div>

              {(newQType === 'Pilihan Ganda' ||
                newQType === 'PG Kompleks' ||
                newQType === 'Sebab-Akibat') && (
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                    Opsi Jawaban (1 baris per opsi)
                  </label>
                  <textarea
                    rows={3}
                    value={newQOptions}
                    onChange={(e) => setNewQOptions(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-800 font-mono"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                    Kunci Jawaban
                  </label>
                  <input
                    type="text"
                    value={newQAnswer}
                    onChange={(e) => setNewQAnswer(e.target.value)}
                    placeholder="Misal: B atau penjelasan ringkas"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                    Konsep Inti / Pembahasan Singkat (Opsional)
                  </label>
                  <input
                    type="text"
                    value={newQExplanation}
                    onChange={(e) => setNewQExplanation(e.target.value)}
                    placeholder="Alasan jawaban benar..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddCustomQuestion}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambahkan ke Daftar Soal</span>
                </button>
              </div>

              {customQuestions.length > 0 && (
                <div className="border-t border-slate-200 pt-2.5 space-y-1.5">
                  <div className="text-[11px] font-black text-slate-700">
                    Soal Tambahan Guru ({customQuestions.length} Butir):
                  </div>
                  {customQuestions.map((cq, idx) => (
                    <div
                      key={cq.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-black text-indigo-700 mr-1.5">
                          +{idx + 1} ({cq.typeLabel} · {cq.level}):
                        </span>
                        <span className="text-slate-700 truncate">{cq.stem}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomQuestion(cq.id)}
                        className="p-1 rounded hover:bg-rose-100 text-rose-600 shrink-0"
                        title="Hapus soal tambahan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Proporsi Tingkat Kesulitan (%) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-800">
              Proporsi Tingkat Kesulitan (%)
            </span>
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-black tabular-nums ${
                  totalDifficultyPct === 100 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                Total: {totalDifficultyPct}%
              </span>
              {totalDifficultyPct !== 100 && (
                <button
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      difficulty: { mudah: 30, sedang: 50, sulit: 20 },
                    }))
                  }
                  className="text-[11px] font-bold text-indigo-700 hover:underline"
                >
                  Reset 30/50/20
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-1">
              <span className="block text-[11px] font-bold text-emerald-900">Mudah</span>
              <input
                type="number"
                min={0}
                max={100}
                value={config.difficulty.mudah}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    difficulty: {
                      ...prev.difficulty,
                      mudah: Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)),
                    },
                  }))
                }
                className="w-full text-center py-1 rounded-lg bg-white border border-emerald-200 text-xs font-black text-emerald-950 tabular-nums"
              />
            </div>

            <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-1">
              <span className="block text-[11px] font-bold text-amber-900">Sedang</span>
              <input
                type="number"
                min={0}
                max={100}
                value={config.difficulty.sedang}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    difficulty: {
                      ...prev.difficulty,
                      sedang: Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)),
                    },
                  }))
                }
                className="w-full text-center py-1 rounded-lg bg-white border border-amber-200 text-xs font-black text-amber-950 tabular-nums"
              />
            </div>

            <div className="p-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-1">
              <span className="block text-[11px] font-bold text-rose-900">Sulit</span>
              <input
                type="number"
                min={0}
                max={100}
                value={config.difficulty.sulit}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    difficulty: {
                      ...prev.difficulty,
                      sulit: Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)),
                    },
                  }))
                }
                className="w-full text-center py-1 rounded-lg bg-white border border-rose-200 text-xs font-black text-rose-950 tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Level Kognitif (C1-C6) */}
        <div className="space-y-2.5">
          <span className="block text-xs font-extrabold text-slate-800">
            Level Kognitif (C1–C6)
          </span>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {COGNITIVE_LEVEL_OPTIONS.map((c) => {
              const active = config.cognitiveLevels.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCognitiveLevel(c.id)}
                  className="flex flex-col items-center gap-1 p-2 rounded-xl border border-slate-100 hover:bg-slate-50 transition"
                >
                  <span
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-black transition ${
                      active
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {c.id}
                  </span>
                  <span className="text-[11px] font-bold text-slate-700">{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Visual, Gambar & Gaya Desain (36 Pilihan Gaya Visual seperti referensi) */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <span className="text-xs font-extrabold text-slate-800">
              Visual, Gambar &amp; Gaya Desain Ilustrasi
            </span>
            <span className="text-[11px] font-bold text-emerald-700">
              Gaya #{activeDesignStyle.index} Aktif
            </span>
          </div>

          <div className="space-y-2">
            {[
              {
                key: 'ilustrasi' as const,
                title: 'Soal dengan Ilustrasi AI',
                desc: 'Jumlah soal yang menampilkan gambar ilustrasi langsung',
                boxClass: 'bg-purple-50/70 border-purple-200',
                icon: <ImageIcon className="w-4 h-4 text-purple-600 shrink-0" />,
              },
              {
                key: 'diagram' as const,
                title: 'Soal dengan Diagram/Grafik',
                desc: 'Jumlah soal berbasis diagram batang/garis/grafik data',
                boxClass: 'bg-emerald-50/70 border-emerald-200',
                icon: <BarChart3 className="w-4 h-4 text-emerald-600 shrink-0" />,
              },
              {
                key: 'petaKonsep' as const,
                title: 'Soal Peta Konsep',
                desc: 'Jumlah soal melengkapi peta konsep & alur visual',
                boxClass: 'bg-amber-50/70 border-amber-200',
                icon: <Network className="w-4 h-4 text-amber-600 shrink-0" />,
              },
            ].map((v) => {
              const val = config.visualCounts[v.key];
              return (
                <div
                  key={v.key}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${v.boxClass}`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {v.icon}
                    <div>
                      <div className="text-xs font-extrabold text-slate-900">{v.title}</div>
                      <div className="text-[11px] text-slate-600">{v.desc}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 bg-white rounded-xl border border-slate-200 p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateVisualCount(v.key, -1)}
                      className="w-7 h-7 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={val}
                      onChange={(e) =>
                        updateVisualCount(v.key, parseInt(e.target.value, 10) || 0, true)
                      }
                      className="w-10 text-center text-xs font-black text-slate-900 tabular-nums focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => updateVisualCount(v.key, 1)}
                      className="w-7 h-7 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Gaya Desain / Format (36 Pilihan Gaya Visual) — persis sesuai foto referensi */}
          <div className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-2.5">
            <label className="block text-xs font-extrabold text-slate-800">
              Gaya Desain / Format (36 Pilihan Gaya Visual):
            </label>

            {/* Search bar */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={styleSearchQuery}
                onChange={(e) => setStyleSearchQuery(e.target.value)}
                placeholder={`Cari dari ${VISUAL_DESIGN_STYLES_36.length} pilihan...`}
                className="w-full pl-8 pr-3 py-2 rounded-full border border-slate-200 bg-slate-50 text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-300"
              />
            </div>

            {/* Numbered Select Dropdown */}
            <select
              value={config.imageDesignStyle}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, imageDesignStyle: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-800 focus:outline-hidden"
            >
              {VISUAL_DESIGN_STYLES_36.map((style) => (
                <option key={style.id} value={style.label}>
                  {style.index}. {style.label}
                </option>
              ))}
            </select>

            {/* Scrollable Interactive Cards List */}
            <div className="max-h-60 overflow-y-auto space-y-1.5 p-2 rounded-2xl border border-slate-200 bg-slate-50/70">
              {filteredDesignStyles.map((style) => {
                const active = config.imageDesignStyle === style.label;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, imageDesignStyle: style.label }))
                    }
                    className={`w-full px-3 py-2 rounded-xl border text-left text-xs transition flex items-center gap-2 ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600 font-extrabold shadow-2xs'
                        : 'bg-white hover:bg-emerald-50 text-slate-700 border-slate-200 font-semibold'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    <span className="leading-snug">{style.label}</span>
                  </button>
                );
              })}
              {filteredDesignStyles.length === 0 && (
                <div className="text-xs text-slate-400 text-center py-3">
                  Tidak ada gaya desain visual yang cocok dengan pencarian.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* PILIHAN MODE TATA LETAK, UKURAN KERTAS (A4/LEGAL/FOLIO) & JUMLAH LEMBAR SOAL */}
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-sky-50 via-indigo-50/60 to-amber-50/50 border border-sky-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
              <LayoutGrid className="w-4 h-4 text-sky-600 shrink-0" />
              <span>Pilihan Mode Lembar Soal, Ukuran Kertas &amp; Jumlah Lembar</span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-sky-200 text-sky-800 text-[10.5px] font-black self-start sm:self-auto">
              {config.sheetCountMode === 'manual' ? 'Manual' : 'Otomatis'} {naskahPages.length} Lembar {paperSpec.label} ({totalQuestionCount} Soal)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(
              [
                {
                  id: 'illustrated-lks' as SheetLayoutMode,
                  title: 'Lembar Soal Bergambar Ilustratif (Seperti Contoh Foto)',
                  desc: 'Kop sekolah kiri + Identitas Peserta Didik kanan atas, grid 2 kolom berbadge oranye, gambar menyatu di dalam soal, dan kotak motivasi "Selamat Mengerjakan!".',
                  badge: 'Direkomendasikan',
                },
                {
                  id: 'formal-exam' as SheetLayoutMode,
                  title: 'Naskah Ujian Resmi Standar Sekolah (Hitam-Putih Formal)',
                  desc: 'Tata letak resmi ujian madrasah/sekolah dengan kop garis ganda formal, format 1 kolom rapi, hemat tinta & siap diperbanyak.',
                  badge: 'Resmi Klasik',
                },
              ] as const
            ).map((mode) => {
              const active = (config.sheetLayoutMode || 'illustrated-lks') === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, sheetLayoutMode: mode.id }))}
                  className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between gap-1.5 ${
                    active
                      ? 'bg-white border-sky-600 ring-2 ring-sky-500/25 shadow-xs'
                      : 'bg-white/75 hover:bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-xs font-black leading-snug ${active ? 'text-sky-900' : 'text-slate-800'}`}>
                      {active ? '✓ ' : ''}
                      {mode.title}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold shrink-0 ${
                        active ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {mode.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{mode.desc}</p>
                </button>
              );
            })}
          </div>

          {/* Ukuran Kertas & Pengaturan Jumlah Lembar Soal (Otomatis vs Manual) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
            {/* Ukuran Kertas */}
            <div className="p-3 rounded-xl bg-white/95 border border-sky-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-black text-slate-800">
                  Ukuran Kertas Cetak
                </span>
                <span className="text-[10.5px] font-bold text-sky-700">
                  {paperSpec.dimensionsLabel}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['A4', 'Legal', 'Folio'] as ExamPaperSize[]).map((sizeKey) => {
                  const spec = EXAM_PAPER_SIZES[sizeKey];
                  const active = (config.paperSize || 'A4') === sizeKey;
                  return (
                    <button
                      key={sizeKey}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, paperSize: sizeKey }))}
                      className={`px-2.5 py-2 rounded-xl border text-center transition ${
                        active
                          ? 'bg-sky-700 text-white border-sky-700 shadow-xs'
                          : 'bg-slate-50 hover:bg-sky-50 text-slate-800 border-slate-200'
                      }`}
                    >
                      <div className="text-xs font-black leading-tight">{spec.label}</div>
                      <div
                        className={`text-[9.5px] font-semibold mt-0.5 ${
                          active ? 'text-sky-100' : 'text-slate-500'
                        }`}
                      >
                        {spec.dimensionsLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Jumlah Lembar Soal (Otomatis / Pilih Manual) */}
            <div className="p-3 rounded-xl bg-white/95 border border-sky-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-black text-slate-800">
                  Jumlah Lembar Soal
                </span>
                <span className="text-[10.5px] font-bold text-emerald-700">
                  Aktif: {naskahPages.length} Lembar
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, sheetCountMode: 'auto' }))}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-extrabold transition ${
                    (config.sheetCountMode || 'auto') === 'auto'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  Otomatis
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      sheetCountMode: 'manual',
                      manualSheetCount: Math.max(
                        1,
                        Math.min(Math.max(1, totalQuestionCount), prev.manualSheetCount || naskahPages.length || 1)
                      ),
                    }))
                  }
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-extrabold transition ${
                    config.sheetCountMode === 'manual'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  Pilih Manual
                </button>
              </div>

              {config.sheetCountMode === 'manual' ? (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Target lembar (maks {Math.max(1, totalQuestionCount)}):
                  </span>
                  <div className="flex items-center gap-1 bg-slate-50 rounded-xl border border-slate-200 p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          manualSheetCount: Math.max(1, (prev.manualSheetCount || 1) - 1),
                        }))
                      }
                      className="w-7 h-7 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, Math.min(20, totalQuestionCount))}
                      value={Math.min(Math.max(1, config.manualSheetCount || 1), Math.max(1, totalQuestionCount))}
                      onChange={(e) => {
                        const raw = parseInt(e.target.value, 10) || 1;
                        const clamped = Math.max(1, Math.min(Math.max(1, totalQuestionCount), raw));
                        setConfig((prev) => ({ ...prev, manualSheetCount: clamped }));
                      }}
                      className="w-11 text-center text-xs font-black text-slate-900 bg-transparent tabular-nums focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          manualSheetCount: Math.min(
                            Math.max(1, Math.min(20, totalQuestionCount)),
                            (prev.manualSheetCount || 1) + 1
                          ),
                        }))
                      }
                      className="w-7 h-7 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-[10.5px] text-slate-600 leading-snug">
                  Menyesuaikan panjang soal &amp; ukuran kertas {paperSpec.label} secara otomatis.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-700">
            <span>
              {totalQuestionCount} butir soal disusun menjadi <strong>{naskahPages.length} Lembar {paperSpec.label}</strong> (pratinjau, PDF, Word &amp; cetak).
            </span>
            <button
              type="button"
              onClick={() => {
                setOutputTab('prompt-gambar');
                setTimeout(() => {
                  outputSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 80);
              }}
              className="font-extrabold text-sky-700 hover:underline inline-flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3" />
              <span>Lihat Prompt Lembar Jadi ({illustratedSheetPrompts.length} Lembar) →</span>
            </button>
          </div>
        </div>

        {/* Kelengkapan Output: Kunci Jawaban, Kisi-Kisi, Gambar & Rubrik */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-amber-600" />
            <span>Kelengkapan Output Dokumen Soal (Kisi-Kisi, Kunci Jawaban &amp; Gambar)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {[
              {
                key: 'includeKisiKisi' as const,
                label: 'Kisi-Kisi Soal Lengkap (Tabel Indikator)',
                icon: <Table2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />,
              },
              {
                key: 'includeAnswerKey' as const,
                label: 'Kunci Jawaban & Pembahasan Detail',
                icon: <KeyRound className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
              },
              {
                key: 'includeDynamicImages' as const,
                label: 'Gambar Ilustrasi & Stimulus Visual',
                icon: <ImageIcon className="w-3.5 h-3.5 text-purple-600 shrink-0" />,
              },
              {
                key: 'includeScoringRubric' as const,
                label: 'Pedoman Penskoran & KKTP',
                icon: <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
              },
            ].map((opt) => (
              <label
                key={opt.key}
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-slate-200 cursor-pointer hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={config[opt.key]}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, [opt.key]: e.target.checked }))
                  }
                  className="w-4 h-4 rounded text-indigo-600"
                />
                {opt.icon}
                <span className="font-bold text-slate-800">{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Semua AI Tersedia (Rekomendasi Utama: Claude AI) */}
        <div className="p-3.5 rounded-2xl bg-amber-50/75 border border-amber-200 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <div className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
              <Star className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0" />
              <span>
                Semua Platform AI Tersedia · Rekomendasi Utama:{' '}
                <strong className="text-amber-700">Claude AI (Anthropic)</strong>
              </span>
            </div>
            <span className="text-[11px] font-semibold text-slate-600">
              AI Terpilih: <strong>{AI_MODELS_LIST.find((m) => m.id === config.targetAI)?.name}</strong>
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {AI_MODELS_LIST.map((ai) => {
              const active = config.targetAI === ai.id;
              const isClaude = ai.id === 'claude';
              return (
                <button
                  key={ai.id}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, targetAI: ai.id }))}
                  className={`text-xs px-2.5 py-1.5 rounded-xl border font-bold transition whitespace-nowrap inline-flex items-center gap-1 ${
                    active
                      ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                      : 'bg-white hover:bg-amber-100/70 text-slate-700 border-amber-200'
                  }`}
                >
                  {active ? '✓ ' : ''}
                  <span>{ai.name}</span>
                  {isClaude && (
                    <span
                      className={`text-[10px] px-1.5 rounded ${
                        active ? 'bg-amber-500 text-white' : 'bg-amber-200 text-amber-950'
                      }`}
                    >
                      Rekomendasi
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary CTA Buttons */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={handleGenerateExamNow}
            disabled={isGenerating}
            className="w-full py-3.5 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-black text-sm shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 active:scale-[0.99]"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menyusun {totalQuestionCount} Soal + Kisi-Kisi &amp; Kunci Jawaban...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>Buat Soal Otomatis ({totalQuestionCount} Soal)</span>
              </>
            )}
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setOutputTab('naskah');
                setTimeout(() => {
                  outputSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 80);
              }}
              className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-700" />
              <span>Pratinjau Naskah A4 &amp; Kop</span>
            </button>

            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(fullPrompt);
                setCopiedPrompt(true);
                setOutputTab('prompt');
                setTimeout(() => setCopiedPrompt(false), 2000);
                setTimeout(() => {
                  outputSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 80);
              }}
              className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition"
            >
              {copiedPrompt ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Prompt Tersalin!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Lihat &amp; Salin Prompt</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenInSelectedAI}
              className="py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition shadow-xs"
            >
              <span>
                Buka di {AI_MODELS_LIST.find((m) => m.id === config.targetAI)?.name || 'Claude AI'}
              </span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 6: OUTPUT WORKSPACE (MENU KARTU HORIZONTAL & AKSI EKSPOR / CBT / KARTU / LJK) */}
      <section
        ref={outputSectionRef}
        className={`bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden print:border-0 print:shadow-none print:rounded-none print:overflow-visible ${
          showPrintPreviewModal ? 'print:hidden' : ''
        }`}
      >
        <input
          ref={examBankImportInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleImportExamJson}
          className="hidden"
        />

        <div className="print:hidden p-3.5 sm:p-4 bg-white border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left: 6 Horizontal Icon-Tab Cards matching attached design */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'naskah', label: 'Soal', icon: <FileText className="w-4 h-4" /> },
                { id: 'kunci', label: 'Kunci', icon: <KeyRound className="w-4 h-4" /> },
                { id: 'kisi', label: 'Kisi-Kisi', icon: <Table2 className="w-4 h-4" /> },
                { id: 'kuis', label: 'Kuis', icon: <Gamepad2 className="w-4 h-4" /> },
                { id: 'analisis', label: 'Analisis', icon: <PieChart className="w-4 h-4" /> },
                { id: 'prompt-gambar', label: 'Prompt Gambar', icon: <Wand2 className="w-4 h-4" /> },
              ] as const
            ).map((tab) => {
              const isActive = outputTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOutputTab(tab.id)}
                  className={`min-w-[74px] sm:min-w-[82px] px-3 py-2.5 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition ${
                    isActive
                      ? 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-md'
                      : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
                  }`}
                >
                  {tab.icon}
                  <span className="text-center leading-tight">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right: Pastel & Solid Action Button Cluster */}
          <div className="flex flex-col items-start lg:items-end gap-1.5 relative">
            {/* Row 1: JSON */}
            <button
              type="button"
              onClick={handleExportExamJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-xs font-extrabold transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>

            {/* Row 2: Export CBT */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowExportCbtMenu((v) => !v);
                  setShowSettingsMenu(false);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-xs transition"
              >
                <GraduationCap className="w-4 h-4" />
                <span>Export CBT</span>
              </button>
              {showExportCbtMenu && (
                <div className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl border border-slate-200 shadow-xl p-1.5 z-30 space-y-1 text-xs">
                  <button
                    type="button"
                    onClick={() => handleExportCbtPackage('json')}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-indigo-50 font-bold text-slate-800 flex items-center gap-2"
                  >
                    <FileJson className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Paket CBT (.json)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportCbtPackage('gift')}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-indigo-50 font-bold text-slate-800 flex items-center gap-2"
                  >
                    <FileCode2 className="w-3.5 h-3.5 text-teal-600" />
                    <span>Moodle GIFT (.txt)</span>
                  </button>
                </div>
              )}
            </div>

            {/* Row 3: Kirim ke CBT */}
            <button
              type="button"
              onClick={() => setShowCbtModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-700 hover:to-indigo-700 text-white text-xs font-extrabold shadow-xs transition"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Kirim ke CBT</span>
            </button>

            {/* Row 4: Import + Word */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => examBankImportInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-extrabold transition"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import</span>
              </button>
              <button
                type="button"
                onClick={handleExportWord}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-700 text-xs font-extrabold transition"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Word</span>
              </button>
            </div>

            {/* Row 5: PDF + Print */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleExportPdf(false)}
                disabled={isExporting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-extrabold transition disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={handlePrintDocument}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-700 text-xs font-extrabold transition"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>

            {/* Row 6: Kartu + LJK */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOutputTab('kartu')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                  outputTab === 'kartu'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-amber-100 hover:bg-amber-200 text-amber-800'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Kartu</span>
              </button>
              <button
                type="button"
                onClick={() => setOutputTab('ljk')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                  outputTab === 'ljk'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-700'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                <span>LJK</span>
              </button>
            </div>

            {/* Row 7: Gambar + Gear Settings */}
            <div className="flex flex-wrap items-center gap-1.5 relative">
              <button
                type="button"
                onClick={handleExportImage}
                disabled={isExporting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-700 text-xs font-extrabold transition disabled:opacity-50"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Gambar</span>
              </button>
              <button
                type="button"
                title="Pengaturan Cetak, Salin Word, Bagikan & Prompt"
                onClick={() => {
                  setShowSettingsMenu((v) => !v);
                  setShowExportCbtMenu(false);
                }}
                className="inline-flex items-center justify-center p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              >
                <Settings className="w-4 h-4" />
              </button>

              {showSettingsMenu && (
                <div className="absolute right-0 top-10 w-60 bg-white rounded-2xl border border-slate-200 shadow-xl p-2 z-30 space-y-1 text-xs">
                  <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Opsi Dokumen ({paperSpec.label})
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettingsMenu(false);
                      openPrintPreview(
                        outputTab === 'kisi'
                          ? 'kisi'
                          : outputTab === 'kunci'
                          ? 'kunci'
                          : 'naskah'
                      );
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-amber-50 font-bold text-slate-800 flex items-center gap-2"
                  >
                    <Eye className="w-3.5 h-3.5 text-amber-600" />
                    <span>Pratinjau Cetak ({paperSpec.label})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettingsMenu(false);
                      handlePrintBundleSoalKunci();
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-emerald-50 font-bold text-slate-800 flex items-center gap-2"
                  >
                    <BookCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Cetak Soal + Kunci</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettingsMenu(false);
                      handleExportPrintHtml(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-sky-50 font-bold text-slate-800 flex items-center gap-2"
                  >
                    <FileCode2 className="w-3.5 h-3.5 text-sky-600" />
                    <span>File Siap Cetak (.html)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettingsMenu(false);
                      handleCopyFormattedWord();
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 font-bold text-slate-800 flex items-center gap-2"
                  >
                    <Copy className="w-3.5 h-3.5 text-slate-600" />
                    <span>{copiedWordFormat ? 'Tersalin ke Word!' : 'Salin ke Word'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettingsMenu(false);
                      handleOpenShareModal();
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-indigo-50 font-bold text-slate-800 flex items-center gap-2"
                  >
                    <Share2 className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Bagikan &amp; Kolaborasi</span>
                  </button>
                  <div className="border-t border-slate-100 my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettingsMenu(false);
                      setOutputTab('result');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-purple-50 font-bold text-slate-800 flex items-center gap-2"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    <span>Lihat Hasil AI Langsung</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettingsMenu(false);
                      setOutputTab('prompt');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-amber-50 font-bold text-slate-800 flex items-center gap-2"
                  >
                    <FileText className="w-3.5 h-3.5 text-amber-600" />
                    <span>Lihat Prompt Soal</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sub-bar indicator when viewing Kartu / LJK / Hasil AI / Prompt Soal */}
        {(outputTab === 'kartu' ||
          outputTab === 'ljk' ||
          outputTab === 'result' ||
          outputTab === 'prompt') && (
          <div className="print:hidden px-4 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold text-slate-700">
              Tampilan Aktif:{' '}
              <span className="text-indigo-700">
                {outputTab === 'kartu'
                  ? 'Kartu Soal Resmi'
                  : outputTab === 'ljk'
                  ? 'Lembar Jawaban Komputer (LJK)'
                  : outputTab === 'result'
                  ? 'Hasil Generasi AI'
                  : 'Prompt Soal Lengkap'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setOutputTab('naskah')}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-bold text-slate-700"
            >
              Kembali ke Soal ({paperSpec.label})
            </button>
          </div>
        )}

        <div className={`p-4 sm:p-6 print:p-0 ${bundlePrintMode === 'soal-kunci' ? 'print:hidden' : ''}`}>
          {/* TAB 1: HASIL AI LANGSUNG + WORDBOOK A4 SIAP DOWNLOAD */}
          {outputTab === 'result' && (
            <div className="space-y-3">
              {isGenerating && !generatedOutput && (
                <div className="print:hidden p-8 text-center flex flex-col items-center justify-center gap-3">
                  <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
                  <p className="text-sm font-bold text-slate-800">
                    Menyusun Dokumen Wordbook {paperSpec.label} {config.assessmentType} ({totalQuestionCount} Soal)...
                  </p>
                </div>
              )}

              {isGenerating && generatedOutput && (
                <div className="print:hidden bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2 flex items-center gap-2 text-xs font-bold text-indigo-900">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 shrink-0" />
                  <span>Sedang menulis soal, kisi-kisi, prompt gambar &amp; kunci jawaban ({generatedOutput.length} karakter)...</span>
                </div>
              )}

              {generatedOutput ? (
                <div
                  ref={resultDocRef}
                  style={{ '--doc-font-family': fontOption.cssStack, fontFamily: fontOption.cssStack } as React.CSSProperties}
                  className="a4-print-page bg-white rounded-2xl p-5 sm:p-7 border border-slate-200 space-y-4 text-slate-800 leading-[1.15] print:border-0 print:p-0 print:rounded-none"
                >
                  {renderKopSoalHeader()}

                  <div className="print:hidden flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                    <div className="text-[11px] font-bold text-indigo-700">
                      Model AI: {config.targetAI.toUpperCase()} · Gaya Gambar #{activeDesignStyle.index}: {activeDesignStyle.label}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleExportWord}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh Wordbook {paperSpec.label} (.doc)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportPdf(false)}
                        disabled={isExporting}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={handlePrintDocument}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Cetak</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(generatedOutput);
                          setCopiedResult(true);
                          setTimeout(() => setCopiedResult(false), 2000);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800"
                      >
                        {copiedResult ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Salin Hasil AI</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Render visual stimulus images directly matching chosen 36 visual design style or custom uploaded images */}
                  {(config.includeDynamicImages &&
                    structuredPreviewQuestions.some((q) => q.visualRole)) ||
                  Object.keys(customQuestionImages).length > 0 ? (
                    <div className="space-y-2">
                      <div className="text-xs font-extrabold text-slate-800">
                        Hasil Gambar Stimulus Soal (Gaya: {activeDesignStyle.label}):
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {structuredPreviewQuestions
                          .filter((q) => q.visualRole || customQuestionImages[q.number])
                          .slice(0, 8)
                          .map((q) => (
                            <ExamVisualRenderer
                              key={q.number}
                              visualRole={q.visualRole || 'ilustrasi'}
                              designStyleLabel={config.imageDesignStyle}
                              questionNumber={q.number}
                              subject={config.subject}
                              topic={config.topic}
                              gradeLabel={config.gradeLabel}
                              compact
                              customImageDataUrl={customQuestionImages[q.number]}
                              onUploadCustomImage={(file) =>
                                handleUploadQuestionImage(q.number, file)
                              }
                              onRemoveCustomImage={() => handleRemoveQuestionImage(q.number)}
                            />
                          ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Clean formatted Markdown renderer */}
                  <div className="space-y-2.5 text-xs sm:text-[13.5px] leading-relaxed text-slate-800">
                    {(() => {
                      const lines = generatedOutput.split('\n');
                      const nodes: React.ReactNode[] = [];
                      let idx = 0;

                      const renderInline = (text: string) => {
                        const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
                        return parts.map((part, pIdx) => {
                          if (part.startsWith('**') && part.endsWith('**')) {
                            return <strong key={pIdx} className="font-extrabold text-slate-950">{part.slice(2, -2)}</strong>;
                          }
                          if (part.startsWith('`') && part.endsWith('`')) {
                            return <code key={pIdx} className="px-1.5 py-0.5 rounded bg-slate-100 text-indigo-800 text-[11px] font-mono">{part.slice(1, -1)}</code>;
                          }
                          if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
                            return <em key={pIdx} className="italic text-slate-700">{part.slice(1, -1)}</em>;
                          }
                          return <React.Fragment key={pIdx}>{part}</React.Fragment>;
                        });
                      };

                      while (idx < lines.length) {
                        const raw = lines[idx];
                        const line = raw.trim();

                        if (!line) {
                          idx++;
                          continue;
                        }

                        if (line === '---' || line === '***') {
                          nodes.push(<hr key={idx} className="border-slate-200 my-3" />);
                          idx++;
                          continue;
                        }

                        // Markdown Table block
                        if (line.startsWith('|') && idx + 1 < lines.length && lines[idx + 1].trim().startsWith('|')) {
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
                            <div key={`tbl-${idx}`} className="overflow-x-auto print:overflow-visible my-2">
                              <table className="w-full text-[11.5px] border-collapse border border-slate-300 rounded-lg overflow-hidden">
                                <thead className="bg-sky-50 text-slate-900">
                                  <tr>
                                    {headerCells.map((hc, cIdx) => (
                                      <th key={cIdx} className="border border-slate-300 px-2.5 py-1.5 text-left font-black">
                                        {renderInline(hc)}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {bodyRows.map((row, rIdx) => (
                                    <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                                      {row.map((cell, cIdx) => (
                                        <td key={cIdx} className="border border-slate-300 px-2.5 py-1.5 align-top">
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
                            <h1 key={idx} className="text-base sm:text-lg font-black text-slate-950 border-b-2 border-indigo-200 pb-1.5 pt-1">
                              {renderInline(line.slice(2))}
                            </h1>
                          );
                        } else if (line.startsWith('## ')) {
                          nodes.push(
                            <h2 key={idx} className="text-sm sm:text-base font-black text-indigo-950 bg-indigo-50/80 border-l-4 border-indigo-600 px-3 py-1.5 rounded-r-lg mt-3">
                              {renderInline(line.slice(3))}
                            </h2>
                          );
                        } else if (line.startsWith('### ')) {
                          const isSheetHeader = /LEMBAR \d+/i.test(line);
                          nodes.push(
                            <h3
                              key={idx}
                              className={`text-xs sm:text-sm font-black mt-2.5 ${
                                isSheetHeader
                                  ? 'bg-sky-900 text-white px-3 py-1.5 rounded-lg'
                                  : 'text-slate-900 border-b border-slate-200 pb-1'
                              }`}
                            >
                              {renderInline(line.slice(4))}
                            </h3>
                          );
                        } else if (line.startsWith('>')) {
                          nodes.push(
                            <div key={idx} className="border-l-4 border-amber-400 bg-amber-50/70 px-3 py-2 rounded-r-lg text-xs text-slate-800">
                              {renderInline(line.replace(/^>\s*/, ''))}
                            </div>
                          );
                        } else if (/^[-*]\s+/.test(line)) {
                          nodes.push(
                            <div key={idx} className="pl-3 flex items-start gap-2 text-xs sm:text-[13px]">
                              <span className="text-indigo-600 font-black mt-0.5">•</span>
                              <div className="flex-1">{renderInline(line.replace(/^[-*]\s+/, ''))}</div>
                            </div>
                          );
                        } else {
                          nodes.push(
                            <p key={idx} className="text-xs sm:text-[13.5px] leading-relaxed text-slate-800">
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
              ) : (
                !isGenerating && (
                  <div className="print:hidden p-8 text-center border border-dashed border-slate-300 rounded-2xl space-y-3">
                    <Eye className="w-8 h-8 text-slate-400 mx-auto" />
                    <div className="text-sm font-extrabold text-slate-800">
                      Siap Membuat Dokumen Wordbook {paperSpec.label} ({totalQuestionCount} Soal · {naskahPages.length} Lembar) + Gambar Gaya #{activeDesignStyle.index} + Kisi-Kisi + Kunci Jawaban Detail
                    </div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Klik tombol <strong>Buat Soal Otomatis</strong> di atas untuk menyusun dokumen AI langsung, atau buka tab <strong>Naskah ({paperSpec.label})</strong> untuk melihat pratinjau {naskahPages.length} lembar siap cetak!
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setOutputTab('naskah')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span>Pratinjau {naskahPages.length} Lembar {paperSpec.label}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportWord}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh Wordbook {paperSpec.label} (.doc)</span>
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {/* TAB 2: NASKAH SIAP CETAK (OTOMATIS MULTI-LEMBAR & MODE BERGAMBAR) */}
          {outputTab === 'naskah' && (
            <div className="space-y-4">
              {/* Bar Navigasi Lembar & Switch Mode */}
              <div className="print:hidden flex flex-wrap items-center justify-between gap-2 bg-sky-50 border border-sky-200 rounded-2xl p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-black text-sky-950 mr-1">
                    Total {naskahPages.length} Lembar {paperSpec.label} ({totalQuestionCount} Soal):
                  </span>
                  {naskahPages.map((pg, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        document.getElementById(`naskah-sheet-${idx + 1}`)?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-sky-100 border border-sky-300 text-sky-900 text-[11px] font-extrabold transition"
                    >
                      Lembar {idx + 1} (No. {pg[0].number}–{pg[pg.length - 1].number})
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        sheetLayoutMode:
                          (prev.sheetLayoutMode || 'illustrated-lks') === 'illustrated-lks'
                            ? 'formal-exam'
                            : 'illustrated-lks',
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-[11px] font-bold text-slate-800"
                  >
                    Mode:{' '}
                    {(config.sheetLayoutMode || 'illustrated-lks') === 'illustrated-lks'
                      ? 'Bergambar LKS (Foto)'
                      : 'Resmi Standar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openPrintPreview('naskah')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-[11px] font-bold"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Pratinjau Cetak</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportPdf(false)}
                    disabled={isExporting}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold disabled:opacity-50"
                  >
                    <Download className="w-3 h-3" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportPrintHtml(false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-bold"
                  >
                    <FileCode2 className="w-3 h-3" />
                    <span>File Siap Cetak</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintDocument}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold"
                  >
                    <Printer className="w-3 h-3" />
                    <span>Cetak {naskahPages.length} Lembar</span>
                  </button>
                </div>
              </div>

              <div
                ref={printSheetRef}
                style={{ '--doc-font-family': fontOption.cssStack } as React.CSSProperties}
                className="space-y-6 bg-slate-100 p-2 sm:p-4 rounded-2xl print:bg-white print:p-0 print:rounded-none print:space-y-0"
              >
                {naskahPages.map((pageItems, pageIdx) => {
                  const sheetNumber = pageIdx + 1;
                  const totalSheets = naskahPages.length;
                  const isFirstPage = sheetNumber === 1;
                  const isLastPage = sheetNumber === totalSheets;
                  const isIllustratedLks =
                    (config.sheetLayoutMode || 'illustrated-lks') === 'illustrated-lks';

                  // Group consecutive questions by typeLabel for orange pill badges
                  const groupedSections: { typeLabel: string; items: typeof pageItems }[] = [];
                  for (const q of pageItems) {
                    const last = groupedSections[groupedSections.length - 1];
                    if (last && last.typeLabel === q.typeLabel) {
                      last.items.push(q);
                    } else {
                      groupedSections.push({ typeLabel: q.typeLabel, items: [q] });
                    }
                  }
                  const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

                  return (
                    <div
                      key={sheetNumber}
                      id={`naskah-sheet-${sheetNumber}`}
                      style={!isIllustratedLks ? { fontFamily: fontOption.cssStack } : undefined}
                      className={`a4-print-page a4-print-break ${
                        !isIllustratedLks ? 'a4-formal-doc leading-[1.15]' : ''
                      } bg-white rounded-xl border border-slate-300 shadow-sm p-5 sm:p-7 space-y-4 text-slate-900 print:border-0 print:shadow-none print:p-0`}
                    >
                      {/* PAGE HEADER */}
                      {isFirstPage ? (
                        isIllustratedLks ? (
                          <div className="grid grid-cols-1 md:grid-cols-12 print:grid-cols-12 gap-3 items-stretch">
                            {/* Left: Kop Sekolah + Banner Biru Dongker + Info Strip */}
                            <div className="md:col-span-8 print:col-span-8 flex flex-col justify-between gap-2">
                              <div className="flex items-center gap-3 border-b-2 border-slate-800 pb-2">
                                <div className="w-12 h-12 shrink-0 flex items-center justify-center">
                                  {config.kopSoal.logoDataUrl ? (
                                    <img
                                      src={config.kopSoal.logoDataUrl}
                                      alt="Logo Sekolah"
                                      className="w-full h-full object-contain"
                                    />
                                  ) : (
                                    <div className="w-12 h-12 rounded-xl bg-sky-100 border border-sky-300 flex items-center justify-center text-sky-800">
                                      <GraduationCap className="w-6 h-6" />
                                    </div>
                                  )}
                                </div>
                                <div className="flex-1 text-center min-w-0">
                                  {config.kopSoal.institutionLine1 && (
                                    <div className="text-[10px] font-extrabold uppercase tracking-wide text-slate-700">
                                      {config.kopSoal.institutionLine1}
                                    </div>
                                  )}
                                  {config.kopSoal.institutionLine2 && (
                                    <div className="text-[10.5px] font-black uppercase text-slate-800">
                                      {config.kopSoal.institutionLine2}
                                    </div>
                                  )}
                                  <div className="text-sm sm:text-base font-black uppercase text-slate-950 truncate">
                                    {config.schoolName || 'SD / SMP / SMA NEGERI NUSANTARA'}
                                  </div>
                                  {config.kopSoal.schoolAddress && (
                                    <div className="text-[9.5px] text-slate-600 truncate">
                                      {config.kopSoal.schoolAddress}
                                    </div>
                                  )}
                                </div>
                                {config.kopSoal.kopLayout === 'dual-logo' &&
                                  config.kopSoal.secondaryLogoDataUrl && (
                                    <img
                                      src={config.kopSoal.secondaryLogoDataUrl}
                                      alt="Logo Instansi"
                                      className="w-12 h-12 object-contain shrink-0"
                                    />
                                  )}
                              </div>

                              <div className="bg-sky-900 text-white rounded-xl px-3.5 py-2 text-center shadow-2xs">
                                <div className="text-xs sm:text-sm font-black uppercase tracking-wide">
                                  {config.kopSoal.examHeaderTitle || config.assessmentType}
                                </div>
                                <div className="text-[11px] font-bold text-sky-100">
                                  Tahun Ajaran {config.kopSoal.academicYear || '2026 / 2027'}
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-2 text-[11px] bg-sky-50 border border-sky-200 rounded-xl px-3 py-2 font-bold text-slate-800">
                                <div className="truncate">
                                  <span className="text-slate-500">Mata Pelajaran:</span> {config.subject}
                                </div>
                                <div className="truncate">
                                  <span className="text-slate-500">Waktu:</span>{' '}
                                  {config.kopSoal.durationText || '90 Menit'}
                                </div>
                                <div className="truncate">
                                  <span className="text-slate-500">Kelas:</span> {config.gradeLabel}
                                </div>
                                <div className="truncate">
                                  <span className="text-slate-500">Guru:</span>{' '}
                                  {config.teacherName || '-'}
                                </div>
                              </div>
                            </div>

                            {/* Right: Kotak Identitas Peserta Didik Biru */}
                            <div className="md:col-span-4 print:col-span-4 rounded-xl border-2 border-sky-700 overflow-hidden flex flex-col bg-sky-50/40">
                              <div className="bg-sky-800 text-white px-3 py-1.5 text-xs font-black flex items-center gap-1.5">
                                <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300 shrink-0" />
                                <span>Identitas Peserta Didik</span>
                              </div>
                              <div className="p-2.5 space-y-1.5 text-[11px] font-bold text-slate-700 flex-1 flex flex-col justify-center">
                                <div className="flex items-center justify-between gap-1 border-b border-slate-300 pb-0.5">
                                  <span>Nama</span>
                                  <span className="text-slate-400">: __________________</span>
                                </div>
                                <div className="flex items-center justify-between gap-1 border-b border-slate-300 pb-0.5">
                                  <span>Kelas</span>
                                  <span className="text-slate-400">: __________________</span>
                                </div>
                                <div className="flex items-center justify-between gap-1 border-b border-slate-300 pb-0.5">
                                  <span>No. Absen</span>
                                  <span className="text-slate-400">: __________________</span>
                                </div>
                                <div className="flex items-center justify-between gap-1 border-b border-slate-300 pb-0.5">
                                  <span>Tanggal</span>
                                  <span className="text-slate-400">: __________________</span>
                                </div>
                                <div className="flex items-center justify-between gap-1">
                                  <span>Skor/Nilai</span>
                                  <span className="text-slate-400">: __________________</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <>
                            {renderKopSoalHeader()}
                            {/* 1. Tabel Identitas Peserta Didik Standar SAS */}
                            <table className="w-full text-[11pt] border-collapse border border-slate-900 leading-[1.15]">
                              <tbody>
                                <tr>
                                  <td className="border border-slate-900 px-2.5 py-1 font-bold w-[22%] bg-slate-50">
                                    Nama Peserta Didik
                                  </td>
                                  <td className="border border-slate-900 px-2.5 py-1 w-[56%]">
                                    : ........................................................................
                                  </td>
                                  <td
                                    rowSpan={3}
                                    className="border border-slate-900 px-2.5 py-1 text-center align-middle w-[22%]"
                                  >
                                    <div className="text-[9.5pt] font-bold">NILAI / PARAF</div>
                                    <div className="h-7" />
                                  </td>
                                </tr>
                                <tr>
                                  <td className="border border-slate-900 px-2.5 py-1 font-bold bg-slate-50">
                                    Kelas / No. Absen
                                  </td>
                                  <td className="border border-slate-900 px-2.5 py-1">
                                    : {config.gradeLabel} / ............................................
                                  </td>
                                </tr>
                                <tr>
                                  <td className="border border-slate-900 px-2.5 py-1 font-bold bg-slate-50">
                                    Hari / Tanggal
                                  </td>
                                  <td className="border border-slate-900 px-2.5 py-1">
                                    : ........................................................................
                                  </td>
                                </tr>
                              </tbody>
                            </table>

                            {/* 2. Kotak Petunjuk Pengerjaan */}
                            <div className="border border-slate-900 bg-slate-50/70 px-3 py-2 text-[10.5pt] leading-[1.15]">
                              <div className="font-bold uppercase mb-0.5">Petunjuk Pengerjaan:</div>
                              <ol className="list-decimal pl-5 space-y-0.5">
                                <li>Berdoalah sebelum mulai mengerjakan soal.</li>
                                <li>Tulislah identitas diri pada kolom yang tersedia di atas.</li>
                                <li>
                                  Periksa dan bacalah soal (No. 1–{totalQuestionCount}) dengan teliti sebelum menjawab.
                                </li>
                                <li>Dahulukan soal yang dianggap mudah dan periksa kembali sebelum dikumpulkan.</li>
                              </ol>
                            </div>
                          </>
                        )
                      ) : (
                        <div className="flex items-center justify-between gap-2 bg-sky-900 text-white rounded-xl px-3.5 py-2 text-[11px] font-bold">
                          <span>
                            LEMBAR {sheetNumber} DARI {totalSheets} ·{' '}
                            {config.kopSoal.examHeaderTitle || config.assessmentType} · {config.subject} (
                            {config.gradeLabel})
                          </span>
                          <span className="text-sky-100">
                            Nama: ____________________ · Nilai: ____
                          </span>
                        </div>
                      )}

                      {/* Ringkasan Tabel A. Kisi-Kisi Penyusunan Soal pada Lembar 1 (persis contoh foto) */}
                      {isFirstPage && isIllustratedLks && config.includeKisiKisi && (
                        <div className="rounded-xl border-2 border-sky-700 overflow-hidden">
                          <div className="bg-sky-800 text-white px-3 py-1.5 text-xs font-black flex items-center justify-between">
                            <span>A. Kisi-Kisi Penyusunan Soal</span>
                            <span className="text-[10px] font-semibold text-sky-100">
                              {totalQuestionCount} Butir Terpetakan
                            </span>
                          </div>
                          <div className="overflow-x-auto print:overflow-visible">
                            <table className="w-full text-[10.5px] border-collapse">
                              <thead className="bg-sky-50 text-sky-950">
                                <tr>
                                  <th className="border-b border-r border-sky-200 px-2 py-1 text-center w-10">No</th>
                                  <th className="border-b border-r border-sky-200 px-2 py-1 text-left">Tujuan Pembelajaran / Indikator</th>
                                  <th className="border-b border-r border-sky-200 px-2 py-1 text-left">Materi Pokok</th>
                                  <th className="border-b border-r border-sky-200 px-2 py-1 text-center">Bentuk</th>
                                  <th className="border-b border-r border-sky-200 px-2 py-1 text-center">Level</th>
                                  <th className="border-b border-r border-sky-200 px-2 py-1 text-center">Kesulitan</th>
                                  <th className="border-b border-sky-200 px-2 py-1 text-left">Stimulus Visual</th>
                                </tr>
                              </thead>
                              <tbody>
                                {structuredPreviewQuestions.slice(0, 3).map((k) => (
                                  <tr key={k.number} className="border-b border-sky-100">
                                    <td className="border-r border-sky-100 px-2 py-1 text-center font-bold">
                                      {k.number}
                                    </td>
                                    <td className="border-r border-sky-100 px-2 py-1">{k.indicator}</td>
                                    <td className="border-r border-sky-100 px-2 py-1">{config.topic}</td>
                                    <td className="border-r border-sky-100 px-2 py-1 text-center">{k.sectionCode}</td>
                                    <td className="border-r border-sky-100 px-2 py-1 text-center font-bold">{k.level}</td>
                                    <td className="border-r border-sky-100 px-2 py-1 text-center">{k.difficultyLabel}</td>
                                    <td className="px-2 py-1">{k.visualRole ? getVisualRoleTitle(k.visualRole) : 'Teks'}</td>
                                  </tr>
                                ))}
                                {structuredPreviewQuestions.length > 3 && (
                                  <tr className="bg-sky-50/40 text-slate-500">
                                    <td colSpan={7} className="px-2 py-1 text-center italic font-semibold">
                                      ... Menampilkan 3 ringkasan indikator teratas (Tabel Kisi-Kisi lengkap No. 1–{totalQuestionCount} tersedia di Tab Kisi-Kisi)
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* Ringkasan Tabel A. Kisi-Kisi Penyusunan Soal pada Lembar 1 (Formal SAS Mode) */}
                      {isFirstPage && !isIllustratedLks && config.includeKisiKisi && (
                        <div className="space-y-1.5 leading-[1.15]">
                          <div className="text-[12pt] font-bold uppercase border-b-2 border-slate-900 pb-0.5 flex items-center justify-between">
                            <span>A. KISI-KISI PENYUSUNAN SOAL ({totalQuestionCount} BUTIR)</span>
                            <span className="text-[10pt] font-normal">
                              {fontOption.shortName} 12pt · {paperSpec.label}
                            </span>
                          </div>
                          <div className="overflow-x-auto print:overflow-visible">
                            <table className="w-full text-[10pt] border-collapse border border-slate-900">
                              <thead className="bg-slate-100">
                                <tr>
                                  <th className="border border-slate-900 px-2 py-1 text-center w-9">No</th>
                                  <th className="border border-slate-900 px-2 py-1 text-left">Indikator Pencapaian</th>
                                  <th className="border border-slate-900 px-2 py-1 text-left">Bentuk Soal</th>
                                  <th className="border border-slate-900 px-2 py-1 text-center w-12">Level</th>
                                  <th className="border border-slate-900 px-2 py-1 text-center w-16">Kesulitan</th>
                                  <th className="border border-slate-900 px-2 py-1 text-center w-12">Bobot</th>
                                </tr>
                              </thead>
                              <tbody>
                                {structuredPreviewQuestions.map((k) => (
                                  <tr key={k.number}>
                                    <td className="border border-slate-900 px-2 py-0.5 text-center font-bold">
                                      {k.number}
                                    </td>
                                    <td className="border border-slate-900 px-2 py-0.5">{k.indicator}</td>
                                    <td className="border border-slate-900 px-2 py-0.5">{k.typeLabel}</td>
                                    <td className="border border-slate-900 px-2 py-0.5 text-center">{k.level}</td>
                                    <td className="border border-slate-900 px-2 py-0.5 text-center">{k.difficultyLabel}</td>
                                    <td className="border border-slate-900 px-2 py-0.5 text-center">{k.scoreWeight}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* Section Banner Naskah Soal */}
                      {isIllustratedLks ? (
                        <div className="bg-sky-800 text-white px-3.5 py-1.5 rounded-xl flex items-center justify-between text-xs font-black">
                          <span>
                            B. Naskah Soal (No. {pageItems[0].number} – {pageItems[pageItems.length - 1].number} dari {totalQuestionCount} Soal)
                          </span>
                          <span className="text-[10.5px] font-bold text-sky-100">
                            Lembar {sheetNumber} / {totalSheets}
                          </span>
                        </div>
                      ) : (
                        <div className="text-[12pt] font-bold uppercase tracking-wide text-slate-950 border-b-2 border-slate-900 pb-0.5 flex items-center justify-between leading-[1.15]">
                          <span>
                            {config.includeKisiKisi ? 'B. ' : ''}NASKAH SOAL (NO. {pageItems[0].number}–{pageItems[pageItems.length - 1].number})
                          </span>
                          <span className="text-[10.5pt] font-normal text-slate-700">
                            Halaman {sheetNumber} dari {totalSheets}
                          </span>
                        </div>
                      )}

                      {/* Questions Container */}
                      <div className={isIllustratedLks ? 'space-y-4' : 'space-y-3 leading-[1.15]'}>
                        {groupedSections.map((sec, secIdx) => {
                          const globalRoman =
                            naskahSectionRomanMap.get(sec.typeLabel) ||
                            romanNumerals[secIdx % romanNumerals.length];
                          return (
                          <div key={`${sec.typeLabel}-${secIdx}`} className="space-y-2.5">
                            {isIllustratedLks ? (
                              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-xs font-black">
                                <span>
                                  {globalRoman}. {sec.typeLabel} (
                                  {sec.items[0].number}
                                  {sec.items.length > 1 ? ` – ${sec.items[sec.items.length - 1].number}` : ''})
                                </span>
                              </div>
                            ) : (
                              <div className="text-[12pt] font-bold text-slate-950 pt-1">
                                {globalRoman}. {sec.typeLabel} (Nomor {sec.items[0].number}
                                {sec.items.length > 1 ? ` – ${sec.items[sec.items.length - 1].number}` : ''})
                              </div>
                            )}

                            <div
                              className={
                                isIllustratedLks
                                  ? 'grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-3'
                                  : 'space-y-3'
                              }
                            >
                              {sec.items.map((q) => (
                                <div
                                  key={q.number}
                                  className="question-print-card p-3 rounded-xl border border-slate-200 bg-white space-y-2 break-inside-avoid"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-bold text-slate-500">
                                    <span>
                                      No. {q.number} · {q.typeLabel} · {q.level}
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                      <span>
                                        {q.difficultyLabel} · Bobot {q.scoreWeight}
                                      </span>
                                      {!q.visualRole && !customQuestionImages[q.number] && (
                                        <button
                                          type="button"
                                          data-html2canvas-ignore="true"
                                          onClick={() => {
                                            setPendingUploadQuestionNo(q.number);
                                            questionImageInputRef.current?.click();
                                          }}
                                          className="print:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10px] font-extrabold transition"
                                          title={`Upload gambar untuk Soal #${q.number}`}
                                        >
                                          <ImagePlus className="w-3 h-3" />
                                          <span>+ Gambar</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {q.visualRole ? (
                                    <ExamVisualRenderer
                                      visualRole={q.visualRole}
                                      designStyleLabel={config.imageDesignStyle}
                                      questionNumber={q.number}
                                      subject={config.subject}
                                      topic={config.topic}
                                      gradeLabel={config.gradeLabel}
                                      compact
                                      formalPrint={!isIllustratedLks}
                                      customImageDataUrl={customQuestionImages[q.number]}
                                      onUploadCustomImage={(file) =>
                                        handleUploadQuestionImage(q.number, file)
                                      }
                                      onRemoveCustomImage={() =>
                                        handleRemoveQuestionImage(q.number)
                                      }
                                    />
                                  ) : customQuestionImages[q.number] ? (
                                    <div className="my-2 rounded-xl border border-slate-200 bg-white p-2 space-y-2">
                                      <img
                                        src={customQuestionImages[q.number]}
                                        alt={`Gambar Soal ${q.number}`}
                                        className="w-full max-h-48 object-contain rounded-lg"
                                      />
                                      <div
                                        data-html2canvas-ignore="true"
                                        className="print:hidden flex flex-wrap items-center gap-1.5"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setPendingUploadQuestionNo(q.number);
                                            questionImageInputRef.current?.click();
                                          }}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-[10.5px] font-extrabold transition"
                                        >
                                          <Upload className="w-3 h-3" />
                                          <span>Ganti Gambar</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveQuestionImage(q.number)}
                                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[10.5px] font-bold transition"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                          <span>Hapus</span>
                                        </button>
                                      </div>
                                    </div>
                                  ) : null}

                                  <p className="text-[12px] font-semibold text-slate-900 leading-relaxed">
                                    <span className="font-black text-sky-900 mr-1">{q.number}.</span>
                                    {q.stem}
                                  </p>

                                  {q.dataTable && (
                                    <table className="w-full text-[10.5px] border-collapse border border-sky-200">
                                      <thead className="bg-sky-50 text-sky-950">
                                        <tr>
                                          {q.dataTable.headers.map((h, hIdx) => (
                                            <th
                                              key={hIdx}
                                              className="border border-sky-200 px-2 py-1 text-left font-bold"
                                            >
                                              {h}
                                            </th>
                                          ))}
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {q.dataTable.rows.map((row, rIdx) => (
                                          <tr key={rIdx}>
                                            {row.map((cell, cIdx) => (
                                              <td
                                                key={cIdx}
                                                className="border border-sky-200 px-2 py-1 text-slate-700"
                                              >
                                                {cell}
                                              </td>
                                            ))}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  )}

                                  {q.options ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-2.5 gap-y-1 pt-0.5 text-[11px] text-slate-800">
                                      {q.options.map((opt) => (
                                        <div key={opt} className="leading-snug">
                                          {opt}
                                        </div>
                                      ))}
                                    </div>
                                  ) : !q.dataTable ? (
                                    <div className="pt-2 border-t border-dashed border-slate-300 text-[10.5px] text-slate-400">
                                      Jawaban: __________________________________________
                                    </div>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                          </div>
                          );
                        })}
                      </div>

                      {/* PAGE FOOTER */}
                      {isLastPage && isIllustratedLks ? (
                        <div className="rounded-xl bg-gradient-to-r from-sky-50 via-indigo-50 to-amber-50 border-2 border-sky-300 px-4 py-2.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <Star className="w-5 h-5 text-amber-500 fill-amber-400 shrink-0" />
                            <div>
                              <div className="text-xs font-black text-sky-950">
                                Selamat Mengerjakan!
                              </div>
                              <div className="text-[11px] font-semibold text-sky-800">
                                Raih Prestasi dengan Jujur, Teliti, dan Percaya Diri!
                              </div>
                            </div>
                          </div>
                          <div className="text-[10.5px] font-black text-sky-900 text-right shrink-0">
                            Lembar {sheetNumber} dari {totalSheets}
                          </div>
                        </div>
                      ) : (
                        <div className="border-t border-slate-200 pt-2 flex items-center justify-between text-[10.5px] font-bold text-slate-500">
                          <span>
                            {config.schoolName || 'Asesmen Pendidikan'} · {config.subject} ({config.gradeLabel})
                          </span>
                          <span>
                            Halaman {sheetNumber} dari {totalSheets}
                            {!isLastPage ? ' — Lanjut ke Lembar Berikutnya ➔' : ' (Akhir Naskah)'}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: KISI-KISI SOAL LENGKAP (MULTI-LEMBAR A4) */}
          {outputTab === 'kisi' && (
            <div
              ref={kisiSheetRef}
              style={{ '--doc-font-family': fontOption.cssStack } as React.CSSProperties}
              className="space-y-6 bg-slate-100 p-2 sm:p-4 rounded-2xl print:bg-white print:p-0 print:rounded-none print:space-y-0"
            >
              {kisiPages.map((pageRows, pageIdx) => {
                const sheetNum = pageIdx + 1;
                const totalKisiSheets = kisiPages.length;
                return (
                  <div
                    key={sheetNum}
                    className={`a4-print-page a4-print-break ${
                      (config.sheetLayoutMode || 'illustrated-lks') === 'formal-exam'
                        ? 'a4-formal-doc'
                        : ''
                    } bg-white rounded-xl border border-slate-300 shadow-sm p-6 sm:p-8 space-y-4 text-slate-900 print:border-0 print:shadow-none print:p-0`}
                  >
                    {sheetNum === 1 ? (
                      <>
                        {renderKopSoalHeader('KISI-KISI PENYUSUNAN SOAL ASESMEN')}
                        <div className="flex flex-wrap gap-2 text-[11px]">
                          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 font-bold text-indigo-900">
                            Total Soal: {totalQuestionCount} Butir ({totalMaxScore} Poin)
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 font-bold text-emerald-900">
                            Level Kognitif: {config.cognitiveLevels.join(', ')}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 font-bold text-amber-900">
                            Kesulitan: Mudah {config.difficulty.mudah}% · Sedang {config.difficulty.sedang}% · Sulit {config.difficulty.sulit}%
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="bg-sky-900 text-white rounded-xl px-3.5 py-2 text-xs font-black flex items-center justify-between">
                        <span>KISI-KISI LANJUTAN — {config.subject} ({config.gradeLabel})</span>
                        <span>Lembar {sheetNum} dari {totalKisiSheets}</span>
                      </div>
                    )}

                    <div className="overflow-x-auto print:overflow-visible">
                      <table className="w-full text-[11px] border-collapse border border-slate-300">
                        <thead className="bg-sky-50 text-sky-950">
                          <tr>
                            <th className="border border-slate-300 px-2 py-1.5 text-center w-10">No</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-left">Tujuan Pembelajaran / Indikator Pencapaian</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-left">Bentuk Soal</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center">Level</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center">Kesulitan</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center">Bobot</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-left">Stimulus &amp; Gaya Desain Gambar</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pageRows.map((item) => (
                            <tr key={item.number}>
                              <td className="border border-slate-300 px-2 py-1.5 text-center font-bold tabular-nums">
                                {item.number}
                              </td>
                              <td className="border border-slate-300 px-2 py-1.5">{item.indicator}</td>
                              <td className="border border-slate-300 px-2 py-1.5 font-semibold">{item.typeLabel}</td>
                              <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">
                                {item.level}
                              </td>
                              <td className="border border-slate-300 px-2 py-1.5 text-center">
                                {item.difficultyLabel}
                              </td>
                              <td className="border border-slate-300 px-2 py-1.5 text-center font-bold tabular-nums">
                                {item.scoreWeight}
                              </td>
                              <td className="border border-slate-300 px-2 py-1.5 text-[10.5px]">
                                {item.visualRole ? item.visualLabel : 'Teks / Non-Visual'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="text-[10.5px] font-bold text-slate-500 flex items-center justify-between pt-1">
                      <span>Tujuan Pembelajaran: {config.learningObjective || config.topic}</span>
                      <span>Lembar {sheetNum}/{totalKisiSheets}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 4: KUNCI JAWABAN, PEMBAHASAN DETAIL MENYELURUH & RUBRIK KKTP (MULTI-LEMBAR A4) */}
          {outputTab === 'kunci' && (
            <div
              ref={kunciSheetRef}
              style={{ '--doc-font-family': fontOption.cssStack } as React.CSSProperties}
              className="space-y-6 bg-slate-100 p-2 sm:p-4 rounded-2xl print:bg-white print:p-0 print:rounded-none print:space-y-0"
            >
              {kunciPages.map((pageItems, pageIdx) => {
                const sheetNum = pageIdx + 1;
                const totalKunciSheets = kunciPages.length;
                return (
                  <div
                    key={sheetNum}
                    className={`a4-print-page a4-print-break ${
                      (config.sheetLayoutMode || 'illustrated-lks') === 'formal-exam'
                        ? 'a4-formal-doc'
                        : ''
                    } bg-white rounded-xl border border-slate-300 shadow-sm p-6 sm:p-8 space-y-4 text-slate-900 print:border-0 print:shadow-none print:p-0`}
                  >
                    {sheetNum === 1 ? (
                      <>
                        {renderKopSoalHeader('KUNCI JAWABAN & PEMBAHASAN DETAIL MENYELURUH')}

                        {/* Tabel Rekap Kunci Jawaban Cepat (Ringkas untuk Koreksi Guru) */}
                        <div className="space-y-2">
                          <div className="text-xs font-black text-emerald-950 flex items-center justify-between">
                            <span>1. Rekap Kunci Jawaban Cepat &amp; Bobot Skor ({totalQuestionCount} Soal)</span>
                            <span className="text-[11px] font-bold text-emerald-700">
                              Skor Maksimal: {totalMaxScore} Poin
                            </span>
                          </div>
                          <div className="overflow-x-auto print:overflow-visible">
                            <table className="w-full text-[11px] border-collapse border border-slate-300">
                              <thead className="bg-emerald-50 text-emerald-950">
                                <tr>
                                  <th className="border border-slate-300 px-2 py-1 text-center w-10">No</th>
                                  <th className="border border-slate-300 px-2 py-1 text-left">Bentuk Soal</th>
                                  <th className="border border-slate-300 px-2 py-1 text-center">Level</th>
                                  <th className="border border-slate-300 px-2 py-1 text-center">Kunci Jawaban</th>
                                  <th className="border border-slate-300 px-2 py-1 text-center">Bobot</th>
                                </tr>
                              </thead>
                              <tbody>
                                {structuredPreviewQuestions.map((item) => (
                                  <tr key={item.number}>
                                    <td className="border border-slate-300 px-2 py-1 text-center font-bold tabular-nums">
                                      {item.number}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1">{item.typeLabel}</td>
                                    <td className="border border-slate-300 px-2 py-1 text-center font-semibold">
                                      {item.level}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1 text-center font-black text-emerald-800">
                                      {item.answerKey}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1 text-center font-bold tabular-nums">
                                      {item.scoreWeight}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {config.includeScoringRubric && (
                          <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-[11px] space-y-1">
                            <div className="font-black text-emerald-950">
                              Pedoman Penskoran, Rumus Nilai &amp; KKTP
                            </div>
                            <div>
                              <strong>Rumus Nilai Akhir</strong> = (Skor Perolehan / {totalMaxScore}) × 100
                            </div>
                            <div className="text-slate-700">
                              KKTP: ≥ 86 (Mahir / Pengayaan) · 75–85 (Tuntas / Cakap) · &lt; 75 (Remedial Terbimbing)
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="bg-emerald-800 text-white rounded-xl px-3.5 py-2 text-xs font-black flex items-center justify-between">
                        <span>
                          PEMBAHASAN DETAIL LANJUTAN — {config.subject} ({config.gradeLabel})
                        </span>
                        <span>
                          Lembar {sheetNum} dari {totalKunciSheets}
                        </span>
                      </div>
                    )}

                    {/* Pembahasan Langkah Demi Langkah Detail Menyeluruh Per Nomor */}
                    <div className="space-y-2.5">
                      <div className="text-xs font-black text-slate-900 border-b border-slate-200 pb-1">
                        2. Pembahasan Detail Menyeluruh (No. {pageItems[0].number} – {pageItems[pageItems.length - 1].number})
                      </div>
                      <div className="space-y-2.5">
                        {pageItems.map((item) => (
                          <div
                            key={item.number}
                            className="question-print-card p-3 rounded-xl border border-emerald-200 bg-emerald-50/25 space-y-1.5 text-[11.5px]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-1">
                              <span className="font-black text-slate-900">
                                Soal #{item.number} · {item.typeLabel} ({item.level} · {item.difficultyLabel})
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10.5px] font-black">
                                  Kunci: {item.answerKey}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10.5px] font-bold">
                                  Bobot {item.scoreWeight} Poin
                                </span>
                              </div>
                            </div>
                            <div>
                              <strong className="text-emerald-950">Konsep Inti:</strong>{' '}
                              <span className="text-slate-800">{item.coreConcept}</span>
                            </div>
                            <div>
                              <strong className="text-emerald-950">Langkah Analisis Penyelesaian:</strong>
                              <ol className="list-decimal pl-5 mt-0.5 space-y-0.5 text-slate-800">
                                {item.stepAnalysis.map((st, sIdx) => (
                                  <li key={sIdx}>{st}</li>
                                ))}
                              </ol>
                            </div>
                            <div className="text-[11px] text-slate-700 bg-white/80 rounded-lg px-2.5 py-1 border border-emerald-100">
                              <strong className="text-slate-900">Evaluasi Pengecoh / Rubrik:</strong>{' '}
                              {item.distractorNotes}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="text-[10.5px] font-bold text-slate-500 flex items-center justify-between pt-1">
                      <span>Pegangan Guru · {config.schoolName || 'Sekolah'}</span>
                      <span>Lembar {sheetNum} dari {totalKunciSheets}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 5: PROMPT HASIL JADI LEMBAR SOAL BERGAMBAR A4 & PROMPT GAMBAR STIMULUS */}
          {outputTab === 'prompt-gambar' && (
            <div className="space-y-5">
              {/* Prompt Hasil Jadi Lembar Soal Bergambar A4 (Seperti Contoh Foto · Split Multi-Lembar) */}
              <div className="rounded-2xl border-2 border-sky-200 bg-sky-50/70 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <div className="text-xs sm:text-sm font-black text-sky-950 flex items-center gap-1.5">
                      <LayoutGrid className="w-4 h-4 text-sky-600 shrink-0" />
                      <span>
                        Prompt Hasil Jadi Lembar Soal Bergambar {paperSpec.label} (Gaya Foto · {illustratedSheetPrompts.length} Lembar)
                      </span>
                    </div>
                    <p className="text-[11px] text-sky-800 mt-0.5">
                      Salin prompt per lembar ini ke AI Image/Design (Gemini Imagen, ChatGPT 4o, Canva AI) untuk membuat tampilan lembar soal jadi bergambar seperti contoh foto ({totalQuestionCount} soal dibagi menjadi {illustratedSheetPrompts.length} lembar {paperSpec.label}).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const allSheets = illustratedSheetPrompts
                        .map(
                          (sp) =>
                            `=== LEMBAR ${sp.sheetNumber}/${sp.totalSheets} (${sp.questionRangeLabel}) ===\n${sp.promptText}`
                        )
                        .join('\n\n');
                      navigator.clipboard.writeText(allSheets);
                      setCopiedVisualPromptId('ALL_SHEETS');
                      setTimeout(() => setCopiedVisualPromptId(''), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    {copiedVisualPromptId === 'ALL_SHEETS' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Semua Lembar Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Semua Prompt Lembar</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {illustratedSheetPrompts.map((sp) => {
                    const keyId = `sheet-${sp.sheetNumber}`;
                    return (
                      <div
                        key={keyId}
                        className="p-3.5 rounded-2xl border border-sky-200 bg-white space-y-2 shadow-2xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full bg-sky-800 text-white text-[10.5px] font-black">
                              Lembar {sp.sheetNumber} / {sp.totalSheets}
                            </span>
                            <span className="text-xs font-extrabold text-slate-900">
                              {sp.questionRangeLabel} · Gaya #{activeDesignStyle.index}: {activeDesignStyle.label}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(sp.promptText);
                              setCopiedVisualPromptId(keyId);
                              setTimeout(() => setCopiedVisualPromptId(''), 2000);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-[11px] font-bold"
                          >
                            {copiedVisualPromptId === keyId ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-700">Tersalin!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Salin Prompt Lembar {sp.sheetNumber}</span>
                              </>
                            )}
                          </button>
                        </div>
                        <div className="bg-slate-900 text-slate-100 rounded-xl p-3 text-[11.5px] leading-relaxed">
                          <pre className="whitespace-pre-wrap font-sans">{sp.promptText}</pre>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bagian 2: Prompt Gambar Stimulus Per Butir Soal */}
              <div className="bg-purple-50 border border-purple-200 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <div className="text-xs font-extrabold text-purple-950">
                    Hasil Gambar &amp; Prompt Stimulus Per Soal ({structuredPreviewQuestions.filter((q) => q.visualRole).length} Soal · Gaya #{activeDesignStyle.index}: {activeDesignStyle.label})
                  </div>
                  <p className="text-[11px] text-purple-800 mt-0.5">
                    Unduh langsung hasil gambar PNG sesuai gaya desain terpilih atau salin prompt gambar untuk menghasilkan variasi ilustrasi di AI pilihan Anda.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const allImgPrompts = structuredPreviewQuestions
                      .filter((q) => q.visualRole)
                      .map((q) => `=== SOAL #${q.number} (${q.visualLabel}) ===\n${q.imagePrompt}`)
                      .join('\n\n');
                    navigator.clipboard.writeText(
                      allImgPrompts || 'Belum ada soal visual yang aktif. Naikkan jumlah Ilustrasi AI / Diagram / Peta Konsep.'
                    );
                    setCopiedVisualPromptId('ALL');
                    setTimeout(() => setCopiedVisualPromptId(''), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold whitespace-nowrap shrink-0"
                >
                  {copiedVisualPromptId === 'ALL' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Semua Prompt Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Semua Prompt Stimulus</span>
                    </>
                  )}
                </button>
              </div>

              {structuredPreviewQuestions.filter((q) => q.visualRole).length === 0 ? (
                <div className="p-6 text-center rounded-2xl border border-dashed border-slate-300 text-xs text-slate-500">
                  Belum ada soal bergambar. Naikkan jumlah pada <strong>Ilustrasi AI</strong>, <strong>Diagram/Grafik</strong>, atau <strong>Peta Konsep</strong> untuk melihat hasil gambar &amp; prompt gambarnya.
                </div>
              ) : (
                <div className="space-y-3">
                  {structuredPreviewQuestions
                    .filter((q) => q.visualRole)
                    .map((q) => (
                      <div
                        key={q.number}
                        className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black text-slate-900">
                            Soal #{q.number} · {q.visualLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(q.imagePrompt);
                              setCopiedVisualPromptId(String(q.number));
                              setTimeout(() => setCopiedVisualPromptId(''), 2000);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-slate-800"
                          >
                            {copiedVisualPromptId === String(q.number) ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-700">Tersalin</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Salin Prompt Gambar</span>
                              </>
                            )}
                          </button>
                        </div>

                        <ExamVisualRenderer
                          visualRole={q.visualRole!}
                          designStyleLabel={config.imageDesignStyle}
                          questionNumber={q.number}
                          subject={config.subject}
                          topic={config.topic}
                          gradeLabel={config.gradeLabel}
                          compact
                          customImageDataUrl={customQuestionImages[q.number]}
                          onUploadCustomImage={(file) =>
                            handleUploadQuestionImage(q.number, file)
                          }
                          onRemoveCustomImage={() => handleRemoveQuestionImage(q.number)}
                        />

                        <div className="bg-slate-900 text-slate-100 rounded-xl p-3 text-[11.5px] leading-relaxed">
                          <pre className="whitespace-pre-wrap font-sans">{q.imagePrompt}</pre>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: PROMPT SOAL LENGKAP UNTUK CLAUDE AI & SEMUA AI (DENGAN INSTRUKSI WORDBOOK A4 SIAP DOWNLOAD) */}
          {outputTab === 'prompt' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 bg-amber-50 border border-amber-200 rounded-xl p-3">
                <span>
                  Prompt Dokumen Wordbook A4 &amp; Gaya Gambar <strong>{activeDesignStyle.label}</strong> ini dioptimalkan untuk{' '}
                  <strong>{AI_MODELS_LIST.find((m) => m.id === config.targetAI)?.name}</strong> (Rekomendasi: Claude AI).
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(fullPrompt);
                      setCopiedPrompt(true);
                      setTimeout(() => setCopiedPrompt(false), 2000);
                    }}
                    className="px-3 py-1 rounded-lg bg-slate-900 text-white font-bold"
                  >
                    {copiedPrompt ? 'Tersalin!' : 'Salin Prompt'}
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenInSelectedAI}
                    className="px-3 py-1 rounded-lg bg-amber-600 text-white font-bold"
                  >
                    Buka di {config.targetAI.toUpperCase()}
                  </button>
                </div>
              </div>

              <div className="bg-slate-900 text-slate-100 rounded-2xl p-4 sm:p-5 text-xs sm:text-[13px] leading-relaxed overflow-x-auto">
                <pre className="whitespace-pre-wrap font-sans">{fullPrompt}</pre>
              </div>
            </div>
          )}

          {/* TAB 7: KUIS INTERAKTIF */}
          {outputTab === 'kuis' && (
            <ExamQuizTab
              questions={structuredPreviewQuestions}
              config={config}
              customQuestionImages={customQuestionImages}
            />
          )}

          {/* TAB 8: ANALISIS BUTIR SOAL */}
          {outputTab === 'analisis' && (
            <ExamAnalysisTab
              questions={structuredPreviewQuestions}
              config={config}
              totalMaxScore={totalMaxScore}
              pdfChapters={pdfAnalysis?.chapters}
            />
          )}

          {/* TAB 9: KARTU SOAL RESMI */}
          {outputTab === 'kartu' && (
            <ExamKartuSoalTab
              kartuRef={kartuSheetRef}
              questions={structuredPreviewQuestions}
              config={config}
              fontOption={fontOption}
              paperSpec={paperSpec}
              curriculumTitle={activeCurriculum.descTitle}
              customQuestionImages={customQuestionImages}
            />
          )}

          {/* TAB 10: LEMBAR JAWABAN KOMPUTER (LJK) */}
          {outputTab === 'ljk' && (
            <ExamLjkTab
              ljkRef={ljkSheetRef}
              questions={structuredPreviewQuestions}
              config={config}
              fontOption={fontOption}
              paperSpec={paperSpec}
            />
          )}
        </div>

        {/* BUNDLE PRINT OVERLAY (Cetak Soal + Kunci Jawaban Sekaligus Langsung — Format SAS) */}
        {bundlePrintMode === 'soal-kunci' && (
          <div
            ref={bundlePrintRef}
            style={{ '--doc-font-family': fontOption.cssStack } as React.CSSProperties}
            className="hidden print:block print-bundle-only space-y-0"
          >
            {naskahPages.map((pageItems, pIdx) => (
              <div
                key={`b-soal-${pIdx}`}
                style={{ fontFamily: fontOption.cssStack }}
                className="a4-print-page a4-print-break a4-formal-doc space-y-3 text-slate-900 leading-[1.15]"
              >
                {pIdx === 0 ? (
                  renderKopSoalHeader()
                ) : (
                  <div className="bg-sky-900 text-white px-3 py-1.5 rounded text-xs font-black flex justify-between">
                    <span>LEMBAR {pIdx + 1} DARI {naskahPages.length} · {config.subject} ({config.gradeLabel})</span>
                    <span>Nama: __________________ · Nilai: ____</span>
                  </div>
                )}
                {pIdx === 0 && (
                  <>
                    <table className="w-full text-[11pt] border-collapse border border-slate-900">
                      <tbody>
                        <tr>
                          <td className="border border-slate-900 px-2 py-1 font-bold w-[24%] bg-slate-50">
                            Nama Peserta Didik
                          </td>
                          <td className="border border-slate-900 px-2 py-1 w-[54%]">
                            : ........................................................................
                          </td>
                          <td rowSpan={3} className="border border-slate-900 px-2 py-1 text-center w-[22%]">
                            <div className="text-[9.5pt] font-bold">NILAI / PARAF</div>
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-900 px-2 py-1 font-bold bg-slate-50">
                            Kelas / No. Absen
                          </td>
                          <td className="border border-slate-900 px-2 py-1">
                            : {config.gradeLabel} / ............................................
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-900 px-2 py-1 font-bold bg-slate-50">
                            Hari / Tanggal
                          </td>
                          <td className="border border-slate-900 px-2 py-1">
                            : ........................................................................
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    <div className="border border-slate-900 px-3 py-1.5 text-[10.5pt] bg-slate-50/70">
                      <b>Petunjuk Pengerjaan:</b> 1) Berdoalah sebelum mengerjakan. 2) Tulis identitas di atas. 3) Periksa kelengkapan nomor soal 1–{totalQuestionCount}. 4) Dahulukan soal yang mudah.
                    </div>
                  </>
                )}
                <div className="space-y-2.5">
                  {pageItems.map((q) => (
                    <div key={q.number} className="question-print-card p-2.5 border border-slate-200 rounded-lg space-y-1.5">
                      <div className="text-[10px] font-bold text-slate-500">
                        No. {q.number} · {q.typeLabel} · {q.level}
                      </div>
                      {q.visualRole ? (
                        <ExamVisualRenderer
                          visualRole={q.visualRole}
                          designStyleLabel={config.imageDesignStyle}
                          questionNumber={q.number}
                          subject={config.subject}
                          topic={config.topic}
                          gradeLabel={config.gradeLabel}
                          compact
                          showDownload={false}
                          customImageDataUrl={customQuestionImages[q.number]}
                        />
                      ) : customQuestionImages[q.number] ? (
                        <img
                          src={customQuestionImages[q.number]}
                          alt={`Gambar Soal ${q.number}`}
                          className="w-full max-h-40 object-contain rounded"
                        />
                      ) : null}
                      <p className="text-[11.5px] font-semibold">
                        <strong>{q.number}.</strong> {q.stem}
                      </p>
                      {q.options && (
                        <div className="grid grid-cols-2 gap-1 text-[10.5px]">
                          {q.options.map((opt) => (
                            <div key={opt}>{opt}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {kunciPages.map((pageItems, pIdx) => (
              <div key={`b-kunci-${pIdx}`} className="a4-print-page a4-print-break space-y-3 text-slate-900">
                {pIdx === 0 ? (
                  renderKopSoalHeader('KUNCI JAWABAN & PEMBAHASAN DETAIL')
                ) : (
                  <div className="bg-emerald-800 text-white px-3 py-1.5 rounded text-xs font-black flex justify-between">
                    <span>PEMBAHASAN LANJUTAN — {config.subject}</span>
                    <span>Hal {pIdx + 1}/{kunciPages.length}</span>
                  </div>
                )}
                {pIdx === 0 && (
                  <table className="w-full text-[10.5px] border-collapse border border-slate-300">
                    <thead className="bg-emerald-50">
                      <tr>
                        <th className="border border-slate-300 px-2 py-1">No</th>
                        <th className="border border-slate-300 px-2 py-1 text-left">Bentuk</th>
                        <th className="border border-slate-300 px-2 py-1">Kunci</th>
                        <th className="border border-slate-300 px-2 py-1">Bobot</th>
                      </tr>
                    </thead>
                    <tbody>
                      {structuredPreviewQuestions.map((it) => (
                        <tr key={it.number}>
                          <td className="border border-slate-300 px-2 py-0.5 text-center font-bold">{it.number}</td>
                          <td className="border border-slate-300 px-2 py-0.5">{it.typeLabel}</td>
                          <td className="border border-slate-300 px-2 py-0.5 text-center font-black">{it.answerKey}</td>
                          <td className="border border-slate-300 px-2 py-0.5 text-center">{it.scoreWeight}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <div className="space-y-2">
                  {pageItems.map((item) => (
                    <div key={item.number} className="question-print-card p-2.5 border border-emerald-200 rounded-lg text-[11px] space-y-1">
                      <div className="font-black">
                        Soal #{item.number} ({item.typeLabel}) — Kunci: {item.answerKey} (Bobot {item.scoreWeight})
                      </div>
                      <div><strong>Konsep:</strong> {item.coreConcept}</div>
                      <div><strong>Analisis:</strong> {item.stepAnalysis.join(' → ')}</div>
                      <div><strong>Catatan:</strong> {item.distractorNotes}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SHARE & COLLABORATION MODAL */}
      {showShareModal && sharePayload && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                  <Share2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black">
                    Bagikan &amp; Kolaborasi Sesama Guru
                  </h3>
                  <p className="text-[11px] text-indigo-100">
                    Akses langsung Kisi-Kisi, Kunci Jawaban, Prompt Soal &amp; Naskah A4
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Summary */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="text-xs font-black text-slate-900">{sharePayload.title}</div>
                <div className="text-[11px] text-slate-600">
                  {sharePayload.subject} · {sharePayload.gradeLabel} · {sharePayload.assessmentType}
                </div>
              </div>

              {/* 1. Tautan Unik Kolaborasi */}
              <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/60 space-y-3">
                <div className="flex items-center gap-2 text-xs font-black text-indigo-950">
                  <Link2 className="w-4 h-4 text-indigo-600" />
                  <span>1. Tautan Unik Kolaborasi Guru</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Buat tautan unik agar guru lain bisa langsung membuka <strong>Kisi-Kisi</strong>, <strong>Kunci Jawaban</strong>, <strong>Prompt Soal</strong>, dan menduplikasi ke editornya.
                </p>

                {!shareUrl ? (
                  <button
                    type="button"
                    onClick={handleCreateUniqueShareLink}
                    disabled={isCreatingShareLink}
                    className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition"
                  >
                    {isCreatingShareLink ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Membuat Tautan Unik...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Buat Tautan Unik Sekarang</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 bg-white border border-indigo-200 rounded-xl p-2">
                      <input
                        type="text"
                        readOnly
                        value={shareUrl}
                        className="flex-1 text-[11px] font-semibold text-slate-700 bg-transparent focus:outline-hidden"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(shareUrl);
                          setShareCopied('link');
                          setTimeout(() => setShareCopied(''), 2000);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-bold shrink-0"
                      >
                        {shareCopied === 'link' ? 'Tersalin!' : 'Salin Link'}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const msg = `Halo Bapak/Ibu Guru, berikut paket kolaborasi soal "${sharePayload.title}" (${sharePayload.subject} - ${sharePayload.gradeLabel}).\nSilakan buka untuk melihat Kisi-Kisi, Kunci Jawaban & Prompt Soal lengkap:\n${shareUrl}`;
                        navigator.clipboard.writeText(msg);
                        setShareCopied('wa');
                        setTimeout(() => setShareCopied(''), 2000);
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                    >
                      {shareCopied === 'wa'
                        ? 'Pesan Kolaborasi Tersalin ke Clipboard!'
                        : 'Salin Pesan Undangan Kolaborasi (WhatsApp / MGMP)'}
                    </button>
                  </div>
                )}
              </div>

              {/* 2. Ekspor Format Kolaborasi */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3">
                <div className="flex items-center gap-2 text-xs font-black text-slate-900">
                  <FileJson className="w-4 h-4 text-emerald-600" />
                  <span>2. Ekspor Format Kolaborasi Offline / Dokumen</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportCollaborationJson}
                    className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-left space-y-0.5 transition"
                  >
                    <div className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5" />
                      <span>File Kolaborasi (.json)</span>
                    </div>
                    <div className="text-[10.5px] text-emerald-800">
                      Bisa diimpor ulang guru lain ke editor + Kisi-Kisi &amp; Kunci
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportCollaborationTeacherPackWord}
                    className="p-3 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-left space-y-0.5 transition"
                  >
                    <div className="text-xs font-black text-blue-950 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      <span>Paket Guru Wordbook (.doc)</span>
                    </div>
                    <div className="text-[10.5px] text-blue-800">
                      Dokumen A4 berisi Kisi-Kisi, Soal &amp; Kunci Jawaban lengkap
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* HIDDEN INPUT FOR UPLOADING CUSTOM QUESTION IMAGE */}
      <input
        ref={questionImageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && pendingUploadQuestionNo !== null) {
            handleUploadQuestionImage(pendingUploadQuestionNo, f);
          }
          setPendingUploadQuestionNo(null);
          e.target.value = '';
        }}
      />

      {/* PRINT FALLBACK / FILE SIAP CETAK MODAL (Saat window.print() diblokir iframe/WebView) */}
      {showPrintFallbackModal.visible && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black">Siap Cetak Naskah ({paperSpec.label})</h3>
                  <p className="text-[11px] text-slate-300">
                    {showPrintFallbackModal.mode === 'bundle'
                      ? 'Paket Lengkap Soal + Kunci Jawaban'
                      : `Dokumen Lembar Soal / Kisi-Kisi / Kunci (${paperSpec.label})`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowPrintFallbackModal({ visible: false, mode: 'active' });
                  setBundlePrintMode('none');
                }}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                Peramban atau mode pratinjau memblokir dialog cetak otomatis. Unduh file siap cetak di bawah ini untuk langsung mencetak dari HP atau printer desktop tanpa terpotong:
              </p>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={async () => {
                    await handleExportPdf(showPrintFallbackModal.mode === 'bundle');
                    setShowPrintFallbackModal({ visible: false, mode: 'active' });
                    setBundlePrintMode('none');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {isExporting
                      ? 'Menyiapkan PDF...'
                      : showPrintFallbackModal.mode === 'bundle'
                      ? 'Unduh PDF Siap Cetak (Soal + Kunci)'
                      : 'Unduh PDF Siap Cetak (.pdf)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleExportPrintHtml(showPrintFallbackModal.mode === 'bundle');
                    setShowPrintFallbackModal({ visible: false, mode: 'active' });
                    setBundlePrintMode('none');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition"
                >
                  <FileCode2 className="w-4 h-4" />
                  <span>Unduh File HTML Siap Cetak (.html)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleExportWord();
                    setShowPrintFallbackModal({ visible: false, mode: 'active' });
                    setBundlePrintMode('none');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition"
                >
                  <FileText className="w-4 h-4" />
                  <span>Unduh Wordbook {paperSpec.label} (.doc)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowPrintFallbackModal({ visible: false, mode: 'active' });
                    setTimeout(() => {
                      window.focus();
                      window.print();
                    }, 120);
                  }}
                  className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-2 transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Coba Buka Dialog Cetak Browser Lagi</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRINT PREVIEW MODAL (Verify paper layout, selected document font 12pt, page breaks, & attached images before printing) */}
      <ExamPrintPreviewModal
        isOpen={showPrintPreviewModal}
        onClose={() => setShowPrintPreviewModal(false)}
        initialScope={printPreviewScope}
        documentFont={documentFont}
        config={config}
        curriculumTitle={activeCurriculum.descTitle}
        stageLabel={stageConfig.label}
        questions={structuredPreviewQuestions}
        naskahPages={naskahPages}
        kisiPages={kisiPages}
        kunciPages={kunciPages}
        customQuestionImages={customQuestionImages}
        totalMaxScore={totalMaxScore}
        isExporting={isExporting}
        onExportPdf={async (targetEl, scopeSuffix) => {
          setIsExporting(true);
          try {
            await exportToPdf(
              targetEl,
              `${scopeSuffix}-${config.paperSize || 'A4'}-${config.subject}-${config.gradeLabel}`,
              config.paperSize || 'A4'
            );
            flashNotice(`PDF (${paperSpec.label}) siap cetak berhasil diunduh!`);
          } finally {
            setIsExporting(false);
          }
        }}
        onExportWord={handleExportWord}
        onExportPrintHtml={(targetEl, scopeSuffix) => {
          const docTitle = `${config.kopSoal.examHeaderTitle || config.assessmentType} — ${config.subject} (${config.gradeLabel})`;
          exportToPrintHtml(
            targetEl,
            `${scopeSuffix}-${config.paperSize || 'A4'}-${config.subject}-${config.gradeLabel}`,
            docTitle,
            documentFont,
            config.paperSize || 'A4'
          );
          flashNotice(`File HTML Siap Cetak (${paperSpec.label}) berhasil diunduh!`);
        }}
        onCopyToWord={handleCopyFormattedWord}
        onUploadQuestionImage={handleUploadQuestionImage}
        onRemoveQuestionImage={handleRemoveQuestionImage}
      />

      <ExamCbtModal
        isOpen={showCbtModal}
        onClose={() => setShowCbtModal(false)}
        config={config}
        questions={structuredPreviewQuestions}
        fullPrompt={fullPrompt}
        generatedOutput={generatedOutput}
        onLaunchQuizTab={() => setOutputTab('kuis')}
        onNotice={flashNotice}
      />
    </div>
  );
};
