import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { DocumentFontFamily, getDocumentFontOption } from '../types';
import { ExamPaperSize, getExamPaperSpec } from '../data/examGeneratorData';

export interface ExportKopMetadata {
  enabled?: boolean;
  institutionLine1?: string;
  institutionLine2?: string;
  schoolName?: string;
  schoolAddress?: string;
  examHeaderTitle?: string;
  academicYear?: string;
  durationText?: string;
  teacherName?: string;
  logoDataUrl?: string;
  secondaryLogoDataUrl?: string;
}

export interface ExportMetadata {
  title: string;
  topic: string;
  subject: string;
  gradeClass: string;
  categoryTitle?: string;
  targetAI?: string;
  fontFamily?: DocumentFontFamily;
  paperSize?: ExamPaperSize;
  skipStudentIdentity?: boolean;
  kopSoal?: ExportKopMetadata;
  customQuestionImages?: Record<number, string>;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const WORD_PAGE_BREAK = `<br clear="all" style="page-break-before: always; mso-break-type: page;" />`;

/**
 * Converts markdown-like text to structured HTML for Microsoft Word export (configurable font 12pt, line spacing 1.15, A4 standard)
 */
function markdownToWordHtml(
  markdown: string,
  fontCss = "'Times New Roman', Times, Georgia, serif"
): string {
  const lines = markdown.split('\n');
  let html = '';
  let inTable = false;
  let inList = false;
  let seenMainHeading = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (
      line === '---PAGEBREAK---' ||
      line === '<!-- PAGE_BREAK -->' ||
      line === '***PAGEBREAK***'
    ) {
      if (inTable) {
        html += '</table>';
        inTable = false;
      }
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      html += WORD_PAGE_BREAK;
      continue;
    }

    // Horizontal rule -> clean thin separator (unless immediately before heading)
    if (line === '---' || line === '***') {
      if (inTable) {
        html += '</table>';
        inTable = false;
      }
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      html += '<hr style="border: none; border-top: 1px solid #94a3b8; margin: 10pt 0;" />';
      continue;
    }

    // Table detection
    if (line.startsWith('|') && line.endsWith('|')) {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      if (!inTable) {
        html += `<table border="1" cellpadding="6" cellspacing="0" style="border-collapse: collapse; width: 100%; margin: 10pt 0; border: 1pt solid #000000; font-family: ${fontCss}; font-size: 11pt;">`;
        inTable = true;
      }

      if (line.match(/^\|[\s\-:]+\|/)) {
        continue;
      }

      const cells = line.split('|').slice(1, -1);
      html += '<tr>';
      const isHeader = i > 0 && lines[i + 1] && lines[i + 1].trim().match(/^\|[\s\-:]+\|/);

      cells.forEach((c) => {
        const text = c
          .trim()
          .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
          .replace(/<br\s*\/?>/gi, '<br/>');
        if (isHeader) {
          html += `<th style="background-color: #f1f5f9; color: #000000; font-weight: bold; text-align: left; padding: 6pt 8pt; border: 1pt solid #000000;">${text}</th>`;
        } else {
          html += `<td style="padding: 5pt 8pt; border: 1pt solid #000000; vertical-align: top;">${text}</td>`;
        }
      });
      html += '</tr>';
      continue;
    } else if (inTable) {
      html += '</table>';
      inTable = false;
    }

    // List item
    if (line.match(/^[-*]\s+/)) {
      if (!inList) {
        html += `<ul style="margin: 6pt 0; padding-left: 18pt; font-family: ${fontCss}; font-size: 12pt;">`;
        inList = true;
      }
      const itemText = line.replace(/^[-*]\s+/, '').replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
      html += `<li style="margin-bottom: 3pt; line-height: 1.15;">${itemText}</li>`;
      continue;
    } else if (inList) {
      html += '</ul>';
      inList = false;
    }

    if (!line) {
      html += '<div style="height: 3pt;"></div>';
      continue;
    }

    // Headings
    if (line.startsWith('# ')) {
      html += `<h1 style="font-family: ${fontCss}; color: #000000; font-size: 14pt; font-weight: bold; text-transform: uppercase; text-align: center; margin: 8pt 0 6pt 0; border-bottom: 1.5pt solid #000000; padding-bottom: 4pt; line-height: 1.15;">${line.substring(2)}</h1>`;
    } else if (line.startsWith('## ')) {
      const headingTitle = line.substring(3);
      const needsPageBreak =
        seenMainHeading &&
        /(kunci jawaban|prompt hasil jadi|daftar prompt)/i.test(headingTitle);
      if (needsPageBreak) {
        html += WORD_PAGE_BREAK;
      }
      seenMainHeading = true;
      html += `<h2 style="font-family: ${fontCss}; color: #000000; font-size: 12.5pt; font-weight: bold; margin: 10pt 0 5pt 0; border-bottom: 1pt solid #0f172a; padding-bottom: 2pt; line-height: 1.15;">${headingTitle}</h2>`;
    } else if (line.startsWith('### ')) {
      html += `<h3 style="font-family: ${fontCss}; color: #000000; font-size: 12pt; font-weight: bold; margin: 8pt 0 4pt 0; background-color: #f8fafc; padding: 3pt 6pt; border-left: 3pt solid #0f172a; line-height: 1.15;">${line.substring(4)}</h3>`;
    } else if (line.startsWith('>')) {
      const quoteText = line
        .replace(/^>\s*/, '')
        .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
      html += `<div style="margin: 3pt 0; padding: 3pt 8pt; border-left: 2pt solid #475569; font-style: italic; font-size: 11pt; line-height: 1.15;">${quoteText}</div>`;
    } else {
      const formatted = line
        .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
        .replace(/\*(.*?)\*/g, '<i>$1</i>')
        .replace(/`([^`]+)`/g, '<span style="font-family: \'Courier New\', monospace; font-size: 10.5pt; background-color: #f1f5f9; padding: 1pt 3pt;">$1</span>');

      html += `<p style="margin: 3pt 0; line-height: 1.15; font-size: 12pt; font-family: ${fontCss}; color: #000000; text-align: justify;">${formatted}</p>`;
    }
  }

  if (inTable) html += '</table>';
  if (inList) html += '</ul>';

  return html;
}

function buildKopWordHeaderHtml(
  metadata: ExportMetadata,
  fontCss = "'Times New Roman', Times, Georgia, serif"
): string {
  if (metadata.kopSoal?.enabled) {
    return `<table style="width: 100%; border-collapse: collapse; border-bottom: 3px double #000000; margin-bottom: 10pt; padding-bottom: 6pt;">
      <tr>
        ${
          metadata.kopSoal.logoDataUrl
            ? `<td style="width: 68pt; text-align: center; vertical-align: middle; border: none;"><img src="${metadata.kopSoal.logoDataUrl}" width="60" height="60" style="object-fit: contain;" /></td>`
            : ''
        }
        <td style="text-align: center; vertical-align: middle; padding: 2pt 6pt; border: none; font-family: ${fontCss};">
          ${metadata.kopSoal.institutionLine1 ? `<div style="font-size: 10pt; font-weight: bold; text-transform: uppercase;">${escapeHtml(metadata.kopSoal.institutionLine1)}</div>` : ''}
          ${metadata.kopSoal.institutionLine2 ? `<div style="font-size: 11pt; font-weight: bold; text-transform: uppercase;">${escapeHtml(metadata.kopSoal.institutionLine2)}</div>` : ''}
          <div style="font-size: 14pt; font-weight: bold; text-transform: uppercase; margin: 2pt 0;">${escapeHtml(metadata.kopSoal.schoolName || metadata.categoryTitle || 'SATUAN PENDIDIKAN')}</div>
          ${metadata.kopSoal.schoolAddress ? `<div style="font-size: 9.5pt; font-style: italic;">${escapeHtml(metadata.kopSoal.schoolAddress)}</div>` : ''}
        </td>
        ${
          metadata.kopSoal.secondaryLogoDataUrl
            ? `<td style="width: 68pt; text-align: center; vertical-align: middle; border: none;"><img src="${metadata.kopSoal.secondaryLogoDataUrl}" width="60" height="60" style="object-fit: contain;" /></td>`
            : ''
        }
      </tr>
    </table>
    <div style="text-align: center; margin-bottom: 10pt; font-family: ${fontCss};">
      <div style="font-size: 12pt; font-weight: bold; text-transform: uppercase;">${escapeHtml(metadata.kopSoal.examHeaderTitle || metadata.title)}</div>
      <div style="font-size: 11pt;">Mata Pelajaran: <b>${escapeHtml(metadata.subject)}</b> &nbsp;|&nbsp; Kelas: <b>${escapeHtml(metadata.gradeClass)}</b> &nbsp;|&nbsp; Tahun Ajaran: <b>${escapeHtml(metadata.kopSoal.academicYear || '2026/2027')}</b> &nbsp;|&nbsp; Waktu: <b>${escapeHtml(metadata.kopSoal.durationText || '90 Menit')}</b></div>
    </div>`;
  }

  return `<div style="text-align: center; border-bottom: 3px double #000000; padding-bottom: 8pt; margin-bottom: 10pt; font-family: ${fontCss};">
    <div style="font-size: 13pt; font-weight: bold; text-transform: uppercase;">${escapeHtml(metadata.title || metadata.topic)}</div>
    <div style="font-size: 11pt; margin-top: 2pt;">Mata Pelajaran: <b>${escapeHtml(metadata.subject)}</b> &nbsp;|&nbsp; Jenjang/Kelas: <b>${escapeHtml(metadata.gradeClass)}</b></div>
  </div>`;
}

function buildStudentIdentityWordTableHtml(
  metadata: ExportMetadata,
  fontCss = "'Times New Roman', Times, Georgia, serif"
): string {
  return `<table style="width: 100%; border-collapse: collapse; margin-bottom: 8pt; font-family: ${fontCss}; font-size: 11.5pt; line-height: 1.15; border: 1pt solid #000000;">
    <tr>
      <td style="width: 24%; padding: 4pt 7pt; border: 1pt solid #000000; font-weight: bold;">Nama Peserta Didik</td>
      <td style="width: 48%; padding: 4pt 7pt; border: 1pt solid #000000;">: ..................................................</td>
      <td rowspan="3" style="width: 28%; padding: 4pt 7pt; border: 1pt solid #000000; text-align: center; vertical-align: middle;">
        <div style="font-size: 10pt; font-weight: bold;">NILAI / PARAF</div>
        <div style="font-size: 15pt; font-weight: bold; margin-top: 6pt;">______ / 100</div>
      </td>
    </tr>
    <tr>
      <td style="padding: 4pt 7pt; border: 1pt solid #000000; font-weight: bold;">Kelas / No. Absen</td>
      <td style="padding: 4pt 7pt; border: 1pt solid #000000;">: ${escapeHtml(metadata.gradeClass)} / .....................</td>
    </tr>
    <tr>
      <td style="padding: 4pt 7pt; border: 1pt solid #000000; font-weight: bold;">Hari / Tanggal</td>
      <td style="padding: 4pt 7pt; border: 1pt solid #000000;">: ..................................................</td>
    </tr>
  </table>`;
}

function buildPetunjukWordHtml(
  fontCss = "'Times New Roman', Times, Georgia, serif"
): string {
  return `<div style="border: 1pt solid #000000; background-color: #f8fafc; padding: 6pt 9pt; margin-bottom: 10pt; font-family: ${fontCss}; font-size: 11.5pt; line-height: 1.15;">
    <div style="font-weight: bold; text-transform: uppercase; margin-bottom: 3pt;">Petunjuk Pengerjaan:</div>
    <ol style="margin: 0; padding-left: 16pt; line-height: 1.15;">
      <li style="margin-bottom: 2pt;">Berdoalah terlebih dahulu sebelum mulai mengerjakan soal.</li>
      <li style="margin-bottom: 2pt;">Isilah identitas diri (Nama, Kelas, No. Absen, dan Hari/Tanggal) pada kolom yang tersedia.</li>
      <li style="margin-bottom: 2pt;">Periksa kelengkapan nomor urut dan kejelasan cetakan soal sebelum mengerjakan.</li>
      <li>Dahulukan mengerjakan soal yang dianggap mudah, kerjakan secara jujur, dan periksa kembali sebelum dikumpulkan.</li>
    </ol>
  </div>`;
}

function wrapWordHtmlDocument(
  title: string,
  bodyInnerHtml: string,
  fontCss = "'Times New Roman', Times, Georgia, serif",
  paperSize: ExamPaperSize = 'A4'
): string {
  const paperSpec = getExamPaperSpec(paperSize);
  return `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)}</title>
  <style>
    @page Section1 {
      size: ${paperSpec.widthPt}pt ${paperSpec.heightPt}pt; /* ${paperSpec.fullLabel} Portrait */
      margin: 20mm 20mm 20mm 20mm; /* Margin standar SAS (2 cm) */
      mso-header-margin: 12mm;
      mso-footer-margin: 12mm;
      mso-paper-source: 0;
    }
    div.Section1 { page: Section1; }
    body {
      font-family: ${fontCss};
      font-size: 12pt;
      color: #000000;
      line-height: 1.15;
    }
    table {
      font-family: ${fontCss};
      border-collapse: collapse;
      line-height: 1.15;
    }
    p, div, li, td, th {
      font-family: ${fontCss};
      line-height: 1.15;
    }
  </style>
</head>
<body>
  <div class="Section1">
    ${bodyInnerHtml}
  </div>
</body>
</html>`;
}

/**
 * 1. Export as Word Document (.doc) — configurable font 12pt, spasi 1.15, A4 standard margins (20mm)
 */
export function exportToWordDoc(
  filename: string,
  content: string,
  metadata: ExportMetadata
): void {
  const fontCss = getDocumentFontOption(metadata.fontFamily).cssStack;
  let parsedContent = markdownToWordHtml(content, fontCss);

  // Inject uploaded custom question images directly into matching question blocks in Word (.doc)
  if (metadata.customQuestionImages && Object.keys(metadata.customQuestionImages).length > 0) {
    for (const [qNumStr, dataUrl] of Object.entries(metadata.customQuestionImages)) {
      if (!dataUrl) continue;
      const imgBlock = `<div style="margin: 6pt 0; text-align: center;"><img src="${dataUrl}" width="290" style="max-width: 100%; height: auto; border: 1pt solid #94a3b8;" /><div style="font-size: 10pt; font-style: italic;">Gambar Soal No. ${qNumStr}</div></div>`;
      const qRegex = new RegExp(`(<b>(?:Soal\\s+)?${qNumStr}\\.[^<]*<\\/b>[^<]*(?:<br\\/>)?)`, 'i');
      if (qRegex.test(parsedContent)) {
        parsedContent = parsedContent.replace(qRegex, `$1${imgBlock}`);
      } else {
        parsedContent += `<p style="font-size:11pt;font-weight:bold;">Lampiran Gambar Soal No. ${qNumStr}:</p>${imgBlock}`;
      }
    }
  }

  const studentAndPetunjuk = metadata.skipStudentIdentity
    ? ''
    : `${buildStudentIdentityWordTableHtml(metadata, fontCss)}\n    ${buildPetunjukWordHtml(fontCss)}`;

  const footerSignature = metadata.skipStudentIdentity
    ? `<table style="width: 100%; margin-top: 24pt; border-collapse: collapse; font-size: 11pt;">
      <tr>
        <td style="width: 50%; text-align: center; border: none;">
          Mengetahui / Kepala Sekolah,<br/><br/><br/><br/>
          <b>( ____________________________ )</b>
        </td>
        <td style="width: 50%; text-align: center; border: none;">
          Guru Mata Pelajaran,<br/><br/><br/><br/>
          <b>( ${escapeHtml(metadata.kopSoal?.teacherName || '____________________________')} )</b>
        </td>
      </tr>
    </table>`
    : `<table style="width: 100%; margin-top: 24pt; border-collapse: collapse; font-size: 11pt;">
      <tr>
        <td style="width: 50%; text-align: center; border: none;">
          Mengetahui / Guru Mata Pelajaran,<br/><br/><br/><br/>
          <b>( ${escapeHtml(metadata.kopSoal?.teacherName || '____________________________')} )</b>
        </td>
        <td style="width: 50%; text-align: center; border: none;">
          Peserta Didik,<br/><br/><br/><br/>
          <b>( ____________________________ )</b>
        </td>
      </tr>
    </table>`;

  const bodyHtml = `
    ${buildKopWordHeaderHtml(metadata, fontCss)}
    ${studentAndPetunjuk}
    <div class="main-content">${parsedContent}</div>
    ${footerSignature}
  `;

  const wordDocumentHtml = wrapWordHtmlDocument(
    metadata.title,
    bodyHtml,
    fontCss,
    metadata.paperSize || 'A4'
  );
  const blob = new Blob(['\ufeff' + wordDocumentHtml], {
    type: 'application/msword;charset=utf-8',
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename.replace(/[/\\?%*:|"<>]/g, '-')}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface StructuredExamQuestionForExport {
  number: number;
  typeLabel: string;
  sectionCode: string;
  level: string;
  difficultyLabel: string;
  visualRole: 'ilustrasi' | 'diagram' | 'petaKonsep' | null;
  visualLabel: string;
  indicator: string;
  stem: string;
  dataTable?: { headers: string[]; rows: string[][] };
  options?: string[];
  answerKey: string;
  scoreWeight: number;
  coreConcept: string;
  stepAnalysis: string[];
  distractorNotes: string;
}

export interface StructuredExamExportPayload {
  metadata: ExportMetadata;
  assessmentType: string;
  learningObjective: string;
  includeKisiKisi: boolean;
  includeAnswerKey: boolean;
  includeScoringRubric: boolean;
  totalMaxScore: number;
  questions: StructuredExamQuestionForExport[];
}

export function buildStructuredExamWordBodyHtml(
  payload: StructuredExamExportPayload
): string {
  const { metadata, questions, totalMaxScore, learningObjective } = payload;
  const fontCss = getDocumentFontOption(metadata.fontFamily).cssStack;

  // Group consecutive questions by typeLabel in exact sequential order (No. 1 .. N)
  const sections: { typeLabel: string; items: StructuredExamQuestionForExport[] }[] = [];
  for (const q of questions) {
    const last = sections[sections.length - 1];
    if (last && last.typeLabel === q.typeLabel) {
      last.items.push(q);
    } else {
      sections.push({ typeLabel: q.typeLabel, items: [q] });
    }
  }
  const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

  const headerAndInstructionsHtml = `
    ${buildKopWordHeaderHtml(metadata, fontCss)}
    ${buildStudentIdentityWordTableHtml(metadata, fontCss)}
    ${buildPetunjukWordHtml(fontCss)}
  `;

  // Section: Kisi-Kisi Penyusunan Soal (berurutan No. 1 .. N sebelum Naskah Soal)
  const kisiSectionHtml = payload.includeKisiKisi
    ? `
    <div style="font-size: 12pt; font-weight: bold; text-transform: uppercase; border-bottom: 1.5pt solid #000000; padding-bottom: 3pt; margin: 10pt 0 6pt 0; line-height: 1.15;">
      A. KISI-KISI PENYUSUNAN SOAL (${questions.length} BUTIR SOAL)
    </div>
    <div style="font-size: 11pt; margin-bottom: 6pt; line-height: 1.15;"><b>Tujuan Pembelajaran:</b> ${escapeHtml(learningObjective || metadata.topic)}</div>
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 12pt; font-size: 10.5pt; line-height: 1.15;">
      <thead>
        <tr>
          <th style="border: 1pt solid #000000; padding: 3.5pt 5pt; background-color: #f1f5f9; width: 26pt; text-align: center;">No</th>
          <th style="border: 1pt solid #000000; padding: 3.5pt 5pt; background-color: #f1f5f9; text-align: left;">Indikator Pencapaian Kompetensi</th>
          <th style="border: 1pt solid #000000; padding: 3.5pt 5pt; background-color: #f1f5f9; text-align: left;">Bentuk Soal</th>
          <th style="border: 1pt solid #000000; padding: 3.5pt 5pt; background-color: #f1f5f9; width: 40pt; text-align: center;">Level</th>
          <th style="border: 1pt solid #000000; padding: 3.5pt 5pt; background-color: #f1f5f9; width: 54pt; text-align: center;">Kesulitan</th>
          <th style="border: 1pt solid #000000; padding: 3.5pt 5pt; background-color: #f1f5f9; width: 38pt; text-align: center;">Bobot</th>
          <th style="border: 1pt solid #000000; padding: 3.5pt 5pt; background-color: #f1f5f9; text-align: left;">Stimulus</th>
        </tr>
      </thead>
      <tbody>
        ${questions
          .map(
            (q) => `<tr>
              <td style="border: 1pt solid #000000; padding: 3.5pt 5pt; text-align: center; font-weight: bold;">${q.number}</td>
              <td style="border: 1pt solid #000000; padding: 3.5pt 5pt;">${escapeHtml(q.indicator)}</td>
              <td style="border: 1pt solid #000000; padding: 3.5pt 5pt;">${escapeHtml(q.typeLabel)}</td>
              <td style="border: 1pt solid #000000; padding: 3.5pt 5pt; text-align: center;">${escapeHtml(q.level)}</td>
              <td style="border: 1pt solid #000000; padding: 3.5pt 5pt; text-align: center;">${escapeHtml(q.difficultyLabel)}</td>
              <td style="border: 1pt solid #000000; padding: 3.5pt 5pt; text-align: center;">${q.scoreWeight}</td>
              <td style="border: 1pt solid #000000; padding: 3.5pt 5pt;">${q.visualRole ? escapeHtml(q.visualLabel) : 'Teks'}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>`
    : '';

  const soalSectionsHtml = sections
    .map((sec, sIdx) => {
      const startNo = sec.items[0].number;
      const endNo = sec.items[sec.items.length - 1].number;
      const rangeLabel = startNo === endNo ? `Nomor ${startNo}` : `Nomor ${startNo} – ${endNo}`;
      const sectionHeading = `<div style="font-size: 12pt; font-weight: bold; margin: 10pt 0 5pt 0; font-family: ${fontCss}; line-height: 1.15;">${romanNumerals[sIdx % romanNumerals.length]}. ${escapeHtml(sec.typeLabel)} (${rangeLabel})</div>`;

      const itemsHtml = sec.items
        .map((q) => {
          const customImg = metadata.customQuestionImages?.[q.number];
          const imgHtml = customImg
            ? `<div style="margin: 5pt 0; text-align: left;"><img src="${customImg}" width="290" style="max-width: 100%; height: auto; border: 1pt solid #94a3b8;" /><div style="font-size: 10pt; font-style: italic; line-height: 1.15;">Gambar ${q.number}. Stimulus Soal #${q.number}</div></div>`
            : q.visualRole
            ? `<div style="margin: 4pt 0; padding: 4pt 8pt; border: 1pt dashed #64748b; font-size: 10.5pt; font-style: italic; background-color: #f8fafc; line-height: 1.15;">[Lampiran Visual Soal #${q.number}: ${escapeHtml(q.visualLabel)}]</div>`
            : '';

          const tableHtml = q.dataTable
            ? `<table style="width: 100%; border-collapse: collapse; margin: 5pt 0; font-size: 11pt; line-height: 1.15;">
                <thead>
                  <tr>${q.dataTable.headers
                    .map(
                      (h) =>
                        `<th style="border: 1pt solid #000000; padding: 3.5pt 6pt; background-color: #f1f5f9; text-align: left; font-weight: bold;">${escapeHtml(h)}</th>`
                    )
                    .join('')}</tr>
                </thead>
                <tbody>
                  ${q.dataTable.rows
                    .map(
                      (row) =>
                        `<tr>${row
                          .map(
                            (cell) =>
                              `<td style="border: 1pt solid #000000; padding: 3.5pt 6pt; vertical-align: top;">${escapeHtml(cell)}</td>`
                          )
                          .join('')}</tr>`
                    )
                    .join('')}
                </tbody>
              </table>`
            : '';

          const optionsHtml = q.options
            ? `<table style="width: 100%; border-collapse: collapse; margin-top: 3pt; font-size: 12pt; line-height: 1.15;">
                ${q.options
                  .map(
                    (opt) =>
                      `<tr><td style="border: none; padding: 1.5pt 0 1.5pt 2pt; vertical-align: top; line-height: 1.15;">${escapeHtml(opt)}</td></tr>`
                  )
                  .join('')}
              </table>`
            : !q.dataTable
            ? `<div style="margin-top: 6pt; font-size: 11pt; color: #334155; line-height: 1.15;">Jawaban: ..........................................................................................................</div>`
            : '';

          return `<table style="width: 100%; border-collapse: collapse; margin-bottom: 8pt; page-break-inside: avoid; break-inside: avoid; line-height: 1.15;">
            <tr>
              <td style="width: 24pt; vertical-align: top; border: none; font-weight: bold; font-size: 12pt; padding: 0; line-height: 1.15;">${q.number}.</td>
              <td style="vertical-align: top; border: none; font-size: 12pt; padding: 0; text-align: justify; line-height: 1.15;">
                ${imgHtml}
                <div style="line-height: 1.15;">${escapeHtml(q.stem)}</div>
                ${tableHtml}
                ${optionsHtml}
              </td>
            </tr>
          </table>`;
        })
        .join('');

      return sectionHeading + itemsHtml;
    })
    .join('');

  const naskahSectionHtml = `
    <div style="font-size: 12pt; font-weight: bold; text-transform: uppercase; border-bottom: 1.5pt solid #000000; padding-bottom: 3pt; margin: 10pt 0 6pt 0; line-height: 1.15;">
      ${payload.includeKisiKisi ? 'B. ' : ''}NASKAH SOAL (${questions.length} BUTIR SOAL)
    </div>
    ${soalSectionsHtml}
    <div style="margin-top: 14pt; text-align: center; font-style: italic; font-size: 11pt; border-top: 1pt solid #cbd5e1; padding-top: 6pt; line-height: 1.15;">
      --- Selamat Mengerjakan dengan Jujur dan Teliti ---
    </div>
  `;

  // Kunci Jawaban & Pembahasan — WAJIB DI HALAMAN TERPISAH
  const kunciSectionHtml = payload.includeAnswerKey
    ? `${WORD_PAGE_BREAK}
    <div style="text-align: center; border-bottom: 3px double #000000; padding-bottom: 6pt; margin-bottom: 8pt; line-height: 1.15;">
      <div style="font-size: 13pt; font-weight: bold; text-transform: uppercase;">KUNCI JAWABAN, PEMBAHASAN &amp; PEDOMAN PENSKORAN</div>
      <div style="font-size: 11pt;">${escapeHtml(metadata.title)} &nbsp;|&nbsp; ${escapeHtml(metadata.subject)} (${escapeHtml(metadata.gradeClass)})</div>
    </div>
    <div style="font-size: 12pt; font-weight: bold; margin: 6pt 0 4pt 0; line-height: 1.15;">1. Tabel Rekap Kunci Jawaban Cepat (Skor Maksimal: ${totalMaxScore} Poin)</div>
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 8pt; font-size: 11pt; line-height: 1.15;">
      <thead>
        <tr>
          <th style="border: 1pt solid #000000; padding: 3.5pt 6pt; background-color: #f1f5f9; width: 32pt; text-align: center;">No</th>
          <th style="border: 1pt solid #000000; padding: 3.5pt 6pt; background-color: #f1f5f9; text-align: left;">Bentuk Soal</th>
          <th style="border: 1pt solid #000000; padding: 3.5pt 6pt; background-color: #f1f5f9; width: 46pt; text-align: center;">Level</th>
          <th style="border: 1pt solid #000000; padding: 3.5pt 6pt; background-color: #f1f5f9; text-align: center;">Kunci Jawaban</th>
          <th style="border: 1pt solid #000000; padding: 3.5pt 6pt; background-color: #f1f5f9; width: 46pt; text-align: center;">Bobot</th>
        </tr>
      </thead>
      <tbody>
        ${questions
          .map(
            (q) => `<tr>
              <td style="border: 1pt solid #000000; padding: 3.5pt 6pt; text-align: center; font-weight: bold;">${q.number}</td>
              <td style="border: 1pt solid #000000; padding: 3.5pt 6pt;">${escapeHtml(q.typeLabel)}</td>
              <td style="border: 1pt solid #000000; padding: 3.5pt 6pt; text-align: center;">${escapeHtml(q.level)}</td>
              <td style="border: 1pt solid #000000; padding: 3.5pt 6pt; text-align: center; font-weight: bold;">${escapeHtml(q.answerKey)}</td>
              <td style="border: 1pt solid #000000; padding: 3.5pt 6pt; text-align: center;">${q.scoreWeight}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>
    ${
      payload.includeScoringRubric
        ? `<div style="border: 1pt solid #000000; padding: 5pt 8pt; margin-bottom: 8pt; background-color: #f8fafc; font-size: 11pt; line-height: 1.15;">
            <b>2. Pedoman Penskoran &amp; KKTP:</b><br/>
            Nilai Akhir = (Skor Perolehan / ${totalMaxScore}) &times; 100<br/>
            Kriteria Ketuntasan: &ge; 86 (Mahir / Pengayaan) &nbsp;|&nbsp; 75–85 (Tuntas / Cakap) &nbsp;|&nbsp; &lt; 75 (Remedial Terbimbing)
          </div>`
        : ''
    }
    <div style="font-size: 12pt; font-weight: bold; margin: 6pt 0 4pt 0; line-height: 1.15;">3. Pembahasan Langkah Demi Langkah Per Butir Soal</div>
    <table style="width: 100%; border-collapse: collapse; font-size: 11pt; line-height: 1.15;">
      <thead>
        <tr>
          <th style="border: 1pt solid #000000; padding: 3.5pt 6pt; background-color: #f1f5f9; width: 32pt; text-align: center;">No</th>
          <th style="border: 1pt solid #000000; padding: 3.5pt 6pt; background-color: #f1f5f9; width: 85pt; text-align: center;">Kunci &amp; Bobot</th>
          <th style="border: 1pt solid #000000; padding: 3.5pt 6pt; background-color: #f1f5f9; text-align: left;">Konsep Inti, Langkah Analisis &amp; Catatan Pengecoh</th>
        </tr>
      </thead>
      <tbody>
        ${questions
          .map(
            (q) => `<tr>
              <td style="border: 1pt solid #000000; padding: 3.5pt 6pt; text-align: center; font-weight: bold; vertical-align: top;">${q.number}</td>
              <td style="border: 1pt solid #000000; padding: 3.5pt 6pt; text-align: center; vertical-align: top;">
                <b>${escapeHtml(q.answerKey)}</b><br/>
                <span style="font-size: 10pt;">(${q.scoreWeight} poin)</span>
              </td>
              <td style="border: 1pt solid #000000; padding: 3.5pt 6pt; vertical-align: top; text-align: justify;">
                <b>Konsep:</b> ${escapeHtml(q.coreConcept)}<br/>
                <b>Analisis:</b> ${escapeHtml(q.stepAnalysis.join(' -> '))}<br/>
                <b>Catatan:</b> ${escapeHtml(q.distractorNotes)}
              </td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>`
    : '';

  return headerAndInstructionsHtml + kisiSectionHtml + naskahSectionHtml + kunciSectionHtml;
}

export function exportStructuredExamToWordDoc(
  filename: string,
  payload: StructuredExamExportPayload
): void {
  const fontCss = getDocumentFontOption(payload.metadata.fontFamily).cssStack;
  const bodyHtml = buildStructuredExamWordBodyHtml(payload);
  const wordDocumentHtml = wrapWordHtmlDocument(
    payload.metadata.title,
    bodyHtml,
    fontCss,
    payload.metadata.paperSize || 'A4'
  );
  const blob = new Blob(['\ufeff' + wordDocumentHtml], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename.replace(/[/\\?%*:|"<>]/g, '-')}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function copyFormattedExamToClipboard(
  payload: StructuredExamExportPayload
): Promise<boolean> {
  const fontCss = getDocumentFontOption(payload.metadata.fontFamily).cssStack;
  const bodyHtml = buildStructuredExamWordBodyHtml(payload);
  const fullHtml = `<div style="font-family: ${fontCss}; font-size: 12pt; color: #000000; line-height: 1.15;">${bodyHtml}</div>`;

  const plainLines: string[] = [
    payload.metadata.kopSoal?.schoolName || '',
    payload.metadata.title,
    `Mata Pelajaran: ${payload.metadata.subject} | Kelas: ${payload.metadata.gradeClass}`,
    '',
    'Nama Peserta Didik : ........................................',
    `Kelas / No. Absen  : ${payload.metadata.gradeClass} / .....................`,
    'Hari / Tanggal     : ........................................',
    '',
    'PETUNJUK PENGERJAAN:',
    '1. Berdoalah sebelum mulai mengerjakan soal.',
    '2. Tulislah identitas diri pada kolom yang tersedia.',
    '3. Periksa kelengkapan nomor urut soal sebelum mengerjakan.',
    '4. Dahulukan soal yang dianggap mudah dan periksa kembali sebelum dikumpulkan.',
    '',
  ];

  if (payload.includeKisiKisi) {
    plainLines.push('=== KISI-KISI PENYUSUNAN SOAL ===');
    for (const q of payload.questions) {
      plainLines.push(
        `${q.number}. ${q.indicator} | ${q.typeLabel} | ${q.level} | ${q.difficultyLabel} | Bobot ${q.scoreWeight}`
      );
    }
    plainLines.push('');
  }

  plainLines.push('=== NASKAH SOAL ===', '');
  for (const q of payload.questions) {
    plainLines.push(`${q.number}. ${q.stem}`);
    if (q.options) {
      q.options.forEach((o) => plainLines.push(`   ${o}`));
    }
    plainLines.push('');
  }

  if (payload.includeAnswerKey) {
    plainLines.push('=== KUNCI JAWABAN & PEMBAHASAN (HALAMAN TERPISAH) ===', '');
    for (const q of payload.questions) {
      plainLines.push(
        `${q.number}. Kunci: ${q.answerKey} (Bobot ${q.scoreWeight}) — ${q.coreConcept} Langkah: ${q.stepAnalysis.join(' -> ')}`
      );
    }
  }
  const plainText = plainLines.filter((l) => l !== undefined).join('\n');

  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([fullHtml], { type: 'text/html' }),
          'text/plain': new Blob([plainText], { type: 'text/plain' }),
        }),
      ]);
      return true;
    }
  } catch {}

  try {
    await navigator.clipboard.writeText(plainText);
    return true;
  } catch {
    return false;
  }
}

let sharedColorCanvasCtx: CanvasRenderingContext2D | null = null;
const colorConversionCache = new Map<string, string>();

function getColorSamplerCtx(): CanvasRenderingContext2D | null {
  if (!sharedColorCanvasCtx && typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    sharedColorCanvasCtx = canvas.getContext('2d', { willReadFrequently: true });
  }
  return sharedColorCanvasCtx;
}

function cssColorFunctionToRgba(colorExpr: string): string {
  const key = colorExpr.trim();
  const cached = colorConversionCache.get(key);
  if (cached) return cached;

  if (/var\(|currentcolor|\bfrom\b/i.test(key)) {
    return 'rgba(100, 116, 139, 0.25)';
  }

  const ctx = getColorSamplerCtx();
  if (!ctx) return 'rgba(15, 23, 42, 1)';

  ctx.clearRect(0, 0, 1, 1);
  // Reset fillStyle to a known sentinel so invalid expressions don't leak previous color
  ctx.fillStyle = '#010203';
  try {
    ctx.fillStyle = key;
  } catch {
    return 'rgba(15, 23, 42, 0.85)';
  }
  if (ctx.fillStyle === '#010203') {
    return 'rgba(15, 23, 42, 0.85)';
  }
  ctx.fillRect(0, 0, 1, 1);
  const data = ctx.getImageData(0, 0, 1, 1).data;
  const alpha = Number((data[3] / 255).toFixed(3));
  const normalized =
    alpha >= 0.999
      ? `rgb(${data[0]}, ${data[1]}, ${data[2]})`
      : `rgba(${data[0]}, ${data[1]}, ${data[2]}, ${alpha})`;

  colorConversionCache.set(key, normalized);
  return normalized;
}

function resolveCssVarsBalanced(
  input: string,
  rootVars: Record<string, string>
): string {
  if (!input.includes('var(')) return input;
  let current = input;

  for (let pass = 0; pass < 4; pass++) {
    if (!current.includes('var(')) break;
    let out = '';
    let i = 0;
    let changed = false;

    while (i < current.length) {
      if (current.startsWith('var(', i)) {
        const prevChar = i > 0 ? current[i - 1] : '';
        if (!/[a-zA-Z0-9_-]/.test(prevChar)) {
          const openIdx = i + 3;
          let depth = 0;
          let endIdx = openIdx;
          let commaIdx = -1;

          while (endIdx < current.length) {
            const ch = current[endIdx];
            if (ch === '(') depth++;
            else if (ch === ')') {
              depth--;
              if (depth === 0) break;
            } else if (ch === ',' && depth === 1 && commaIdx === -1) {
              commaIdx = endIdx;
            }
            endIdx++;
          }

          if (depth === 0 && endIdx < current.length) {
            const innerStart = openIdx + 1;
            const varName = (
              commaIdx !== -1
                ? current.slice(innerStart, commaIdx)
                : current.slice(innerStart, endIdx)
            ).trim();
            const fallback =
              commaIdx !== -1 ? current.slice(commaIdx + 1, endIdx).trim() : '';

            if (varName.startsWith('--')) {
              const replacement =
                rootVars[varName] ||
                fallback ||
                'rgba(100, 116, 139, 0.25)';
              out += replacement;
              i = endIdx + 1;
              changed = true;
              continue;
            }
          }
        }
      }
      out += current[i];
      i++;
    }

    current = out;
    if (!changed) break;
  }

  return current;
}

function replaceBalancedColorFunctions(
  input: string,
  rootVars: Record<string, string>
): string {
  if (!input) return input;

  const resolved = resolveCssVarsBalanced(input, rootVars);
  const targetPrefixes = ['oklch(', 'oklab(', 'color-mix(', 'lch(', 'lab(', 'color('];
  let out = '';
  let i = 0;
  const lower = resolved.toLowerCase();

  while (i < resolved.length) {
    let matchedPrefix: string | null = null;
    for (const prefix of targetPrefixes) {
      if (lower.startsWith(prefix, i)) {
        const prevChar = i > 0 ? resolved[i - 1] : '';
        if (!/[a-zA-Z0-9_-]/.test(prevChar)) {
          matchedPrefix = prefix;
          break;
        }
      }
    }

    if (!matchedPrefix) {
      out += resolved[i];
      i++;
      continue;
    }

    // Walk balanced parentheses from the opening '(' of matchedPrefix
    const openIdx = i + matchedPrefix.length - 1;
    let depth = 0;
    let endIdx = openIdx;
    while (endIdx < resolved.length) {
      const ch = resolved[endIdx];
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) break;
      }
      endIdx++;
    }

    if (depth === 0 && endIdx < resolved.length) {
      const fullExpr = resolved.slice(i, endIdx + 1);
      out += cssColorFunctionToRgba(fullExpr);
      i = endIdx + 1;
    } else {
      out += 'rgb(71, 85, 105)';
      i = openIdx + 1;
    }
  }

  // Strip modern CSS gradient color-space interpolation keywords & any stray unsupported tokens
  return out
    .replace(
      /\s+in\s+(?:oklab|oklch|srgb-linear|srgb|display-p3|hsl|hwb|lab|lch)(?=\s*(?:,|to\s))/gi,
      ''
    )
    .replace(/(?:oklch|oklab|color-mix|lch|lab)\([^)]*\)/gi, 'rgb(71, 85, 105)');
}

function collectRootCssVariables(): Record<string, string> {
  const vars: Record<string, string> = {};
  try {
    const rootStyle = window.getComputedStyle(document.documentElement);
    for (let i = 0; i < rootStyle.length; i++) {
      const prop = rootStyle[i];
      if (prop.startsWith('--')) {
        const val = rootStyle.getPropertyValue(prop).trim();
        if (val) vars[prop] = val;
      }
    }
  } catch {}

  const extractVarsFromRules = (rules: CSSRuleList | undefined) => {
    if (!rules) return;
    for (const rule of Array.from(rules)) {
      if (
        rule instanceof CSSStyleRule &&
        (rule.selectorText === ':root' ||
          rule.selectorText.includes(':root') ||
          rule.selectorText.includes(':host'))
      ) {
        for (let i = 0; i < rule.style.length; i++) {
          const prop = rule.style[i];
          if (prop.startsWith('--')) {
            const val = rule.style.getPropertyValue(prop).trim();
            if (val && !vars[prop]) vars[prop] = val;
          }
        }
      } else if ('cssRules' in rule) {
        try {
          extractVarsFromRules((rule as CSSGroupingRule).cssRules);
        } catch {}
      }
    }
  };

  try {
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList | undefined;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      extractVarsFromRules(rules);
    }
  } catch {}

  return vars;
}

const UNSUPPORTED_COLOR_FN_REGEX = /oklch|oklab|color-mix|lch\(|lab\(|color\(/i;

const COMPUTED_COLOR_PROPS = [
  'color',
  'backgroundColor',
  'backgroundImage',
  'borderTopColor',
  'borderRightColor',
  'borderBottomColor',
  'borderLeftColor',
  'outlineColor',
  'textDecorationColor',
  'textShadow',
  'webkitTextStrokeColor',
  'boxShadow',
  'fill',
  'stroke',
  'stopColor',
  'floodColor',
  'lightingColor',
  'caretColor',
  'columnRuleColor',
] as const;

async function captureElementToCanvas(element: HTMLElement): Promise<HTMLCanvasElement> {
  const rootVars = collectRootCssVariables();

  // Snapshot resolved computed styles from the live DOM before cloning
  const liveNodes = [element, ...Array.from(element.querySelectorAll('*'))];
  const liveStyles = liveNodes.map((node) => {
    const cs = window.getComputedStyle(node);
    const snapshot: Partial<Record<(typeof COMPUTED_COLOR_PROPS)[number], string>> = {};
    for (const prop of COMPUTED_COLOR_PROPS) {
      const rawVal = cs[prop];
      if (!rawVal || rawVal === 'none') continue;
      if (UNSUPPORTED_COLOR_FN_REGEX.test(rawVal)) {
        snapshot[prop] = replaceBalancedColorFunctions(rawVal, rootVars);
      } else if (
        prop !== 'backgroundImage' &&
        prop !== 'boxShadow' &&
        prop !== 'textShadow'
      ) {
        snapshot[prop] = rawVal;
      }
    }
    if (!snapshot.webkitTextStrokeColor && snapshot.color) {
      snapshot.webkitTextStrokeColor = snapshot.color;
    }
    return snapshot;
  });

  const docRootColor = replaceBalancedColorFunctions(
    window.getComputedStyle(document.documentElement).color || 'rgb(15, 23, 42)',
    rootVars
  );
  const docBodyColor = replaceBalancedColorFunctions(
    window.getComputedStyle(document.body).color || 'rgb(15, 23, 42)',
    rootVars
  );

  return html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
    scrollX: 0,
    scrollY: 0,
    onclone: (clonedDoc, clonedEl) => {
      // 1. Replace all cloned stylesheets with oklch-free CSS rules
      try {
        const sanitizedCssChunks: string[] = [];
        for (const sheet of Array.from(document.styleSheets)) {
          let rules: CSSRuleList | undefined;
          try {
            rules = sheet.cssRules;
          } catch {
            continue;
          }
          if (!rules) continue;
          const chunk = Array.from(rules)
            .map((r) => r.cssText)
            .join('\n');
          sanitizedCssChunks.push(replaceBalancedColorFunctions(chunk, rootVars));
        }

        // Remove original <style> and <link rel="stylesheet"> so html2canvas never parses raw oklch()
        clonedDoc
          .querySelectorAll('style, link[rel="stylesheet"]')
          .forEach((node) => node.remove());

        if (sanitizedCssChunks.length > 0) {
          const safeStyle = clonedDoc.createElement('style');
          safeStyle.textContent = sanitizedCssChunks.join('\n');
          clonedDoc.head.appendChild(safeStyle);
        }
      } catch {
        // Fallback: sanitize existing inline <style> tags directly
        clonedDoc.querySelectorAll('style').forEach((styleEl) => {
          if (styleEl.textContent) {
            styleEl.textContent = replaceBalancedColorFunctions(styleEl.textContent, rootVars);
          }
        });
      }

      // Ensure cloned root & body have standard rgb colors
      if (clonedDoc.documentElement) {
        clonedDoc.documentElement.style.color = docRootColor;
        clonedDoc.documentElement.style.backgroundColor = '#ffffff';
        (clonedDoc.documentElement.style as any).webkitTextStrokeColor = docRootColor;
      }
      if (clonedDoc.body) {
        clonedDoc.body.style.color = docBodyColor;
        clonedDoc.body.style.backgroundColor = '#ffffff';
        (clonedDoc.body.style as any).webkitTextStrokeColor = docBodyColor;
      }

      // 2. Apply normalized computed color overrides onto cloned target elements
      const clonedNodes = [clonedEl, ...Array.from(clonedEl.querySelectorAll('*'))];
      if (clonedNodes.length === liveStyles.length) {
        clonedNodes.forEach((cNode, idx) => {
          const snap = liveStyles[idx];
          if (!snap) return;
          const styleTarget = (cNode as HTMLElement | SVGElement).style;
          if (!styleTarget) return;
          for (const prop of COMPUTED_COLOR_PROPS) {
            const val = snap[prop];
            if (val) {
              (styleTarget as any)[prop] = val;
            }
          }
        });
      }

      // 3. Final direct verification pass inside clonedDoc so NO oklch/oklab/color-mix survives on any HTML or SVG node
      const clonedWin = clonedDoc.defaultView || window;
      const attrNames = ['style', 'fill', 'stroke', 'stop-color', 'color'];
      for (const cNode of clonedNodes) {
        for (const attr of attrNames) {
          const attrVal = cNode.getAttribute(attr);
          if (attrVal && UNSUPPORTED_COLOR_FN_REGEX.test(attrVal)) {
            cNode.setAttribute(attr, replaceBalancedColorFunctions(attrVal, rootVars));
          }
        }

        const styleTarget = (cNode as HTMLElement | SVGElement).style;
        if (!styleTarget) continue;
        try {
          const cs = clonedWin.getComputedStyle(cNode);
          for (const prop of COMPUTED_COLOR_PROPS) {
            const val = cs[prop];
            if (val && UNSUPPORTED_COLOR_FN_REGEX.test(val)) {
              (styleTarget as any)[prop] = replaceBalancedColorFunctions(val, rootVars);
            }
          }
          // Guarantee SVG elements never fall back to an unsupported webkitTextStrokeColor
          if (cNode instanceof SVGElement || cNode.tagName.toLowerCase() === 'svg') {
            const safeCol = UNSUPPORTED_COLOR_FN_REGEX.test(cs.color || '')
              ? replaceBalancedColorFunctions(cs.color, rootVars)
              : cs.color || 'rgb(15, 23, 42)';
            styleTarget.color = safeCol;
            if (!cs.webkitTextStrokeColor || UNSUPPORTED_COLOR_FN_REGEX.test(cs.webkitTextStrokeColor)) {
              (styleTarget as any).webkitTextStrokeColor = safeCol;
            }
          }
        } catch {}
      }
    },
  });
}

/**
 * 2. Export DOM element as Photo / Image (.png) with crisp high resolution (2x retina scale)
 */
export async function exportToImage(
  element: HTMLElement,
  filename: string,
  format: 'png' | 'jpeg' = 'png'
): Promise<void> {
  const prevTransform = element.style.transform;
  element.style.transform = 'none';

  try {
    const canvas = await captureElementToCanvas(element);

    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const dataUrl = canvas.toDataURL(mimeType, 0.95);

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${filename.replace(/[/\\?%*:|"<>]/g, '-')}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    element.style.transform = prevTransform;
  }
}

/**
 * 3. Export DOM element as standard print-ready PDF (.pdf) formatted for A4 Portrait printing.
 * Stages cloned pages in an offscreen 794px A4 container so both mobile and desktop generate
 * identical A4 portrait sheets with standard margins, crisp tables, and zero UI button clutter.
 */
export async function exportToPdf(
  element: HTMLElement,
  filename: string,
  paperSize: ExamPaperSize = 'A4'
): Promise<void> {
  const paperSpec = getExamPaperSpec(paperSize);
  const stagingWidthPx = paperSpec.widthPx;
  const stagingHost = document.createElement('div');
  stagingHost.style.position = 'fixed';
  stagingHost.style.left = '-12000px';
  stagingHost.style.top = '0';
  stagingHost.style.width = `${stagingWidthPx}px`;
  stagingHost.style.background = '#ffffff';
  stagingHost.style.padding = '0';
  stagingHost.style.margin = '0';
  stagingHost.style.zIndex = '-1';

  const clonedRoot = element.cloneNode(true) as HTMLElement;
  clonedRoot.classList.remove('hidden', 'print:block');
  clonedRoot.style.display = 'block';
  clonedRoot.style.width = `${stagingWidthPx}px`;
  clonedRoot.style.maxWidth = `${stagingWidthPx}px`;
  clonedRoot.style.transform = 'none';
  clonedRoot.style.background = '#ffffff';
  clonedRoot.style.padding = '0';
  clonedRoot.style.margin = '0';

  clonedRoot
    .querySelectorAll('.print\\:hidden, [data-html2canvas-ignore="true"]')
    .forEach((node) => node.remove());

  const stagedPages = Array.from(clonedRoot.querySelectorAll('.a4-print-page')) as HTMLElement[];
  for (const p of stagedPages) {
    p.style.width = `${stagingWidthPx}px`;
    p.style.maxWidth = `${stagingWidthPx}px`;
    p.style.border = 'none';
    p.style.borderRadius = '0';
    p.style.boxShadow = 'none';
    p.style.padding = '42px 48px';
    p.style.margin = '0';
    p.style.background = '#ffffff';
  }

  stagingHost.appendChild(clonedRoot);
  document.body.appendChild(stagingHost);

  try {
    // Ensure cloned images are decoded before rasterizing
    const imgs = Array.from(stagingHost.querySelectorAll('img'));
    await Promise.all(
      imgs.map(
        (img) =>
          img.complete ||
          new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          })
      )
    );

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [paperSpec.widthMm, paperSpec.heightMm],
    });

    const pageWidth = paperSpec.widthMm;
    const pageHeight = paperSpec.heightMm;
    const margin = 8;
    const contentWidth = pageWidth - margin * 2;
    const maxPageContentHeight = pageHeight - margin * 2;

    if (stagedPages.length > 0) {
      let isFirstPdfPage = true;

      for (const pageEl of stagedPages) {
        const canvas = await captureElementToCanvas(pageEl);

        const imgData = canvas.toDataURL('image/png');
        const naturalHeight = (canvas.height * contentWidth) / canvas.width;

        if (!isFirstPdfPage) {
          pdf.addPage();
        }
        isFirstPdfPage = false;

        if (naturalHeight <= maxPageContentHeight) {
          pdf.addImage(imgData, 'PNG', margin, margin, contentWidth, naturalHeight);
        } else {
          const fitScale = maxPageContentHeight / naturalHeight;
          const fittedWidth = contentWidth * fitScale;
          const fittedHeight = maxPageContentHeight;
          const centeredX = (pageWidth - fittedWidth) / 2;
          pdf.addImage(imgData, 'PNG', centeredX, margin, fittedWidth, fittedHeight);
        }
      }
    } else {
      const canvas = await captureElementToCanvas(clonedRoot);
      const imgData = canvas.toDataURL('image/png');
      const contentHeight = (canvas.height * contentWidth) / canvas.width;

      if (contentHeight <= maxPageContentHeight) {
        pdf.addImage(imgData, 'PNG', margin, margin, contentWidth, contentHeight);
      } else {
        let heightLeft = contentHeight;
        let position = margin;

        pdf.addImage(imgData, 'PNG', margin, position, contentWidth, contentHeight);
        heightLeft -= pageHeight;

        while (heightLeft > 0) {
          position = heightLeft - contentHeight + margin;
          pdf.addPage();
          pdf.addImage(imgData, 'PNG', margin, position, contentWidth, contentHeight);
          heightLeft -= pageHeight;
        }
      }
    }

    pdf.save(`${filename.replace(/[/\\?%*:|"<>]/g, '-')}.pdf`);
  } finally {
    if (stagingHost.parentNode) {
      stagingHost.parentNode.removeChild(stagingHost);
    }
  }
}

/**
 * 4. Export a self-contained A4 print-ready HTML file (.html) that works 100% natively
 * outside any iframe sandbox (mobile & desktop browsers can open and print directly to any printer).
 */
export function exportToPrintHtml(
  element: HTMLElement,
  filename: string,
  docTitle = 'Naskah Soal Siap Cetak',
  fontFamily: DocumentFontFamily = 'times-new-roman',
  paperSize: ExamPaperSize = 'A4'
): void {
  const paperSpec = getExamPaperSpec(paperSize);
  const fontOption = getDocumentFontOption(fontFamily);
  const fontCss = fontOption.cssStack;
  const rootVars = collectRootCssVariables();
  const sanitizedCssChunks: string[] = [];

  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList | undefined;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    if (!rules) continue;
    const chunk = Array.from(rules)
      .map((r) => r.cssText)
      .join('\n');
    sanitizedCssChunks.push(replaceBalancedColorFunctions(chunk, rootVars));
  }

  const clone = element.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll('.print\\:hidden, [data-html2canvas-ignore="true"]')
    .forEach((node) => node.remove());
  clone.classList.remove('hidden', 'print:block');
  clone.style.transform = 'none';

  const safeTitle = docTitle.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const htmlDoc = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    :root { --doc-font-family: ${fontCss}; }
    ${sanitizedCssChunks.join('\n')}
    body {
      margin: 0;
      padding: 16px;
      background: #e2e8f0;
      font-family: ${fontCss};
      font-size: 12pt;
      line-height: 1.15;
      color: #000000;
    }
    .standalone-print-bar {
      max-width: ${paperSpec.widthMm}mm;
      margin: 0 auto 14px auto;
      background: #0f172a;
      color: #ffffff;
      padding: 10px 16px;
      border-radius: 12px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-family: system-ui, -apple-system, sans-serif;
    }
    .standalone-print-btn {
      background: #10b981;
      color: #ffffff;
      border: none;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 800;
      font-size: 13px;
      cursor: pointer;
    }
    .standalone-sheet-wrap {
      max-width: ${paperSpec.widthMm}mm;
      margin: 0 auto;
    }
    .a4-print-page {
      background: #ffffff;
      padding: 20mm 20mm 20mm 20mm;
      margin-bottom: 14px;
      border-radius: 6px;
      box-shadow: 0 4px 20px rgba(15, 23, 42, 0.12);
      transform: none !important;
      line-height: 1.15;
      font-family: ${fontCss};
    }
    @media print {
      @page { size: ${paperSpec.cssPageSize}; margin: 20mm 20mm 20mm 20mm; }
      body { background: #ffffff !important; padding: 0 !important; font-family: ${fontCss} !important; font-size: 12pt !important; line-height: 1.15 !important; }
      .standalone-print-bar { display: none !important; }
      .standalone-sheet-wrap { max-width: 100% !important; margin: 0 !important; }
      .a4-print-page {
        box-shadow: none !important;
        border: none !important;
        padding: 0 !important;
        margin: 0 !important;
      }
      .a4-print-page + .a4-print-page {
        break-before: page !important;
        page-break-before: always !important;
      }
    }
  </style>
</head>
<body>
  <div class="standalone-print-bar">
    <div>
      <div style="font-weight:800;font-size:13px;">${safeTitle}</div>
      <div style="font-size:11px;color:#cbd5e1;">Format SAS ${paperSpec.fullLabel} · ${fontOption.shortName} 12pt · Spasi 1,15 — Klik Cetak Sekarang atau Ctrl+P</div>
    </div>
    <button class="standalone-print-btn" onclick="window.print()">Cetak Sekarang (${paperSpec.label})</button>
  </div>
  <div class="standalone-sheet-wrap">
    ${clone.outerHTML}
  </div>
</body>
</html>`;

  const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename.replace(/[/\\?%*:|"<>]/g, '-')}-Siap-Cetak.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 5. Triggers native browser print and reliably detects whether the host iframe/WebView
 * silently blocked window.print() (e.g., sandbox missing allow-modals), invoking fallback handler.
 */
export function triggerNativePrintWithFallback(
  onPrintBlocked: () => void,
  paperSize: ExamPaperSize = 'A4'
): void {
  const paperSpec = getExamPaperSpec(paperSize);
  const dynamicPageStyleId = 'dynamic-exam-paper-page-style';
  let pageStyleEl = document.getElementById(dynamicPageStyleId) as HTMLStyleElement | null;
  if (!pageStyleEl) {
    pageStyleEl = document.createElement('style');
    pageStyleEl.id = dynamicPageStyleId;
    document.head.appendChild(pageStyleEl);
  }
  pageStyleEl.textContent = `@media print { @page { size: ${paperSpec.cssPageSize}; margin: 20mm 20mm 20mm 20mm; } }`;

  let didOpenPrint = false;

  const markOpened = () => {
    didOpenPrint = true;
  };

  const cleanupPageStyle = () => {
    pageStyleEl?.remove();
    window.removeEventListener('afterprint', cleanupPageStyle);
  };

  window.addEventListener('beforeprint', markOpened, { once: true });
  window.addEventListener('afterprint', cleanupPageStyle, { once: true });

  const mediaQuery =
    typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const mqListener = (e: MediaQueryListEvent) => {
    if (e.matches) didOpenPrint = true;
  };
  if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', mqListener);
  }

  try {
    window.focus();
    window.print();
  } catch {
    window.removeEventListener('beforeprint', markOpened);
    cleanupPageStyle();
    if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
      mediaQuery.removeEventListener('change', mqListener);
    }
    onPrintBlocked();
    return;
  }

  window.setTimeout(() => {
    window.removeEventListener('beforeprint', markOpened);
    if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
      mediaQuery.removeEventListener('change', mqListener);
    }
    if (!didOpenPrint) {
      cleanupPageStyle();
      onPrintBlocked();
    }
  }, 450);
}

/**
 * 6. Triggers isolated A4 Portrait print specifically for Modul Ajar
 * with exact document margins (Top 2.5 cm, Right 2 cm, Bottom 2 cm, Left 3 cm)
 * and hides all application menus/chrome via body class + @media print rules.
 */
export function printModulAjarDocumentOnly(onPrintBlocked: () => void): void {
  const styleId = 'modul-ajar-a4-page-style';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `
    @media print {
      @page {
        size: A4 portrait;
        margin: 25mm 20mm 20mm 30mm;
      }
    }
  `;

  document.body.classList.add('printing-modul-ajar');

  const cleanup = () => {
    document.body.classList.remove('printing-modul-ajar');
    styleEl?.remove();
    window.removeEventListener('afterprint', cleanup);
  };

  window.addEventListener('afterprint', cleanup, { once: true });

  triggerNativePrintWithFallback(() => {
    cleanup();
    onPrintBlocked();
  });

  window.setTimeout(cleanup, 2000);
}

export interface ModulAjarExportMetadata {
  topic: string;
  subject: string;
  gradeClass: string;
  phaseLabel: string;
  semester: string;
  academicYear: string;
  authorName: string;
  schoolName: string;
  schoolLogoDataUrl?: string;
}

function markdownToModulWordHtml(markdown: string): string {
  const fontCss = "'Times New Roman', Times, Georgia, serif";
  const lines = markdown.split('\n');
  let html = '';
  let inTable = false;
  let inList = false;
  let inQuote = false;
  let quoteBuffer: string[] = [];

  const flushQuote = () => {
    if (inQuote && quoteBuffer.length > 0) {
      const inner = quoteBuffer
        .map((q) =>
          q
            .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
            .replace(/\*(.*?)\*/g, '<i>$1</i>')
        )
        .join('<br/>');
      html += `<div style="border: 0.75pt solid #475569; border-left: 3pt solid #0f172a; background-color: #f8fafc; padding: 8pt 10pt; margin: 8pt 0; font-family: ${fontCss}; font-size: 12pt; line-height: 1.15; text-align: justify; color: #000000;">${inner}</div>`;
    }
    inQuote = false;
    quoteBuffer = [];
  };

  const formatInline = (txt: string) =>
    txt
      .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
      .replace(/\*(.*?)\*/g, '<i>$1</i>')
      .replace(
        /`([^`]+)`/g,
        '<span style="font-family: \'Courier New\', monospace; font-size: 11pt; background-color: #f1f5f9; padding: 1pt 3pt;">$1</span>'
      );

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.startsWith('>')) {
      if (inTable) {
        html += '</table>';
        inTable = false;
      }
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      inQuote = true;
      quoteBuffer.push(line.replace(/^>\s*/, ''));
      continue;
    } else if (inQuote) {
      flushQuote();
    }

    if (
      line === '---PAGEBREAK---' ||
      line === '<!-- PAGE_BREAK -->' ||
      line === '***PAGEBREAK***'
    ) {
      if (inTable) {
        html += '</table>';
        inTable = false;
      }
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      html += WORD_PAGE_BREAK;
      continue;
    }

    if (line === '---' || line === '***') {
      if (inTable) {
        html += '</table>';
        inTable = false;
      }
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      html += '<hr style="border: none; border-top: 0.75pt solid #64748b; margin: 12pt 0;" />';
      continue;
    }

    if (line.startsWith('|') && line.endsWith('|')) {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      if (!inTable) {
        html += `<table border="1" cellpadding="6" cellspacing="0" style="border-collapse: collapse; width: 100%; margin: 10pt 0; border: 0.75pt solid #334155; font-family: ${fontCss}; font-size: 12pt; line-height: 1.15;">`;
        inTable = true;
      }
      if (line.match(/^\|[\s\-:]+\|/)) {
        continue;
      }
      const cells = line.split('|').slice(1, -1);
      const isHeader = i + 1 < lines.length && lines[i + 1].trim().match(/^\|[\s\-:]+\|/);
      html += '<tr>';
      cells.forEach((c) => {
        const text = formatInline(c.trim()).replace(/<br\s*\/?>/gi, '<br/>');
        if (isHeader) {
          html += `<th style="background-color: #f1f5f9; color: #000000; font-weight: bold; text-align: left; padding: 6pt 8pt; border: 0.75pt solid #334155; font-size: 12pt; line-height: 1.15;">${text}</th>`;
        } else {
          html += `<td style="padding: 6pt 8pt; border: 0.75pt solid #334155; vertical-align: top; font-size: 12pt; line-height: 1.15; text-align: left;">${text}</td>`;
        }
      });
      html += '</tr>';
      continue;
    } else if (inTable) {
      html += '</table>';
      inTable = false;
    }

    if (line.match(/^[-*]\s+/)) {
      if (!inList) {
        html += `<ul style="margin: 6pt 0; padding-left: 20pt; font-family: ${fontCss}; font-size: 12pt; line-height: 1.15;">`;
        inList = true;
      }
      html += `<li style="margin-bottom: 4pt; line-height: 1.15; text-align: justify;">${formatInline(line.replace(/^[-*]\s+/, ''))}</li>`;
      continue;
    } else if (inList) {
      html += '</ul>';
      inList = false;
    }

    if (!line) {
      html += '<div style="height: 5pt;"></div>';
      continue;
    }

    if (line.startsWith('# ')) {
      html += `<h1 style="font-family: ${fontCss}; color: #000000; font-size: 16pt; font-weight: bold; text-transform: uppercase; text-align: center; margin: 12pt 0 8pt 0; border-bottom: 1.5pt solid #000000; padding-bottom: 5pt; line-height: 1.15;">${formatInline(line.substring(2))}</h1>`;
    } else if (line.startsWith('## ')) {
      html += `<h2 style="font-family: ${fontCss}; color: #000000; font-size: 14pt; font-weight: bold; text-transform: uppercase; margin: 14pt 0 6pt 0; border-bottom: 1pt solid #0f172a; padding-bottom: 3pt; line-height: 1.15;">${formatInline(line.substring(3))}</h2>`;
    } else if (line.startsWith('### ')) {
      html += `<h3 style="font-family: ${fontCss}; color: #000000; font-size: 12pt; font-weight: bold; margin: 10pt 0 4pt 0; background-color: #f8fafc; padding: 4pt 8pt; border-left: 2.5pt solid #1e293b; line-height: 1.15;">${formatInline(line.substring(4))}</h3>`;
    } else {
      html += `<p style="margin: 4pt 0; line-height: 1.15; font-size: 12pt; font-family: ${fontCss}; color: #000000; text-align: justify;">${formatInline(line)}</p>`;
    }
  }

  flushQuote();
  if (inTable) html += '</table>';
  if (inList) html += '</ul>';

  return html;
}

function buildModulAjarCoverHtml(meta: ModulAjarExportMetadata): string {
  const fontCss = "'Times New Roman', Times, Georgia, serif";
  const logoHtml = meta.schoolLogoDataUrl
    ? `<img src="${meta.schoolLogoDataUrl}" width="88" height="88" style="object-fit: contain; display: block; margin: 0 auto 14pt auto;" />`
    : `<div style="width: 78pt; height: 78pt; margin: 0 auto 14pt auto; border: 1.5pt solid #334155; border-radius: 50%; text-align: center; line-height: 76pt; font-size: 11pt; font-weight: bold; color: #334155; font-family: ${fontCss};">LOGO SEKOLAH</div>`;

  return `
    <div style="text-align: center; padding: 24pt 10pt 16pt 10pt; font-family: ${fontCss}; color: #000000; line-height: 1.15;">
      ${logoHtml}
      <div style="font-size: 16pt; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5pt; margin-bottom: 8pt;">
        MODUL AJAR PEMBELAJARAN MENDALAM
      </div>
      <div style="font-size: 12pt; font-style: italic; color: #334155; margin-bottom: 22pt;">
        Berlandaskan Capaian Pembelajaran Keputusan Kepala BSKAP No. 046 Tahun 2025
      </div>
      <div style="border: 1pt solid #334155; background-color: #f8fafc; padding: 14pt 16pt; margin: 0 auto 28pt auto; width: 92%; text-align: left;">
        <div style="font-size: 14pt; font-weight: bold; text-align: center; margin-bottom: 10pt; text-transform: uppercase;">
          ${escapeHtml(meta.topic)}
        </div>
        <table style="width: 100%; border-collapse: collapse; font-family: ${fontCss}; font-size: 12pt; line-height: 1.15;">
          <tr>
            <td style="width: 34%; padding: 4pt 6pt; font-weight: bold; border: none;">Mata Pelajaran</td>
            <td style="padding: 4pt 6pt; border: none;">: ${escapeHtml(meta.subject)}</td>
          </tr>
          <tr>
            <td style="padding: 4pt 6pt; font-weight: bold; border: none;">Jenjang / Kelas</td>
            <td style="padding: 4pt 6pt; border: none;">: ${escapeHtml(meta.gradeClass)}</td>
          </tr>
          <tr>
            <td style="padding: 4pt 6pt; font-weight: bold; border: none;">Fase</td>
            <td style="padding: 4pt 6pt; border: none;">: ${escapeHtml(meta.phaseLabel)}</td>
          </tr>
          <tr>
            <td style="padding: 4pt 6pt; font-weight: bold; border: none;">Semester</td>
            <td style="padding: 4pt 6pt; border: none;">: ${escapeHtml(meta.semester)}</td>
          </tr>
        </table>
      </div>
      <div style="margin-top: 60pt; border-top: 1pt solid #64748b; padding-top: 16pt; font-size: 12pt; line-height: 1.3;">
        <div><b>Penyusun:</b> ${escapeHtml(meta.authorName || 'Guru Mata Pelajaran')}</div>
        <div style="font-size: 14pt; font-weight: bold; text-transform: uppercase; margin-top: 6pt;">
          ${escapeHtml(meta.schoolName || 'SATUAN PENDIDIKAN')}
        </div>
        <div style="margin-top: 4pt;"><b>Tahun Ajaran ${escapeHtml(meta.academicYear || '2026/2027')}</b></div>
      </div>
    </div>
    ${WORD_PAGE_BREAK}
  `;
}

export function buildModulAjarWordBodyHtml(
  content: string,
  meta: ModulAjarExportMetadata
): string {
  const fontCss = "'Times New Roman', Times, Georgia, serif";
  const coverHtml = buildModulAjarCoverHtml(meta);
  const parsedBody = markdownToModulWordHtml(content);
  const signatureHtml = `
    <table style="width: 100%; margin-top: 24pt; border-collapse: collapse; font-family: ${fontCss}; font-size: 12pt; line-height: 1.15;">
      <tr>
        <td style="width: 50%; text-align: center; border: none; vertical-align: top;">
          Mengetahui,<br/>Kepala ${escapeHtml(meta.schoolName || 'Satuan Pendidikan')}<br/><br/><br/><br/>
          <b>( ____________________________ )</b><br/>NIP. ........................................
        </td>
        <td style="width: 50%; text-align: center; border: none; vertical-align: top;">
          Guru Mata Pelajaran / Penyusun,<br/><br/><br/><br/><br/>
          <b>( ${escapeHtml(meta.authorName || '____________________________')} )</b><br/>NIP. ........................................
        </td>
      </tr>
    </table>
  `;
  return `${coverHtml}<div class="modul-body">${parsedBody}</div>${signatureHtml}`;
}

export function exportModulAjarToWordDoc(
  filename: string,
  content: string,
  meta: ModulAjarExportMetadata
): void {
  const fontCss = "'Times New Roman', Times, Georgia, serif";
  const bodyInnerHtml = buildModulAjarWordBodyHtml(content, meta);
  const wordDocumentHtml = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
  <meta charset="utf-8">
  <title>Modul Ajar Pembelajaran Mendalam - ${escapeHtml(meta.topic)}</title>
  <style>
    @page Section1 {
      size: 595.3pt 841.9pt; /* A4 Portrait */
      margin: 25mm 20mm 20mm 30mm; /* Atas 2.5cm, Kanan 2cm, Bawah 2cm, Kiri 3cm */
      mso-header-margin: 12mm;
      mso-footer-margin: 12mm;
      mso-paper-source: 0;
    }
    div.Section1 { page: Section1; }
    body {
      font-family: ${fontCss};
      font-size: 12pt;
      color: #000000;
      background-color: #ffffff;
      line-height: 1.15;
    }
    table {
      font-family: ${fontCss};
      border-collapse: collapse;
      line-height: 1.15;
    }
    p, div, li, td, th {
      font-family: ${fontCss};
      line-height: 1.15;
    }
  </style>
</head>
<body bgcolor="#ffffff">
  <div class="Section1">
    ${bodyInnerHtml}
  </div>
</body>
</html>`;

  const blob = new Blob(['\ufeff' + wordDocumentHtml], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename.replace(/[/\\?%*:|"<>]/g, '-')}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function copyModulAjarForWord(
  content: string,
  meta: ModulAjarExportMetadata
): Promise<boolean> {
  const fontCss = "'Times New Roman', Times, Georgia, serif";
  const bodyHtml = buildModulAjarWordBodyHtml(content, meta);
  const fullHtml = `<div style="font-family: ${fontCss}; font-size: 12pt; color: #000000; background-color: #ffffff; line-height: 1.15;">${bodyHtml}</div>`;
  const plainText = [
    'MODUL AJAR PEMBELAJARAN MENDALAM',
    `${meta.topic}`,
    `Mata Pelajaran: ${meta.subject} | Jenjang/Kelas: ${meta.gradeClass} | Fase: ${meta.phaseLabel}`,
    `Penyusun: ${meta.authorName} | Satuan Pendidikan: ${meta.schoolName} | Tahun Ajaran: ${meta.academicYear}`,
    '',
    '====================================================',
    '',
    content,
  ].join('\n');

  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([fullHtml], { type: 'text/html' }),
          'text/plain': new Blob([plainText], { type: 'text/plain' }),
        }),
      ]);
      return true;
    }
  } catch {}

  try {
    await navigator.clipboard.writeText(plainText);
    return true;
  } catch {
    return false;
  }
}


