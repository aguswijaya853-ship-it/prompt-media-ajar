export type EducationLevel = 
  | 'PAUD'
  | 'SD_FASE_A' // Kelas 1-2
  | 'SD_FASE_B' // Kelas 3-4
  | 'SD_FASE_C' // Kelas 5-6
  | 'SMP_FASE_D' // Kelas 7-9
  | 'SMA_FASE_E' // Kelas 10
  | 'SMA_FASE_F' // Kelas 11-12
  | 'SMK';

export type AppTheme = 'forest-green' | 'sky-blue' | 'sunset-orange' | 'royal-purple';

export type DocumentFontFamily = 'times-new-roman' | 'arial' | 'calibri';

export interface DocumentFontOption {
  id: DocumentFontFamily;
  label: string;
  shortName: string;
  cssStack: string;
  description: string;
}

export const DOCUMENT_FONT_OPTIONS: DocumentFontOption[] = [
  {
    id: 'times-new-roman',
    label: 'Times New Roman (Default SAS)',
    shortName: 'Times New Roman',
    cssStack: "'Times New Roman', Times, Georgia, serif",
    description: 'Standar resmi Naskah SAS, ujian madrasah/sekolah, dan surat dinas (12pt, spasi 1,15).',
  },
  {
    id: 'arial',
    label: 'Arial (Modern Sans-Serif)',
    shortName: 'Arial',
    cssStack: "Arial, Helvetica, 'Liberation Sans', sans-serif",
    description: 'Tegas, bersih, mudah dibaca oleh siswa SD/MI atau proyektor kelas (12pt, spasi 1,15).',
  },
  {
    id: 'calibri',
    label: 'Calibri (Rapi Kantor & Dokumen)',
    shortName: 'Calibri',
    cssStack: "Calibri, Carlito, 'Segoe UI', Arial, sans-serif",
    description: 'Lembut, ringkas, dan modern untuk modul ajar serta LKS/LKPD Word (12pt, spasi 1,15).',
  },
];

export function getDocumentFontOption(font?: DocumentFontFamily): DocumentFontOption {
  return (
    DOCUMENT_FONT_OPTIONS.find((opt) => opt.id === font) ||
    DOCUMENT_FONT_OPTIONS[0]
  );
}

export type TargetAI = 
  | 'dola' 
  | 'chatgpt' 
  | 'gemini' 
  | 'claude' 
  | 'canva' 
  | 'deepseek' 
  | 'copilot' 
  | 'perplexity' 
  | 'quizizz' 
  | 'gamma' 
  | 'suno'
  | 'invideo'
  | 'poe';

export type LkpdActivityType = 
  | 'eksperimen' 
  | 'kasus' 
  | 'teka_teki' 
  | 'observasi' 
  | 'projek' 
  | 'menjodohkan';

export interface MediaCategory {
  id: string;
  title: string;
  subtitle: string;
  categoryName: string;
  badgeCount?: string;
  iconName: string;
  themeColor: 'blue' | 'yellow' | 'green' | 'purple' | 'teal' | 'orange' | 'cyan' | 'red';
  bgLight: string;
  borderLight: string;
  textDark: string;
  badgeBg: string;
  defaultTopic: string;
  subjectDefault: string;
  quickQuestions: {
    field: string;
    label: string;
    type: 'select' | 'text' | 'number' | 'pills' | 'multi-pills';
    options?: string[];
    placeholder?: string;
    defaultValue?: string;
  }[];
}

export interface PromptFormData {
  categoryId: string;
  educationLevel: EducationLevel;
  gradeLevel: string;
  subject: string;
  topic: string;
  targetAI: TargetAI;
  learningObjectives?: string;
  duration?: string;
  slideCount?: number;
  questionCount?: number;
  difficulty?: 'Dasar' | 'Sedang' | 'HOTS / Menantang';
  pancasilaDimensions: string[];
  differentiation: boolean;
  gameType?: string;
  canvaFormat?: string;
  lkpdType?: string;
  lkpdPageCount?: number;
  lkpdQuestionCount?: number;
  pictureActivities?: string[];
  includeExercises?: string[];
  illustrationStyle?: string;
  modulComponentsList?: string[];
  schoolName?: string;
  authorName?: string;
  semester?: string;
  academicYear?: string;
  modulTopic?: string;
  modulReferenceTemplate?: string;
  visualScope?: 'pembelajaran' | 'umum';
  customVisualTypeName?: string;
  generalPosterCategory?: string;
  generalPosterAudience?: string;
  generalPosterPoints?: string;
  generalPosterCta?: string;
  quizTypeName?: string;
  quizTitle?: string;
  quizQuestionCount?: number;
  quizShowIllustrations?: boolean;
  quizIncludeAnswerKey?: boolean;
  additionalNotes?: string;
}

export interface SavedPrompt {
  id: string;
  categoryId: string;
  categoryTitle: string;
  topic: string;
  subject: string;
  educationLevel: string;
  targetAI: TargetAI;
  promptText: string;
  createdAt: number;
}

export interface PresetTemplate {
  id: string;
  categoryId: string;
  title: string;
  description: string;
  subject: string;
  level: string;
  targetAI: TargetAI;
  tags: string[];
  prompt: string;
}
