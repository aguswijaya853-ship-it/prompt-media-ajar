import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Check,
  Gamepad2,
  GraduationCap,
  KeyRound,
  Link2,
  Loader2,
  PieChart,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  X,
  BookOpen,
} from 'lucide-react';
import {
  ExamGeneratorConfig,
  ExamPaperSpec,
} from '../data/examGeneratorData';
import { DocumentFontOption } from '../types';
import { StructuredExamQuestionForExport } from '../utils/exportUtils';
import { ExamVisualRenderer, ExamVisualRole } from './ExamVisualRenderer';

export interface PdfChapterSummary {
  chapterNumber: string;
  title: string;
  summary: string;
  keyPoints: string[];
}

export interface PdfGeneratedQuestion {
  chapterTitle?: string;
  typeLabel: string;
  level: string;
  difficultyLabel: 'Mudah' | 'Sedang' | 'Sulit';
  indicator: string;
  stem: string;
  options?: string[];
  answerKey: string;
  coreConcept: string;
  stepAnalysis: string[];
  distractorNotes: string;
}

export interface PdfAnalysisState {
  fileName: string;
  fileSizeBytes: number;
  extractedText: string;
  documentTitle: string;
  detectedTopic: string;
  learningObjective: string;
  summaryMarkdown: string;
  chapters: PdfChapterSummary[];
  questions: PdfGeneratedQuestion[];
  selectedChapter: string;
  aiAvailable: boolean;
  aiError?: string;
}

export type ExamQuestionPreviewItem = Omit<StructuredExamQuestionForExport, 'visualRole'> & {
  visualRole: ExamVisualRole | null;
  imagePrompt: string;
  explanation: string;
  chapterTitle?: string;
};

/* ============================================================================
 * 1. TAB KUIS INTERAKTIF (PEMAIN KUIS & CBT LANGSUNG)
 * ============================================================================ */
interface ExamQuizTabProps {
  questions: ExamQuestionPreviewItem[];
  config: ExamGeneratorConfig;
  customQuestionImages: Record<number, string>;
  cbtModeLabel?: string;
}

export const ExamQuizTab: React.FC<ExamQuizTabProps> = ({
  questions,
  config,
  customQuestionImages,
  cbtModeLabel,
}) => {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checkedMap, setCheckedMap] = useState<Record<number, boolean>>({});
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [timerActive, setTimerActive] = useState<boolean>(false);

  React.useEffect(() => {
    if (!timerActive || isSubmitted) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, isSubmitted]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const evaluateQuestion = (q: ExamQuestionPreviewItem, userAns?: string): boolean => {
    if (!userAns || !userAns.trim()) return false;
    const cleanUser = userAns.trim().toLowerCase();
    const cleanKey = (q.answerKey || '').trim().toLowerCase();

    if (q.typeLabel === 'Pilihan Ganda' || q.typeLabel === 'Sebab-Akibat') {
      const userLetter = cleanUser.charAt(0);
      const keyLetter = cleanKey.charAt(0);
      return userLetter === keyLetter;
    }
    if (q.typeLabel === 'PG Kompleks') {
      const userLetters = cleanUser
        .split(/[,&\s]+/)
        .map((x) => x.trim().charAt(0))
        .filter(Boolean)
        .sort()
        .join(',');
      const keyLetters = cleanKey
        .split(/[,&\s]+/)
        .map((x) => x.trim().charAt(0))
        .filter(Boolean)
        .sort()
        .join(',');
      return Boolean(userLetters) && userLetters === keyLetters;
    }
    if (q.typeLabel === 'Benar / Salah') {
      return cleanUser === cleanKey;
    }
    // For Isian / Essay / Menjodohkan / Urutan / Isi Tabel: check exact or keyword match / self-eval
    return (
      cleanUser === cleanKey ||
      (cleanUser.length >= 6 && cleanKey.includes(cleanUser)) ||
      (cleanKey.length >= 4 && cleanUser.includes(cleanKey))
    );
  };

  const answeredCount = useMemo(
    () => questions.filter((q) => Boolean(answers[q.number]?.trim())).length,
    [questions, answers]
  );

  const scoreSummary = useMemo(() => {
    let earned = 0;
    let total = 0;
    let correctCount = 0;
    for (const q of questions) {
      total += q.scoreWeight;
      if (evaluateQuestion(q, answers[q.number])) {
        earned += q.scoreWeight;
        correctCount++;
      }
    }
    const pct = total > 0 ? Math.round((earned / total) * 100) : 0;
    return { earned, total, correctCount, pct };
  }, [questions, answers]);

  const handleSelectOption = (qNo: number, letter: string, isMulti: boolean) => {
    if (!timerActive) setTimerActive(true);
    if (isSubmitted) return;
    setAnswers((prev) => {
      if (!isMulti) {
        return { ...prev, [qNo]: letter };
      }
      const existing = (prev[qNo] || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const next = existing.includes(letter)
        ? existing.filter((x) => x !== letter)
        : [...existing, letter].sort();
      return { ...prev, [qNo]: next.join(',') };
    });
  };

  const handleResetQuiz = () => {
    setAnswers({});
    setCheckedMap({});
    setIsSubmitted(false);
    setElapsedSeconds(0);
    setTimerActive(false);
  };

  if (questions.length === 0) {
    return (
      <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 text-xs text-slate-500">
        Belum ada soal tersedia untuk dijalankan sebagai kuis.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Bar Kuis Interaktif */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-indigo-100">
            <Gamepad2 className="w-4 h-4" />
            <span>{cbtModeLabel || 'Mode Kuis Interaktif & Simulasi CBT'}</span>
          </div>
          <h3 className="text-base sm:text-lg font-black leading-tight">
            {config.subject} — {config.topic || 'Asesmen'}
          </h3>
          <div className="text-xs text-indigo-100">
            {config.gradeLabel} · {questions.length} Soal · Terjawab {answeredCount}/{questions.length}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-white/15 border border-white/25 text-xs font-black flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span className="tabular-nums">{formatTimer(elapsedSeconds)}</span>
          </div>
          {!isSubmitted ? (
            <button
              type="button"
              onClick={() => {
                setIsSubmitted(true);
                setTimerActive(false);
              }}
              className="px-4 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black transition shadow-xs"
            >
              Selesai &amp; Nilai
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResetQuiz}
              className="px-3.5 py-1.5 rounded-xl bg-white text-indigo-900 hover:bg-indigo-50 text-xs font-black inline-flex items-center gap-1.5 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Ulangi Kuis</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300"
          style={{ width: `${Math.round((answeredCount / Math.max(questions.length, 1)) * 100)}%` }}
        />
      </div>

      {/* Skor Akhir */}
      {isSubmitted && (
        <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-extrabold uppercase text-emerald-800">
                Hasil Simulasi Kuis Selesai
              </div>
              <div className="text-lg font-black text-slate-900">
                Nilai Akhir: {scoreSummary.pct} / 100
              </div>
              <div className="text-xs text-slate-600">
                Benar: <strong>{scoreSummary.correctCount}</strong> dari {questions.length} soal · Skor:{' '}
                {scoreSummary.earned}/{scoreSummary.total} poin · Waktu: {formatTimer(elapsedSeconds)}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetQuiz}
            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Kerjakan Ulang</span>
          </button>
        </div>
      )}

      {/* Daftar Soal Interaktif */}
      <div className="space-y-3">
        {questions.map((q) => {
          const userVal = answers[q.number] || '';
          const isChecked = isSubmitted || Boolean(checkedMap[q.number]);
          const isCorrect = evaluateQuestion(q, userVal);
          const isPG = q.typeLabel === 'Pilihan Ganda' || q.typeLabel === 'Sebab-Akibat';
          const isPGK = q.typeLabel === 'PG Kompleks';
          const isBS = q.typeLabel === 'Benar / Salah';

          return (
            <div
              key={q.number}
              className={`rounded-2xl border p-4 space-y-3 transition ${
                isChecked
                  ? isCorrect
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : 'border-rose-300 bg-rose-50/35'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-600 text-white text-xs font-black">
                    Soal #{q.number}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">
                    {q.typeLabel} · {q.level}
                  </span>
                  {q.chapterTitle && (
                    <span className="px-2 py-0.5 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 text-[10.5px] font-bold">
                      {q.chapterTitle}
                    </span>
                  )}
                </div>

                {!isSubmitted && (
                  <button
                    type="button"
                    onClick={() =>
                      setCheckedMap((prev) => ({ ...prev, [q.number]: !prev[q.number] }))
                    }
                    className="text-[11px] font-extrabold text-indigo-700 hover:text-indigo-900 underline"
                  >
                    {checkedMap[q.number] ? 'Sembunyikan Cek' : 'Cek Jawaban'}
                  </button>
                )}
              </div>

              {(q.visualRole || customQuestionImages[q.number]) && (
                <ExamVisualRenderer
                  visualRole={q.visualRole || 'ilustrasi'}
                  designStyleLabel={config.imageDesignStyle}
                  questionNumber={q.number}
                  subject={config.subject}
                  topic={config.topic}
                  gradeLabel={config.gradeLabel}
                  compact
                  customImageDataUrl={customQuestionImages[q.number]}
                />
              )}

              <div className="text-sm font-semibold text-slate-900 leading-relaxed">{q.stem}</div>

              {q.dataTable && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse border border-slate-300">
                    <thead className="bg-slate-100">
                      <tr>
                        {q.dataTable.headers.map((h, i) => (
                          <th key={i} className="border border-slate-300 px-2.5 py-1.5 text-left">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {q.dataTable.rows.map((r, rIdx) => (
                        <tr key={rIdx}>
                          {r.map((cell, cIdx) => (
                            <td key={cIdx} className="border border-slate-300 px-2.5 py-1.5">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Answer Input Area */}
              {(isPG || isPGK) && q.options && q.options.length > 0 ? (
                <div className="space-y-1.5">
                  {isPGK && (
                    <div className="text-[11px] font-bold text-indigo-700">
                      Pilih lebih dari satu jawaban yang benar:
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-1.5">
                    {q.options.map((opt, oIdx) => {
                      const letter = opt.trim().charAt(0).toUpperCase() || String.fromCharCode(65 + oIdx);
                      const selectedList = userVal.split(',').map((s) => s.trim()).filter(Boolean);
                      const isSelected = isPGK ? selectedList.includes(letter) : userVal === letter;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={isSubmitted}
                          onClick={() => handleSelectOption(q.number, letter, isPGK)}
                          className={`text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium transition flex items-center gap-2.5 ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                              : 'bg-slate-50 hover:bg-indigo-50 text-slate-800 border-slate-200'
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                              isSelected ? 'bg-white text-indigo-700' : 'bg-white border border-slate-300 text-slate-700'
                            }`}
                          >
                            {letter}
                          </span>
                          <span>{opt.replace(/^[A-E]\.\s*/i, '')}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : isBS ? (
                <div className="flex gap-2">
                  {['Benar', 'Salah'].map((choice) => {
                    const isSelected = userVal === choice;
                    return (
                      <button
                        key={choice}
                        type="button"
                        disabled={isSubmitted}
                        onClick={() => handleSelectOption(q.number, choice, false)}
                        className={`px-4 py-2 rounded-xl border text-xs font-black transition ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 hover:bg-indigo-50 text-slate-800 border-slate-200'
                        }`}
                      >
                        {choice}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <textarea
                  rows={q.typeLabel === 'Essay / Uraian' ? 3 : 2}
                  disabled={isSubmitted}
                  value={userVal}
                  onChange={(e) => {
                    if (!timerActive) setTimerActive(true);
                    setAnswers((prev) => ({ ...prev, [q.number]: e.target.value }));
                  }}
                  placeholder="Ketik jawaban Anda di sini..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 focus:outline-hidden"
                />
              )}

              {isChecked && (
                <div className="rounded-xl bg-white border border-slate-200 p-3 text-xs space-y-1">
                  <div className="font-black text-slate-900 flex items-center justify-between gap-2">
                    <span>
                      Kunci Jawaban:{' '}
                      <span className="text-emerald-700">{q.answerKey}</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10.5px] font-black ${
                        isCorrect
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {isCorrect ? `Tepat (+${q.scoreWeight} poin)` : 'Perlu Ditinjau'}
                    </span>
                  </div>
                  <div className="text-slate-700">
                    <strong>Pembahasan:</strong> {q.coreConcept}{' '}
                    {q.stepAnalysis?.length ? q.stepAnalysis.join(' → ') : ''}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. TAB ANALISIS BUTIR SOAL & SEBARAN TAKSONOMI
 * ============================================================================ */
interface ExamAnalysisTabProps {
  questions: ExamQuestionPreviewItem[];
  config: ExamGeneratorConfig;
  totalMaxScore: number;
  pdfChapters?: PdfChapterSummary[];
}

export const ExamAnalysisTab: React.FC<ExamAnalysisTabProps> = ({
  questions,
  config,
  totalMaxScore,
  pdfChapters,
}) => {
  const analytics = useMemo(() => {
    const byType: Record<string, number> = {};
    const byCog: Record<string, number> = {};
    const byDiff: Record<'Mudah' | 'Sedang' | 'Sulit', number> = {
      Mudah: 0,
      Sedang: 0,
      Sulit: 0,
    };
    const byChapter: Record<string, number> = {};

    for (const q of questions) {
      byType[q.typeLabel] = (byType[q.typeLabel] || 0) + 1;
      byCog[q.level] = (byCog[q.level] || 0) + 1;
      if (q.difficultyLabel === 'Mudah' || q.difficultyLabel === 'Sedang' || q.difficultyLabel === 'Sulit') {
        byDiff[q.difficultyLabel]++;
      }
      if (q.chapterTitle) {
        byChapter[q.chapterTitle] = (byChapter[q.chapterTitle] || 0) + 1;
      }
    }

    const total = Math.max(questions.length, 1);
    const hotsCount = questions.filter((q) => ['C4', 'C5', 'C6'].includes(q.level)).length;
    const hotsPct = Math.round((hotsCount / total) * 100);
    const visualCount = questions.filter((q) => Boolean(q.visualRole)).length;

    return { byType, byCog, byDiff, byChapter, hotsCount, hotsPct, visualCount, total: questions.length };
  }, [questions]);

  const cogOrder = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'];

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200">
          <div className="text-[11px] font-bold text-indigo-700">Total Butir Soal</div>
          <div className="text-2xl font-black text-indigo-950 mt-0.5">{analytics.total}</div>
          <div className="text-[10.5px] text-indigo-700 mt-0.5">{config.assessmentType}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
          <div className="text-[11px] font-bold text-emerald-700">Skor Maksimal</div>
          <div className="text-2xl font-black text-emerald-950 mt-0.5">{totalMaxScore}</div>
          <div className="text-[10.5px] text-emerald-700 mt-0.5">
            Rata-rata {(totalMaxScore / Math.max(analytics.total, 1)).toFixed(1)} poin/soal
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200">
          <div className="text-[11px] font-bold text-purple-700">Porsi HOTS (C4–C6)</div>
          <div className="text-2xl font-black text-purple-950 mt-0.5">{analytics.hotsPct}%</div>
          <div className="text-[10.5px] text-purple-700 mt-0.5">{analytics.hotsCount} butir penalaran</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
          <div className="text-[11px] font-bold text-amber-700">Alokasi Waktu</div>
          <div className="text-2xl font-black text-amber-950 mt-0.5">
            {config.kopSoal.durationText || '90 Menit'}
          </div>
          <div className="text-[10.5px] text-amber-700 mt-0.5">
            {analytics.visualCount} soal stimulus visual
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Sebaran Bentuk Soal */}
        <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3">
          <div className="flex items-center gap-2 text-xs font-black text-slate-900">
            <PieChart className="w-4 h-4 text-indigo-600" />
            <span>Sebaran Bentuk Soal</span>
          </div>
          <div className="space-y-2">
            {Object.entries(analytics.byType).map(([label, count]) => {
              const pct = Math.round((count / Math.max(analytics.total, 1)) * 100);
              return (
                <div key={label} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-slate-700">
                    <span>{label}</span>
                    <span className="tabular-nums">
                      {count} soal ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sebaran Level Kognitif & Kesulitan */}
        <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-4">
          <div className="space-y-2.5">
            <div className="text-xs font-black text-slate-900">
              Sebaran Level Kognitif (Taksonomi Bloom)
            </div>
            <div className="grid grid-cols-6 gap-1.5 text-center">
              {cogOrder.map((lvl) => {
                const count = analytics.byCog[lvl] || 0;
                return (
                  <div
                    key={lvl}
                    className={`p-2 rounded-xl border ${
                      count > 0
                        ? 'bg-violet-50 border-violet-200 text-violet-900'
                        : 'bg-slate-50 border-slate-200 text-slate-400'
                    }`}
                  >
                    <div className="text-[11px] font-black">{lvl}</div>
                    <div className="text-sm font-black mt-0.5">{count}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-black text-slate-900">Proporsi Tingkat Kesulitan</div>
            {(['Mudah', 'Sedang', 'Sulit'] as const).map((diff) => {
              const count = analytics.byDiff[diff];
              const pct = Math.round((count / Math.max(analytics.total, 1)) * 100);
              const barColor =
                diff === 'Mudah'
                  ? 'bg-emerald-500'
                  : diff === 'Sedang'
                  ? 'bg-amber-500'
                  : 'bg-rose-500';
              return (
                <div key={diff} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-slate-700">
                    <span>{diff}</span>
                    <span className="tabular-nums">
                      {count} soal ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full ${barColor} rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Cakupan Bab PDF jika ada */}
      {pdfChapters && pdfChapters.length > 0 && (
        <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50/50 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black text-rose-950">
            <BookOpen className="w-4 h-4 text-rose-600" />
            <span>Pemetaan Soal Berdasarkan Bab Dokumen PDF</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {pdfChapters.map((ch, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-xl bg-white border border-rose-200 flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-bold text-slate-800 truncate">{ch.title}</span>
                <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 font-black shrink-0">
                  {analytics.byChapter[ch.title] || 0} soal
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 3. TAB KARTU SOAL RESMI (SIAP CETAK / PDF / WORD)
 * ============================================================================ */
interface ExamKartuSoalTabProps {
  kartuRef: React.RefObject<HTMLDivElement | null>;
  questions: ExamQuestionPreviewItem[];
  config: ExamGeneratorConfig;
  fontOption: DocumentFontOption;
  paperSpec: ExamPaperSpec;
  curriculumTitle: string;
  customQuestionImages: Record<number, string>;
}

export const ExamKartuSoalTab: React.FC<ExamKartuSoalTabProps> = ({
  kartuRef,
  questions,
  config,
  fontOption,
  paperSpec,
  curriculumTitle,
  customQuestionImages,
}) => {
  return (
    <div
      ref={kartuRef}
      style={{ '--doc-font-family': fontOption.cssStack, fontFamily: fontOption.cssStack } as React.CSSProperties}
      className="space-y-4 bg-slate-100 p-2 sm:p-4 rounded-2xl print:bg-white print:p-0 print:rounded-none"
    >
      <div className="a4-print-page a4-formal-doc bg-white rounded-xl border border-slate-300 shadow-sm p-5 sm:p-7 space-y-4 text-slate-900 print:border-0 print:shadow-none print:p-0">
        <div className="border-b-2 border-slate-900 pb-2 text-center space-y-0.5">
          <div className="text-xs font-black uppercase tracking-wide">
            KARTU SOAL PENILAIAN ({paperSpec.label})
          </div>
          <div className="text-sm font-black uppercase">
            {config.schoolName || 'SATUAN PENDIDIKAN'} · {config.assessmentType}
          </div>
          <div className="text-[11px] font-semibold text-slate-700">
            Mapel: {config.subject} · Kelas: {config.gradeLabel} · Kurikulum: {curriculumTitle} · Penyusun:{' '}
            {config.teacherName || '-'}
          </div>
        </div>

        <div className="space-y-4">
          {questions.map((q) => (
            <div
              key={q.number}
              className="question-print-card border border-slate-800 rounded-sm overflow-hidden text-[11pt] leading-[1.15]"
            >
              <div className="bg-slate-100 border-b border-slate-800 px-3 py-1.5 flex flex-wrap justify-between gap-2 font-bold text-[10pt]">
                <span>KARTU SOAL NO. {q.number}</span>
                <span>Bentuk: {q.typeLabel} · Level: {q.level} ({q.difficultyLabel}) · Bobot: {q.scoreWeight}</span>
              </div>
              <table className="w-full border-collapse text-[10.5pt]">
                <tbody>
                  <tr>
                    <td className="border-b border-r border-slate-800 px-2.5 py-1.5 font-bold w-1/3 bg-slate-50">
                      Tujuan / Indikator Soal
                    </td>
                    <td className="border-b border-slate-800 px-2.5 py-1.5">
                      {q.indicator}
                      {q.chapterTitle ? ` (${q.chapterTitle})` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td className="border-b border-r border-slate-800 px-2.5 py-1.5 font-bold bg-slate-50 align-top">
                      Rumusan Butir Soal
                    </td>
                    <td className="border-b border-slate-800 px-2.5 py-2 space-y-1.5">
                      {customQuestionImages[q.number] && (
                        <img
                          src={customQuestionImages[q.number]}
                          alt={`Gambar Soal ${q.number}`}
                          className="max-h-36 object-contain border border-slate-300 rounded"
                        />
                      )}
                      <div>{q.stem}</div>
                      {q.options && q.options.length > 0 && (
                        <div className="pl-2 space-y-0.5 text-[10pt]">
                          {q.options.map((opt, idx) => (
                            <div key={idx}>{opt}</div>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="border-r border-slate-800 px-2.5 py-1.5 font-bold bg-slate-50">
                      Kunci Jawaban &amp; Pedoman
                    </td>
                    <td className="px-2.5 py-1.5">
                      <strong>Kunci: {q.answerKey}</strong> — {q.coreConcept}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. TAB LEMBAR JAWABAN KOMPUTER (LJK) SIAP CETAK
 * ============================================================================ */
interface ExamLjkTabProps {
  ljkRef: React.RefObject<HTMLDivElement | null>;
  questions: ExamQuestionPreviewItem[];
  config: ExamGeneratorConfig;
  fontOption: DocumentFontOption;
  paperSpec: ExamPaperSpec;
}

export const ExamLjkTab: React.FC<ExamLjkTabProps> = ({
  ljkRef,
  questions,
  config,
  fontOption,
  paperSpec,
}) => {
  const letters =
    config.pgOptionsCount === 3
      ? ['A', 'B', 'C']
      : config.pgOptionsCount === 4
      ? ['A', 'B', 'C', 'D']
      : ['A', 'B', 'C', 'D', 'E'];

  const objectiveQuestions = questions.filter(
    (q) =>
      q.typeLabel === 'Pilihan Ganda' ||
      q.typeLabel === 'PG Kompleks' ||
      q.typeLabel === 'Sebab-Akibat' ||
      q.typeLabel === 'Benar / Salah'
  );
  const subjectiveQuestions = questions.filter(
    (q) =>
      q.typeLabel !== 'Pilihan Ganda' &&
      q.typeLabel !== 'PG Kompleks' &&
      q.typeLabel !== 'Sebab-Akibat' &&
      q.typeLabel !== 'Benar / Salah'
  );

  // Split objective items into columns of 10
  const cols: ExamQuestionPreviewItem[][] = [];
  for (let i = 0; i < objectiveQuestions.length; i += 10) {
    cols.push(objectiveQuestions.slice(i, i + 10));
  }

  return (
    <div
      ref={ljkRef}
      style={{ '--doc-font-family': fontOption.cssStack, fontFamily: fontOption.cssStack } as React.CSSProperties}
      className="space-y-4 bg-slate-100 p-2 sm:p-4 rounded-2xl print:bg-white print:p-0 print:rounded-none"
    >
      <div className="a4-print-page a4-formal-doc bg-white rounded-xl border-2 border-slate-900 shadow-sm p-5 sm:p-7 space-y-4 text-slate-900 print:shadow-none print:p-4">
        {/* Kop LJK */}
        <div className="border-b-4 border-double border-slate-900 pb-2.5 text-center">
          <div className="text-xs font-bold uppercase tracking-wider">
            {config.kopSoal.institutionLine1 || 'LEMBAR JAWABAN KOMPUTER (LJK)'}
          </div>
          <div className="text-base font-black uppercase">
            LEMBAR JAWABAN {config.kopSoal.examHeaderTitle || config.assessmentType}
          </div>
          <div className="text-xs font-bold">
            {config.schoolName || 'SATUAN PENDIDIKAN'} · Kertas {paperSpec.label}
          </div>
        </div>

        {/* Identitas Peserta & Petunjuk */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <table className="md:col-span-2 w-full border-collapse border border-slate-900">
            <tbody>
              <tr>
                <td className="border border-slate-900 px-2.5 py-1.5 font-bold w-1/3 bg-slate-50">
                  Nama Peserta Didik
                </td>
                <td className="border border-slate-900 px-2.5 py-1.5">
                  ........................................................................
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-2.5 py-1.5 font-bold bg-slate-50">
                  Nomor Peserta / Absen
                </td>
                <td className="border border-slate-900 px-2.5 py-1.5">
                  ...................................... / Kelas: {config.gradeLabel}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-2.5 py-1.5 font-bold bg-slate-50">
                  Mata Pelajaran
                </td>
                <td className="border border-slate-900 px-2.5 py-1.5 font-bold">
                  {config.subject} · Tanggal: ____ / ____ / ______
                </td>
              </tr>
            </tbody>
          </table>

          <div className="border border-slate-900 p-2.5 bg-slate-50 space-y-1 text-[10.5px]">
            <div className="font-black uppercase">Petunjuk Pengisian:</div>
            <div>1. Gunakan pensil 2B atau bolpoin hitam.</div>
            <div>2. Hitamkan bulatan penuh pada huruf jawaban yang tepat.</div>
            <div className="flex items-center gap-2 pt-1 font-bold">
              <span>Benar:</span>
              <span className="inline-block w-4 h-4 rounded-full bg-slate-900 border border-slate-900" />
              <span>Salah:</span>
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-slate-900 text-[9px]">
                ✕
              </span>
            </div>
          </div>
        </div>

        {/* Grid Bulatan Jawaban Objektif */}
        {cols.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wide border-b border-slate-400 pb-1">
              I. Jawaban Pilihan Ganda / Objektif ({objectiveQuestions.length} Butir)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {cols.map((colItems, cIdx) => (
                <div key={cIdx} className="border border-slate-800 rounded p-2.5 space-y-1.5">
                  {colItems.map((q) => (
                    <div key={q.number} className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-black w-7 text-right tabular-nums">{q.number}.</span>
                      {q.typeLabel === 'Benar / Salah' ? (
                        <div className="flex items-center gap-2 flex-1">
                          {['B', 'S'].map((bs) => (
                            <span
                              key={bs}
                              className="w-6 h-5 rounded-full border border-slate-800 inline-flex items-center justify-center text-[10px] font-bold"
                            >
                              {bs}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 flex-1">
                          {letters.map((ltr) => (
                            <span
                              key={ltr}
                              className="w-5 h-5 rounded-full border border-slate-800 inline-flex items-center justify-center text-[10px] font-bold"
                            >
                              {ltr}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Area Jawaban Isian / Uraian */}
        {subjectiveQuestions.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wide border-b border-slate-400 pb-1">
              II. Jawaban Isian Singkat / Uraian ({subjectiveQuestions.length} Butir)
            </div>
            <div className="border border-slate-800 rounded p-3 space-y-2.5">
              {subjectiveQuestions.map((q) => (
                <div key={q.number} className="space-y-1">
                  <div className="text-xs font-bold">
                    No. {q.number} ({q.typeLabel}):
                  </div>
                  <div className="border-b border-dotted border-slate-500 h-5" />
                  {q.typeLabel === 'Essay / Uraian' && (
                    <div className="border-b border-dotted border-slate-500 h-5" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tanda Tangan & Nilai */}
        <div className="pt-2 flex justify-between items-end text-xs">
          <div className="border border-slate-900 px-4 py-2 text-center">
            <div className="text-[10px] font-bold uppercase">Nilai Akhir</div>
            <div className="text-base font-black text-slate-400 pt-1">______</div>
          </div>
          <div className="text-center space-y-8">
            <div>Tanda Tangan Peserta</div>
            <div className="font-bold">( .................................... )</div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. MODAL KIRIM KE CBT (TAUTAN CBT SISWA, TOKEN & LAUNCH KUIS)
 * ============================================================================ */
interface ExamCbtModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: ExamGeneratorConfig;
  questions: ExamQuestionPreviewItem[];
  fullPrompt: string;
  generatedOutput: string;
  onLaunchQuizTab: () => void;
  onNotice: (msg: string) => void;
}

export const ExamCbtModal: React.FC<ExamCbtModalProps> = ({
  isOpen,
  onClose,
  config,
  questions,
  fullPrompt,
  generatedOutput,
  onLaunchQuizTab,
  onNotice,
}) => {
  const [tokenCode, setTokenCode] = useState<string>(() =>
    Math.random().toString(36).substring(2, 8).toUpperCase()
  );
  const [cbtLink, setCbtLink] = useState<string>('');
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleCreateCbtLink = async () => {
    setIsCreating(true);
    try {
      const res = await fetch('/api/exam-shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${config.assessmentType} - ${config.subject} (Token: ${tokenCode})`,
          sharedBy: config.teacherName || 'Guru Pengajar',
          schoolName: config.schoolName || '',
          configSnapshot: config,
          fullPrompt,
          generatedOutput,
        }),
      });
      if (!res.ok) throw new Error('Gagal membuat sesi CBT');
      const data = await res.json();
      const url = new URL(window.location.href);
      url.search = `?examShare=${encodeURIComponent(data.id)}`;
      setCbtLink(url.toString());
      onNotice('Tautan CBT berhasil dibuat dan siap dibagikan!');
    } catch {
      onNotice('Gagal terhubung ke server untuk membuat tautan CBT. Gunakan Export CBT atau Jalankan Mode Kuis.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-teal-600 to-indigo-600 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Send className="w-5 h-5" />
            <div>
              <h3 className="text-sm font-black">Kirim ke CBT (Computer-Based Test)</h3>
              <p className="text-[11px] text-teal-100">
                {config.subject} · {config.gradeLabel} · {questions.length} Butir Soal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold text-slate-500">Token Sesi CBT</div>
              <div className="text-lg font-black tracking-widest text-indigo-700">{tokenCode}</div>
            </div>
            <button
              type="button"
              onClick={() =>
                setTokenCode(Math.random().toString(36).substring(2, 8).toUpperCase())
              }
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-700 hover:bg-slate-100"
            >
              Acak Token
            </button>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={isCreating}
              onClick={handleCreateCbtLink}
              className="w-full py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-black flex items-center justify-center gap-2 transition"
            >
              {isCreating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyiapkan Tautan CBT...</span>
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4" />
                  <span>Buat Tautan Paket CBT</span>
                </>
              )}
            </button>

            {cbtLink && (
              <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 space-y-2">
                <div className="font-bold text-teal-900">Tautan Sesi CBT Siap Dibagikan:</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={cbtLink}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-teal-300 bg-white text-[11px] font-mono text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `Ujian CBT: ${config.subject} (${config.gradeLabel})\nToken: ${tokenCode}\nLink: ${cbtLink}`
                      );
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-teal-700 text-white font-bold inline-flex items-center gap-1"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 pt-3 flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLaunchQuizTab();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black inline-flex items-center justify-center gap-2 transition"
            >
              <Play className="w-4 h-4" />
              <span>Jalankan Simulasi Kuis Sekarang</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
