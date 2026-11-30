import React, { useEffect, useRef, useState } from 'react';
import {
  Printer,
  Download,
  FileText,
  FileCode2,
  Copy,
  Check,
  X,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  AlertTriangle,
  ImagePlus,
  Upload,
  Eye,
  GraduationCap,
} from 'lucide-react';
import { ExamGeneratorConfig, getExamPaperSpec } from '../data/examGeneratorData';
import { DocumentFontFamily, getDocumentFontOption } from '../types';
import {
  StructuredExamQuestionForExport,
  triggerNativePrintWithFallback,
} from '../utils/exportUtils';
import { ExamVisualRenderer } from './ExamVisualRenderer';

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

export type PrintPreviewScope =
  | 'naskah'
  | 'soal-kunci'
  | 'kunci'
  | 'kisi'
  | 'lengkap';

interface ExamPrintPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialScope: PrintPreviewScope;
  config: ExamGeneratorConfig;
  curriculumTitle: string;
  stageLabel: string;
  documentFont?: DocumentFontFamily;
  questions: StructuredExamQuestionForExport[];
  naskahPages: StructuredExamQuestionForExport[][];
  kisiPages: StructuredExamQuestionForExport[][];
  kunciPages: StructuredExamQuestionForExport[][];
  customQuestionImages: Record<number, string>;
  totalMaxScore: number;
  isExporting: boolean;
  onExportPdf: (targetEl: HTMLElement, scopeSuffix: string) => Promise<void>;
  onExportWord: () => void;
  onExportPrintHtml: (targetEl: HTMLElement, scopeSuffix: string) => void;
  onCopyToWord: () => Promise<boolean>;
  onUploadQuestionImage: (qNumber: number, file: File) => void;
  onRemoveQuestionImage: (qNumber: number) => void;
}

export const ExamPrintPreviewModal: React.FC<ExamPrintPreviewModalProps> = ({
  isOpen,
  onClose,
  initialScope,
  config,
  curriculumTitle,
  stageLabel,
  documentFont = 'times-new-roman',
  questions,
  naskahPages,
  kisiPages,
  kunciPages,
  customQuestionImages,
  totalMaxScore,
  isExporting,
  onExportPdf,
  onExportWord,
  onExportPrintHtml,
  onCopyToWord,
  onUploadQuestionImage,
  onRemoveQuestionImage,
}) => {
  const [scope, setScope] = useState<PrintPreviewScope>(initialScope);
  const [formalTypography, setFormalTypography] = useState<boolean>(true);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [printBlockedAlert, setPrintBlockedAlert] = useState<boolean>(false);
  const [copiedWord, setCopiedWord] = useState<boolean>(false);
  const [pendingUploadNo, setPendingUploadNo] = useState<number | null>(null);
  const [isPreparingPreview, setIsPreparingPreview] = useState<boolean>(false);

  const previewContainerRef = useRef<HTMLDivElement>(null);
  const stageViewportRef = useRef<HTMLDivElement>(null);
  const inlineImageInputRef = useRef<HTMLInputElement>(null);

  const fontOption = getDocumentFontOption(documentFont);
  const paperSpec = getExamPaperSpec(config.paperSize);

  const sectionRomanMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    let idx = 0;
    for (const q of questions) {
      if (!map[q.typeLabel]) {
        map[q.typeLabel] = ROMAN_NUMERALS[idx % ROMAN_NUMERALS.length];
        idx++;
      }
    }
    return map;
  }, [questions]);

  useEffect(() => {
    if (isOpen) {
      setScope(initialScope);
      setPrintBlockedAlert(false);
    }
  }, [isOpen, initialScope]);

  // Fit paper sheet cleanly inside narrow mobile viewports automatically
  useEffect(() => {
    if (!isOpen) return;
    const updateScale = () => {
      const vw = window.innerWidth;
      if (vw < paperSpec.widthPx + 46) {
        const available = Math.max(280, vw - 40);
        setZoomScale(Number(Math.min(1, available / paperSpec.widthPx).toFixed(2)));
      } else {
        setZoomScale(1);
      }
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [isOpen, paperSpec.widthPx]);

  // Smooth A4 skeleton loading transition when opening preview or switching scope/typography
  useEffect(() => {
    if (!isOpen) {
      setIsPreparingPreview(false);
      return;
    }
    setIsPreparingPreview(true);
    let rafId = 0;
    let timerId = 0;
    rafId = window.requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        setIsPreparingPreview(false);
      }, 260);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [isOpen, scope, formalTypography, documentFont]);

  if (!isOpen) return null;

  const includeNaskah =
    scope === 'naskah' || scope === 'soal-kunci' || scope === 'lengkap';
  const includeKunci =
    scope === 'kunci' || scope === 'soal-kunci' || scope === 'lengkap';
  const includeKisi = scope === 'kisi' || scope === 'lengkap';

  const totalPreviewPages =
    (includeNaskah ? naskahPages.length : 0) +
    (includeKunci ? kunciPages.length : 0) +
    (includeKisi ? kisiPages.length : 0);

  const uploadedImgCount = Object.keys(customQuestionImages).length;
  const visualQuestionsCount = questions.filter(
    (q) => q.visualRole || customQuestionImages[q.number]
  ).length;

  const scopeSuffix =
    scope === 'soal-kunci'
      ? 'Soal-dan-Kunci'
      : scope === 'lengkap'
      ? 'Paket-Lengkap'
      : scope === 'kunci'
      ? 'Kunci-Jawaban'
      : scope === 'kisi'
      ? 'Kisi-Kisi'
      : 'Naskah-Soal';

  const handleTriggerBrowserPrint = () => {
    setPrintBlockedAlert(false);
    requestAnimationFrame(() => {
      setTimeout(() => {
        triggerNativePrintWithFallback(() => {
          setPrintBlockedAlert(true);
        }, config.paperSize || 'A4');
      }, 150);
    });
  };

  const renderFormalKopHeader = (subtitleOverride?: string) => {
    const leftLogo = config.kopSoal.logoDataUrl;
    const rightLogo = config.kopSoal.secondaryLogoDataUrl;
    const useKop = config.kopSoal.enabled;

    if (!useKop) {
      return (
        <div className="border-b-2 border-slate-900 pb-2.5 mb-3 text-center">
          <div className="text-[11pt] font-bold uppercase tracking-wide">
            {config.schoolName || 'SATUAN PENDIDIKAN'} · {curriculumTitle}
          </div>
          <div className="text-[13pt] font-bold uppercase mt-0.5">
            {subtitleOverride || config.kopSoal.examHeaderTitle || config.assessmentType}
          </div>
          <div className="text-[10.5pt] mt-0.5">
            Mata Pelajaran: <strong>{config.subject}</strong> · Kelas:{' '}
            <strong>{config.gradeLabel}</strong> ({stageLabel}) · Tahun Ajaran:{' '}
            <strong>{config.kopSoal.academicYear || '2026/2027'}</strong>
          </div>
        </div>
      );
    }

    return (
      <div className="mb-3">
        <div className="flex items-center justify-between gap-3 border-b-[3px] border-double border-slate-950 pb-2">
          <div className="w-16 h-16 shrink-0 flex items-center justify-center">
            {leftLogo ? (
              <img
                src={leftLogo}
                alt="Logo Sekolah"
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="w-14 h-14 rounded-lg border border-slate-300 flex items-center justify-center text-slate-400">
                <GraduationCap className="w-6 h-6" />
              </div>
            )}
          </div>

          <div className="flex-1 text-center leading-tight min-w-0">
            {config.kopSoal.institutionLine1 && (
              <div className="text-[10pt] font-bold uppercase">
                {config.kopSoal.institutionLine1}
              </div>
            )}
            {config.kopSoal.institutionLine2 && (
              <div className="text-[10.5pt] font-bold uppercase">
                {config.kopSoal.institutionLine2}
              </div>
            )}
            <div className="text-[13.5pt] font-bold uppercase tracking-tight">
              {config.schoolName || 'NAMA SEKOLAH / MADRASAH'}
            </div>
            {config.kopSoal.schoolAddress && (
              <div className="text-[9.5pt] italic text-slate-700 mt-0.5">
                {config.kopSoal.schoolAddress}
              </div>
            )}
          </div>

          <div className="w-16 h-16 shrink-0 flex items-center justify-center">
            {config.kopSoal.kopLayout === 'dual-logo' && rightLogo ? (
              <img
                src={rightLogo}
                alt="Logo Instansi"
                className="w-full h-full object-contain"
              />
            ) : null}
          </div>
        </div>

        <div className="text-center mt-2">
          <div className="text-[12pt] font-bold uppercase">
            {subtitleOverride || config.kopSoal.examHeaderTitle || config.assessmentType}
          </div>
          <div className="text-[10.5pt] mt-0.5">
            Mata Pelajaran: <strong>{config.subject}</strong> &nbsp;|&nbsp; Kelas:{' '}
            <strong>{config.gradeLabel}</strong> &nbsp;|&nbsp; Tahun Ajaran:{' '}
            <strong>{config.kopSoal.academicYear || '2026/2027'}</strong> &nbsp;|&nbsp; Waktu:{' '}
            <strong>{config.kopSoal.durationText || '90 Menit'}</strong>
          </div>
        </div>
      </div>
    );
  };

  const renderStudentIdentityTable = () => (
    <table className="w-full border-collapse border border-slate-900 text-[11.5pt] leading-[1.15] mb-2">
      <tbody>
        <tr>
          <td className="border border-slate-900 px-2.5 py-1 font-bold w-[24%]">
            Nama Peserta Didik
          </td>
          <td className="border border-slate-900 px-2.5 py-1 w-[46%]">
            : .................................................
          </td>
          <td
            rowSpan={3}
            className="border border-slate-900 px-2.5 py-1 text-center align-middle w-[30%]"
          >
            <div className="text-[9.5pt] font-bold">NILAI / PARAF</div>
            <div className="text-[14.5pt] font-bold mt-1">____ / 100</div>
          </td>
        </tr>
        <tr>
          <td className="border border-slate-900 px-2.5 py-1 font-bold">
            Kelas / No. Absen
          </td>
          <td className="border border-slate-900 px-2.5 py-1">
            : {config.gradeLabel} / .........................
          </td>
        </tr>
        <tr>
          <td className="border border-slate-900 px-2.5 py-1 font-bold">
            Hari / Tanggal
          </td>
          <td className="border border-slate-900 px-2.5 py-1">
            : .................................................
          </td>
        </tr>
      </tbody>
    </table>
  );

  const renderPetunjukBox = () => (
    <div className="border border-slate-900 bg-slate-50 px-3 py-2 text-[11pt] leading-[1.15] mb-2">
      <div className="font-bold uppercase mb-1">Petunjuk Pengerjaan:</div>
      <ol className="list-decimal pl-5 space-y-0.5 leading-[1.15]">
        <li>Berdoalah terlebih dahulu sebelum mulai mengerjakan soal.</li>
        <li>Isilah identitas diri (Nama, Kelas, No. Absen, dan Hari/Tanggal) pada kolom yang tersedia.</li>
        <li>Periksa kelengkapan nomor urut dan kejelasan cetakan soal sebelum mengerjakan.</li>
        <li>Dahulukan mengerjakan soal yang dianggap mudah, kerjakan secara jujur, dan periksa kembali sebelum dikumpulkan.</li>
      </ol>
    </div>
  );

  return (
    <div className="print-modal-backdrop fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex flex-col">
      <div className="print-modal-shell flex-1 flex flex-col min-h-0 max-w-6xl w-full mx-auto my-0 sm:my-3 bg-slate-100 sm:rounded-2xl overflow-hidden shadow-2xl border border-slate-300">
        {/* TOP CONTROL HEADER (Hidden when printing) */}
        <div className="print:hidden bg-white border-b border-slate-200 p-3 sm:p-4 space-y-2.5 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Eye className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black text-slate-900 truncate">
                  Pratinjau Cetak SAS Standar Sekolah ({paperSpec.label})
                </h2>
                <p className="text-[11px] text-slate-600 truncate">
                  {paperSpec.fullLabel} · Margin 20 mm · {formalTypography ? `${fontOption.shortName} 12pt · Spasi 1,15` : 'Gaya Visual LKS'} · {totalPreviewPages} Lembar Siap Cetak
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0"
              aria-label="Tutup Pratinjau"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scope & Verification Status Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-bold">
              {(
                [
                  {
                    id: 'lengkap',
                    label: `Naskah SAS Lengkap (${naskahPages.length + kisiPages.length + kunciPages.length})`,
                  },
                  { id: 'naskah', label: `Naskah Soal (${naskahPages.length})` },
                  {
                    id: 'soal-kunci',
                    label: `Soal + Kunci Terpisah (${naskahPages.length + kunciPages.length})`,
                  },
                  { id: 'kisi', label: `Kisi-Kisi (${kisiPages.length})` },
                  { id: 'kunci', label: `Kunci Jawaban (${kunciPages.length})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScope(item.id)}
                  className={`px-2.5 py-1 rounded-lg transition whitespace-nowrap ${
                    scope === item.id
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {config.kopSoal.logoDataUrl ? 'Logo Terpasang' : 'Tanpa Logo'} · {visualQuestionsCount} Soal Bergambar ({uploadedImgCount} Unggahan)
                </span>
              </span>

              <button
                type="button"
                onClick={() => setFormalTypography((v) => !v)}
                className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800"
              >
                {formalTypography ? `${fontOption.shortName} 12pt · Spasi 1,15` : 'Gaya LKS Bergambar'}
              </button>

              <div className="inline-flex items-center gap-1 border border-slate-300 bg-white rounded-lg px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))))}
                  className="p-1 hover:bg-slate-100 rounded"
                  title="Perkecil"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="min-w-10 text-center tabular-nums">
                  {Math.round(zoomScale * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => Math.min(1.15, Number((z + 0.1).toFixed(2))))}
                  className="p-1 hover:bg-slate-100 rounded"
                  title="Perbesar"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Action Buttons Bar */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={handleTriggerBrowserPrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Kirim ke Printer (Cetak)</span>
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={async () => {
                if (!previewContainerRef.current) return;
                await onExportPdf(previewContainerRef.current, scopeSuffix);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Menyusun PDF...' : 'Unduh PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onExportWord}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Unduh Word (.doc)</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                const ok = await onCopyToWord();
                if (ok) {
                  setCopiedWord(true);
                  setTimeout(() => setCopiedWord(false), 2400);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-xs font-bold transition"
            >
              {copiedWord ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Tersalin ke Word!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Rapi ke Word</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (!previewContainerRef.current) return;
                onExportPrintHtml(previewContainerRef.current, scopeSuffix);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-bold transition"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>File Siap Cetak (.html)</span>
            </button>
          </div>

          {printBlockedAlert && (
            <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-xl p-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Dialog cetak langsung diblokir oleh mode pratinjau/peramban. Klik{' '}
                  <strong>Unduh PDF</strong> atau <strong>File Siap Cetak (.html)</strong> di atas untuk langsung mencetak dengan hasil {paperSpec.label} identik.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* PREVIEW PAPER VIEWPORT */}
        <div
          ref={stageViewportRef}
          className="print-modal-body flex-1 overflow-auto p-3 sm:p-6 bg-slate-300/70"
        >
          <div
            className="mx-auto print:w-full"
            style={{
              width: zoomScale < 1 ? `${Math.round(paperSpec.widthPx * zoomScale)}px` : `${paperSpec.widthPx}px`,
            }}
          >
            {isPreparingPreview && (
              <div
                data-html2canvas-ignore="true"
                className="print:hidden origin-top-left bg-white border border-slate-300 shadow-lg p-[20mm] space-y-5 animate-pulse"
                style={{
                  width: `${paperSpec.widthPx}px`,
                  minHeight: `${paperSpec.minHeightPx}px`,
                  transform: zoomScale !== 1 ? `scale(${zoomScale})` : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    <span>Menyiapkan pratinjau naskah {paperSpec.label} ({fontOption.shortName} 12pt)...</span>
                  </span>
                  <div className="h-4 w-24 rounded bg-slate-200" />
                </div>

                {/* Kop Sekolah Skeleton */}
                <div className="flex items-center gap-4 border-b-4 border-double border-slate-200 pb-4">
                  <div className="w-16 h-16 rounded-xl bg-slate-200 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-2/3 mx-auto rounded bg-slate-200" />
                    <div className="h-4 w-3/4 mx-auto rounded bg-slate-200" />
                    <div className="h-5 w-4/5 mx-auto rounded bg-slate-300" />
                    <div className="h-3 w-1/2 mx-auto rounded bg-slate-200" />
                  </div>
                  <div className="w-16 h-16 rounded-xl bg-slate-100 shrink-0" />
                </div>

                {/* Judul & Metadata Skeleton */}
                <div className="space-y-2 py-1">
                  <div className="h-4 w-1/2 mx-auto rounded bg-slate-300" />
                  <div className="h-3 w-3/4 mx-auto rounded bg-slate-200" />
                </div>

                {/* Identitas Siswa Table Skeleton */}
                <div className="border border-slate-200 rounded-md p-3 space-y-2 bg-slate-50/70">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2 space-y-2">
                      <div className="h-4 w-full rounded bg-slate-200" />
                      <div className="h-4 w-full rounded bg-slate-200" />
                      <div className="h-4 w-full rounded bg-slate-200" />
                    </div>
                    <div className="h-16 rounded bg-slate-200" />
                  </div>
                </div>

                {/* Petunjuk Skeleton */}
                <div className="border border-slate-200 rounded-md p-3 space-y-2">
                  <div className="h-3.5 w-40 rounded bg-slate-300" />
                  <div className="h-3 w-full rounded bg-slate-200" />
                  <div className="h-3 w-11/12 rounded bg-slate-200" />
                  <div className="h-3 w-4/5 rounded bg-slate-200" />
                </div>

                {/* Kisi-Kisi / Soal Skeleton */}
                <div className="space-y-3 pt-2">
                  <div className="h-4 w-56 rounded bg-slate-300" />
                  {[1, 2, 3].map((row) => (
                    <div key={row} className="space-y-2 p-3 border border-slate-200 rounded-lg">
                      <div className="h-3.5 w-1/3 rounded bg-slate-300" />
                      <div className="h-3 w-full rounded bg-slate-200" />
                      <div className="h-3 w-5/6 rounded bg-slate-200" />
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div className="h-3 rounded bg-slate-100" />
                        <div className="h-3 rounded bg-slate-100" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div
              ref={previewContainerRef}
              className={`origin-top-left space-y-6 print:space-y-0 transition-opacity duration-300 ${
                formalTypography ? 'a4-formal-doc' : ''
              } ${
                isPreparingPreview
                  ? 'opacity-0 max-h-0 overflow-hidden pointer-events-none print:opacity-100 print:max-h-none print:overflow-visible'
                  : 'opacity-100'
              }`}
              style={
                {
                  width: `${paperSpec.widthPx}px`,
                  transform: zoomScale !== 1 ? `scale(${zoomScale})` : undefined,
                  ...(formalTypography ? { '--doc-font-family': fontOption.cssStack } : {}),
                } as React.CSSProperties
              }
            >
              {/* URUTAN 1..4 (SAS): KOP SEKOLAH -> IDENTITAS SISWA -> PETUNJUK -> KISI-KISI */}
              {includeKisi &&
                kisiPages.map((pageRows, pIdx) => {
                  const sheetNum = pIdx + 1;
                  const totalKisi = kisiPages.length;
                  return (
                    <div
                      key={`prev-kisi-${sheetNum}`}
                      className="a4-print-page a4-print-break bg-white border border-slate-300 shadow-lg p-[20mm] space-y-2.5 text-black leading-[1.15] print:border-0 print:shadow-none print:p-0"
                    >
                      {sheetNum === 1 ? (
                        <>
                          {renderFormalKopHeader()}
                          {includeNaskah && renderStudentIdentityTable()}
                          {includeNaskah && renderPetunjukBox()}
                          <div className="border-b-2 border-slate-900 pb-1 flex items-center justify-between text-[12pt] font-bold uppercase">
                            <span>A. Kisi-Kisi Penyusunan Soal ({questions.length} Butir)</span>
                            <span className="text-[10pt] font-normal">
                              Lembar {sheetNum}/{totalKisi}
                            </span>
                          </div>
                          <div className="text-[10.5pt] leading-[1.15]">
                            <strong>Tujuan Pembelajaran:</strong>{' '}
                            {config.learningObjective || config.topic}
                          </div>
                        </>
                      ) : (
                        <div className="border-b-2 border-slate-900 pb-1 flex items-center justify-between text-[11pt] font-bold">
                          <span>Kisi-Kisi Penyusunan Soal (Lanjutan)</span>
                          <span>
                            Halaman {sheetNum} dari {totalKisi}
                          </span>
                        </div>
                      )}

                      <table className="w-full border-collapse border border-slate-900 text-[10.5pt] leading-[1.15]">
                        <thead className="bg-slate-100">
                          <tr>
                            <th className="border border-slate-900 px-2 py-1 text-center w-9">No</th>
                            <th className="border border-slate-900 px-2 py-1 text-left">
                              Indikator Pencapaian
                            </th>
                            <th className="border border-slate-900 px-2 py-1 text-left">
                              Bentuk Soal
                            </th>
                            <th className="border border-slate-900 px-2 py-1 text-center w-12">
                              Level
                            </th>
                            <th className="border border-slate-900 px-2 py-1 text-center w-16">
                              Kesulitan
                            </th>
                            <th className="border border-slate-900 px-2 py-1 text-center w-12">
                              Bobot
                            </th>
                            <th className="border border-slate-900 px-2 py-1 text-left">
                              Stimulus Visual
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {pageRows.map((item) => (
                            <tr key={item.number}>
                              <td className="border border-slate-900 px-2 py-1 text-center font-bold">
                                {item.number}
                              </td>
                              <td className="border border-slate-900 px-2 py-1">{item.indicator}</td>
                              <td className="border border-slate-900 px-2 py-1">{item.typeLabel}</td>
                              <td className="border border-slate-900 px-2 py-1 text-center">
                                {item.level}
                              </td>
                              <td className="border border-slate-900 px-2 py-1 text-center">
                                {item.difficultyLabel}
                              </td>
                              <td className="border border-slate-900 px-2 py-1 text-center">
                                {item.scoreWeight}
                              </td>
                              <td className="border border-slate-900 px-2 py-1">
                                {item.visualRole
                                  ? item.visualLabel
                                  : customQuestionImages[item.number]
                                  ? 'Gambar Unggahan'
                                  : 'Teks'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      <div className="border-t border-slate-400 pt-1.5 flex items-center justify-between text-[10pt] italic text-slate-700">
                        <span>Kisi-Kisi Asesmen — {config.subject}</span>
                        <span>
                          Halaman {sheetNum} dari {totalKisi}
                        </span>
                      </div>
                    </div>
                  );
                })}

              {/* SCREEN-ONLY VISUAL SECTION SEPARATOR BETWEEN KISI-KISI & NASKAH SOAL */}
              {includeKisi && includeNaskah && (
                <div
                  data-html2canvas-ignore="true"
                  className="print:hidden flex items-center gap-3 py-1 text-xs font-extrabold text-sky-900"
                >
                  <div className="h-0.5 flex-1 bg-sky-400" />
                  <span className="px-3 py-1 rounded-full bg-sky-100 border border-sky-300">
                    Lanjut Ke Bagian Naskah Soal (Nomor Urut 1 – {questions.length})
                  </span>
                  <div className="h-0.5 flex-1 bg-sky-400" />
                </div>
              )}

              {/* URUTAN 5: NASKAH SOAL (NO. 1 S.D. N BERURUTAN) */}
              {includeNaskah &&
                naskahPages.map((pageItems, pIdx) => {
                  const sheetNumber = pIdx + 1;
                  const totalNaskah = naskahPages.length;
                  const prevPageLastType =
                    pIdx > 0 && naskahPages[pIdx - 1].length > 0
                      ? naskahPages[pIdx - 1][naskahPages[pIdx - 1].length - 1].typeLabel
                      : null;

                  const groupedSections: {
                    typeLabel: string;
                    isContinued: boolean;
                    items: StructuredExamQuestionForExport[];
                  }[] = [];
                  for (const q of pageItems) {
                    const last = groupedSections[groupedSections.length - 1];
                    if (last && last.typeLabel === q.typeLabel) {
                      last.items.push(q);
                    } else {
                      groupedSections.push({
                        typeLabel: q.typeLabel,
                        isContinued:
                          groupedSections.length === 0 && prevPageLastType === q.typeLabel,
                        items: [q],
                      });
                    }
                  }

                  return (
                    <div
                      key={`prev-naskah-${sheetNumber}`}
                      className="a4-print-page a4-print-break bg-white border border-slate-300 shadow-lg p-[20mm] space-y-2.5 text-black leading-[1.15] print:border-0 print:shadow-none print:p-0"
                    >
                      {sheetNumber === 1 && !includeKisi ? (
                        <>
                          {renderFormalKopHeader()}
                          {renderStudentIdentityTable()}
                          {renderPetunjukBox()}
                          <div className="border-b-2 border-slate-900 pb-1 pt-0.5 flex items-center justify-between text-[12pt] font-bold uppercase">
                            <span>Naskah Soal ({questions.length} Butir)</span>
                            <span className="text-[10.5pt] font-normal">
                              Lembar {sheetNumber} / {totalNaskah}
                            </span>
                          </div>
                        </>
                      ) : sheetNumber === 1 && includeKisi ? (
                        <div className="border-b-2 border-slate-900 pb-1 flex items-center justify-between text-[12pt] font-bold uppercase">
                          <span>
                            B. Naskah Soal ({questions.length} Butir) — {config.subject} ({config.gradeLabel})
                          </span>
                          <span className="text-[10.5pt] font-normal">
                            Lembar {sheetNumber} / {totalNaskah}
                          </span>
                        </div>
                      ) : (
                        <div className="border-b-2 border-slate-900 pb-1 flex items-center justify-between text-[11pt] font-bold">
                          <span>
                            Naskah Soal (Lanjutan) — {config.subject} ({config.gradeLabel})
                          </span>
                          <span>
                            Lembar {sheetNumber} dari {totalNaskah}
                          </span>
                        </div>
                      )}

                      <div className="space-y-2.5">
                        {groupedSections.map((sec, sIdx) => (
                          <div key={`${sec.typeLabel}-${sIdx}`} className="space-y-2">
                            <div className="text-[11.5pt] font-bold border-b border-slate-300 pb-0.5 leading-[1.15]">
                              {sectionRomanMap[sec.typeLabel] || ROMAN_NUMERALS[sIdx % ROMAN_NUMERALS.length]}.{' '}
                              {sec.typeLabel}
                              {sec.isContinued ? ' (Lanjutan)' : ''} (No. {sec.items[0].number}
                              {sec.items.length > 1
                                ? ` – ${sec.items[sec.items.length - 1].number}`
                                : ''}
                              )
                            </div>

                            <div className="space-y-2.5">
                              {sec.items.map((q) => (
                                <div
                                  key={q.number}
                                  className="question-print-card break-inside-avoid flex items-start gap-2.5 leading-[1.15]"
                                >
                                  <div className="w-7 shrink-0 font-bold text-[12pt] text-right leading-[1.15]">
                                    {q.number}.
                                  </div>
                                  <div className="flex-1 min-w-0 space-y-1 leading-[1.15]">
                                    {q.visualRole ? (
                                      <ExamVisualRenderer
                                        visualRole={q.visualRole}
                                        designStyleLabel={config.imageDesignStyle}
                                        questionNumber={q.number}
                                        subject={config.subject}
                                        topic={config.topic}
                                        gradeLabel={config.gradeLabel}
                                        compact
                                        formalPrint={formalTypography}
                                        showDownload={false}
                                        customImageDataUrl={customQuestionImages[q.number]}
                                        onUploadCustomImage={(f) =>
                                          onUploadQuestionImage(q.number, f)
                                        }
                                        onRemoveCustomImage={() =>
                                          onRemoveQuestionImage(q.number)
                                        }
                                      />
                                    ) : customQuestionImages[q.number] ? (
                                      <div className="my-1.5 space-y-1">
                                        <img
                                          src={customQuestionImages[q.number]}
                                          alt={`Gambar Soal ${q.number}`}
                                          className="max-h-48 w-auto max-w-full object-contain rounded border border-slate-300"
                                        />
                                        <div
                                          data-html2canvas-ignore="true"
                                          className="print:hidden flex items-center gap-1.5"
                                        >
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setPendingUploadNo(q.number);
                                              inlineImageInputRef.current?.click();
                                            }}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-900 text-[10px] font-bold"
                                          >
                                            <Upload className="w-3 h-3" />
                                            <span>Ganti Gambar</span>
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <div
                                        data-html2canvas-ignore="true"
                                        className="print:hidden flex justify-end"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setPendingUploadNo(q.number);
                                            inlineImageInputRef.current?.click();
                                          }}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10px] font-bold"
                                        >
                                          <ImagePlus className="w-3 h-3" />
                                          <span>+ Sisipkan Gambar Soal #{q.number}</span>
                                        </button>
                                      </div>
                                    )}

                                    <div className="text-[12pt] leading-[1.15] text-justify">
                                      {q.stem}
                                    </div>

                                    {q.dataTable && (
                                      <table className="w-full border-collapse border border-slate-900 text-[11pt] leading-[1.15] my-1.5">
                                        <thead className="bg-slate-100">
                                          <tr>
                                            {q.dataTable.headers.map((h, hIdx) => (
                                              <th
                                                key={hIdx}
                                                className="border border-slate-900 px-2 py-1 text-left font-bold"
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
                                                  className="border border-slate-900 px-2 py-1 align-top"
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
                                      <div className="space-y-0.5 pl-1 text-[11.5pt] leading-[1.15]">
                                        {q.options.map((opt) => (
                                          <div key={opt}>{opt}</div>
                                        ))}
                                      </div>
                                    ) : !q.dataTable ? (
                                      <div className="pt-2 text-[11pt] text-slate-600 leading-[1.15]">
                                        Jawaban: ___________________________________________________
                                      </div>
                                    ) : null}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="border-t border-slate-400 pt-1.5 mt-3 flex items-center justify-between text-[10pt] italic text-slate-700">
                        <span>
                          {config.schoolName || 'Naskah Asesmen'} · {config.subject} ({config.gradeLabel})
                        </span>
                        <span>
                          Halaman {sheetNumber} dari {totalNaskah}
                          {sheetNumber === totalNaskah ? ' — Akhir Naskah Soal' : ''}
                        </span>
                      </div>
                    </div>
                  );
                })}

              {/* SCREEN-ONLY VISUAL SECTION SEPARATOR BEFORE KUNCI JAWABAN */}
              {(includeNaskah || includeKisi) && includeKunci && (
                <div
                  data-html2canvas-ignore="true"
                  className="print:hidden flex items-center gap-3 py-1 text-xs font-extrabold text-emerald-900"
                >
                  <div className="h-0.5 flex-1 bg-emerald-400" />
                  <span className="px-3 py-1 rounded-full bg-emerald-100 border border-emerald-300">
                    Pemisah Halaman {paperSpec.label} — Kunci Jawaban Di Halaman Terpisah
                  </span>
                  <div className="h-0.5 flex-1 bg-emerald-400" />
                </div>
              )}

              {/* URUTAN 6: KUNCI JAWABAN & PEMBAHASAN (WAJIB DI HALAMAN TERPISAH) */}
              {includeKunci &&
                kunciPages.map((pageItems, pIdx) => {
                  const sheetNum = pIdx + 1;
                  const totalKunci = kunciPages.length;
                  return (
                    <div
                      key={`prev-kunci-${sheetNum}`}
                      className="a4-print-page a4-print-break bg-white border border-slate-300 shadow-lg p-[20mm] space-y-2.5 text-black leading-[1.15] print:border-0 print:shadow-none print:p-0"
                    >
                      {sheetNum === 1 ? (
                        <>
                          {renderFormalKopHeader('KUNCI JAWABAN & PEMBAHASAN DETAIL')}
                          <div className="text-[11.5pt] font-bold leading-[1.15]">
                            1. Rekap Kunci Jawaban Cepat (Skor Maksimal: {totalMaxScore} Poin)
                          </div>
                          <table className="w-full border-collapse border border-slate-900 text-[10.5pt] leading-[1.15]">
                            <thead className="bg-slate-100">
                              <tr>
                                <th className="border border-slate-900 px-2 py-1 text-center w-10">
                                  No
                                </th>
                                <th className="border border-slate-900 px-2 py-1 text-left">
                                  Bentuk Soal
                                </th>
                                <th className="border border-slate-900 px-2 py-1 text-center w-14">
                                  Level
                                </th>
                                <th className="border border-slate-900 px-2 py-1 text-center">
                                  Kunci Jawaban
                                </th>
                                <th className="border border-slate-900 px-2 py-1 text-center w-14">
                                  Bobot
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {questions.map((it) => (
                                <tr key={it.number}>
                                  <td className="border border-slate-900 px-2 py-0.5 text-center font-bold">
                                    {it.number}
                                  </td>
                                  <td className="border border-slate-900 px-2 py-0.5">
                                    {it.typeLabel}
                                  </td>
                                  <td className="border border-slate-900 px-2 py-0.5 text-center">
                                    {it.level}
                                  </td>
                                  <td className="border border-slate-900 px-2 py-0.5 text-center font-bold">
                                    {it.answerKey}
                                  </td>
                                  <td className="border border-slate-900 px-2 py-0.5 text-center">
                                    {it.scoreWeight}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>

                          {config.includeScoringRubric && (
                            <div className="border border-slate-900 bg-slate-50 p-2 text-[10.5pt] leading-[1.15]">
                              <strong>Pedoman Penskoran &amp; KKTP:</strong> Nilai Akhir = (Skor
                              Perolehan / {totalMaxScore}) &times; 100 · &ge; 86 (Mahir) · 75–85
                              (Tuntas) · &lt; 75 (Remedial).
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="border-b-2 border-slate-900 pb-1 flex items-center justify-between text-[11pt] font-bold">
                          <span>
                            Kunci Jawaban &amp; Pembahasan (Lanjutan) — {config.subject}
                          </span>
                          <span>
                            Halaman {sheetNum} dari {totalKunci}
                          </span>
                        </div>
                      )}

                      <div className="text-[11.5pt] font-bold pt-1 leading-[1.15]">
                        {sheetNum === 1
                          ? '2. Pembahasan Langkah Demi Langkah Per Soal'
                          : 'Pembahasan Detail (Lanjutan)'}
                      </div>

                      <table className="w-full border-collapse border border-slate-900 text-[10.5pt] leading-[1.15]">
                        <thead className="bg-slate-100">
                          <tr>
                            <th className="border border-slate-900 px-2 py-1 text-center w-10">
                              No
                            </th>
                            <th className="border border-slate-900 px-2 py-1 text-center w-28">
                              Kunci &amp; Bobot
                            </th>
                            <th className="border border-slate-900 px-2 py-1 text-left">
                              Konsep Inti, Langkah Analisis &amp; Catatan
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {pageItems.map((item) => (
                            <tr key={item.number}>
                              <td className="border border-slate-900 px-2 py-1 text-center font-bold align-top">
                                {item.number}
                              </td>
                              <td className="border border-slate-900 px-2 py-1 text-center align-top">
                                <strong>{item.answerKey}</strong>
                                <div className="text-[9.5pt]">({item.scoreWeight} poin)</div>
                              </td>
                              <td className="border border-slate-900 px-2 py-1 align-top text-justify space-y-0.5 leading-[1.15]">
                                <div>
                                  <strong>Konsep:</strong> {item.coreConcept}
                                </div>
                                <div>
                                  <strong>Analisis:</strong> {item.stepAnalysis.join(' → ')}
                                </div>
                                <div>
                                  <strong>Catatan:</strong> {item.distractorNotes}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      <div className="border-t border-slate-400 pt-1.5 flex items-center justify-between text-[10pt] italic text-slate-700">
                        <span>Kunci Jawaban Guru — {config.subject} ({config.gradeLabel})</span>
                        <span>
                          Halaman {sheetNum} dari {totalKunci}
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      </div>

      {/* Hidden inline file upload input for attaching/replacing images directly from preview */}
      <input
        ref={inlineImageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && pendingUploadNo !== null) {
            onUploadQuestionImage(pendingUploadNo, f);
          }
          setPendingUploadNo(null);
          e.target.value = '';
        }}
      />
    </div>
  );
};
