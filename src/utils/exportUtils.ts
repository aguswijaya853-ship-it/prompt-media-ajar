import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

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
  kopSoal?: ExportKopMetadata;
  customQuestionImages?: Record<number, string>;
}

/**
 * Converts markdown-like text to structured HTML for Microsoft Word export
 */
function markdownToWordHtml(markdown: string): string {
  const lines = markdown.split('\n');
  let html = '';
  let inTable = false;
  let inList = false;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();

    // Table detection
    if (line.startsWith('|') && line.endsWith('|')) {
      if (!inTable) {
        html += '<table border="1" cellpadding="6" cellspacing="0" style="border-collapse: collapse; width: 100%; margin: 15px 0; border: 1px solid #059669;">';
        inTable = true;
      }

      // Check if it's separator row (e.g. | :--- | :--- |)
      if (line.match(/^\|[\s\-:]+\|/)) {
        continue;
      }

      const cells = line.split('|').slice(1, -1);
      html += '<tr>';
      const isHeader = i > 0 && lines[i + 1] && lines[i + 1].trim().match(/^\|[\s\-:]+\|/);

      cells.forEach((c) => {
        const text = c.trim().replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
        if (isHeader) {
          html += `<th style="background-color: #d1fae5; color: #065f46; font-weight: bold; text-align: left; padding: 8px;">${text}</th>`;
        } else {
          html += `<td style="padding: 6px 8px; border: 1px solid #cbd5e1;">${text}</td>`;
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
        html += '<ul style="margin: 8px 0; padding-left: 20px;">';
        inList = true;
      }
      const itemText = line.replace(/^[-*]\s+/, '').replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
      html += `<li style="margin-bottom: 4px; line-height: 1.5;">${itemText}</li>`;
      continue;
    } else if (inList) {
      html += '</ul>';
      inList = false;
    }

    if (!line) {
      html += '<br/>';
      continue;
    }

    // Headings
    if (line.startsWith('# ')) {
      html += `<h1 style="color: #065f46; font-size: 20pt; margin-top: 18px; margin-bottom: 8px; border-bottom: 2px solid #059669; padding-bottom: 4px;">${line.substring(2)}</h1>`;
    } else if (line.startsWith('## ')) {
      html += `<h2 style="color: #047857; font-size: 15pt; margin-top: 14px; margin-bottom: 6px;">${line.substring(3)}</h2>`;
    } else if (line.startsWith('### ')) {
      html += `<h3 style="color: #0f766e; font-size: 12.5pt; margin-top: 10px; margin-bottom: 4px; background-color: #f0fdf4; padding: 4px 8px; border-left: 4px solid #10b981;">${line.substring(4)}</h3>`;
    } else {
      // Formatted paragraph
      const formatted = line
        .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
        .replace(/\*(.*?)\*/g, '<i>$1</i>')
        .replace(/`([^`]+)`/g, '<code style="background-color: #f1f5f9; padding: 2px 4px; border-radius: 4px;">$1</code>');

      html += `<p style="margin: 6px 0; line-height: 1.6; font-size: 11pt; color: #1e293b;">${formatted}</p>`;
    }
  }

  if (inTable) html += '</table>';
  if (inList) html += '</ul>';

  return html;
}

/**
 * 1. Export as Word Document (.doc) with complete educational layout & tables
 */
export function exportToWordDoc(
  filename: string,
  content: string,
  metadata: ExportMetadata
): void {
  let parsedContent = markdownToWordHtml(content);

  // Inject uploaded custom question images directly into matching question blocks in Word (.doc)
  if (metadata.customQuestionImages && Object.keys(metadata.customQuestionImages).length > 0) {
    for (const [qNumStr, dataUrl] of Object.entries(metadata.customQuestionImages)) {
      if (!dataUrl) continue;
      const imgBlock = `<div style="margin: 8px 0; text-align: left;"><img src="${dataUrl}" width="320" style="max-width: 100%; height: auto; border: 1px solid #cbd5e1; border-radius: 6px;" /></div>`;
      const qRegex = new RegExp(`(<b>Soal\\s+${qNumStr}\\.[^<]*<\\/b>[^<]*(?:<br\\/>)?)`, 'i');
      if (qRegex.test(parsedContent)) {
        parsedContent = parsedContent.replace(qRegex, `$1${imgBlock}`);
      } else {
        parsedContent += `<p style="font-size:10pt;font-weight:bold;">Lampiran Gambar Soal #${qNumStr}:</p>${imgBlock}`;
      }
    }
  }

  const wordDocumentHtml = `
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
  <meta charset="utf-8">
  <title>${metadata.title}</title>
  <style>
    @page Section1 {
      size: 595.3pt 841.9pt; /* A4 Portrait */
      margin: 1.0in 1.0in 1.0in 1.0in;
      mso-header-margin: 36.0pt;
      mso-footer-margin: 36.0pt;
      mso-paper-source: 0;
    }
    div.Section1 { page: Section1; }
    body {
      font-family: 'Calibri', 'Arial', sans-serif;
      font-size: 11pt;
      color: #1e293b;
      line-height: 1.5;
    }
    .header-table {
      width: 100%;
      border-collapse: collapse;
      border-bottom: 3px double #059669;
      margin-bottom: 16px;
      padding-bottom: 8px;
    }
    .identity-table {
      width: 100%;
      border-collapse: collapse;
      background-color: #f8fafc;
      border: 1px solid #cbd5e1;
      margin-bottom: 18px;
    }
    .identity-table td {
      padding: 6px 10px;
      font-size: 10.5pt;
      border: 1px solid #e2e8f0;
    }
    .dotted-line {
      border-bottom: 1px dotted #94a3b8;
      display: inline-block;
      width: 100%;
      height: 14px;
    }
    .score-box {
      border: 2px dashed #059669;
      background-color: #ecfdf5;
      text-align: center;
      padding: 8px;
      font-weight: bold;
    }
    .footer-note {
      margin-top: 30px;
      padding-top: 10px;
      border-top: 1px solid #cbd5e1;
      font-size: 9pt;
      color: #64748b;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="Section1">
    <!-- Header -->
    ${
      metadata.kopSoal?.enabled
        ? `<table style="width: 100%; border-collapse: collapse; border-bottom: 3px double #0f172a; margin-bottom: 12px; padding-bottom: 8px;">
      <tr>
        ${
          metadata.kopSoal.logoDataUrl
            ? `<td style="width: 72px; text-align: center; vertical-align: middle;"><img src="${metadata.kopSoal.logoDataUrl}" width="64" height="64" style="object-fit: contain;" /></td>`
            : ''
        }
        <td style="text-align: center; vertical-align: middle; padding: 4px 8px;">
          ${metadata.kopSoal.institutionLine1 ? `<div style="font-size: 9.5pt; font-weight: bold; text-transform: uppercase; color: #334155;">${metadata.kopSoal.institutionLine1}</div>` : ''}
          ${metadata.kopSoal.institutionLine2 ? `<div style="font-size: 10.5pt; font-weight: bold; text-transform: uppercase; color: #1e293b;">${metadata.kopSoal.institutionLine2}</div>` : ''}
          <div style="font-size: 14.5pt; font-weight: bold; text-transform: uppercase; color: #0f172a; margin: 2px 0;">${metadata.kopSoal.schoolName || metadata.categoryTitle || 'SATUAN PENDIDIKAN'}</div>
          ${metadata.kopSoal.schoolAddress ? `<div style="font-size: 8.5pt; color: #475569;">${metadata.kopSoal.schoolAddress}</div>` : ''}
        </td>
        ${
          metadata.kopSoal.secondaryLogoDataUrl
            ? `<td style="width: 72px; text-align: center; vertical-align: middle;"><img src="${metadata.kopSoal.secondaryLogoDataUrl}" width="64" height="64" style="object-fit: contain;" /></td>`
            : ''
        }
      </tr>
    </table>
    <div style="text-align: center; margin-bottom: 12px;">
      <div style="font-size: 12pt; font-weight: bold; text-transform: uppercase; color: #0f172a;">${metadata.kopSoal.examHeaderTitle || metadata.title}</div>
      <div style="font-size: 9.5pt; color: #334155;">Mata Pelajaran: <b>${metadata.subject}</b> | Kelas: <b>${metadata.gradeClass}</b> | Tahun Ajaran: <b>${metadata.kopSoal.academicYear || '2026/2027'}</b> | Waktu: <b>${metadata.kopSoal.durationText || '90 Menit'}</b></div>
    </div>`
        : `<table class="header-table">
      <tr>
        <td style="width: 80%;">
          <div style="font-size: 9.5pt; font-weight: bold; color: #047857; text-transform: uppercase; letter-spacing: 1px;">
            ${
              metadata.categoryTitle && metadata.categoryTitle.toLowerCase().includes('kuis')
                ? 'LEMBAR KUIS & EVALUASI PESERTA DIDIK • KURIKULUM MERDEKA'
                : 'LEMBAR KERJA PESERTA DIDIK (LKPD) • KURIKULUM MERDEKA'
            }
          </div>
          <div style="font-size: 16pt; font-weight: bold; color: #0f172a; margin-top: 2px;">
            ${metadata.title || metadata.topic}
          </div>
          <div style="font-size: 10.5pt; color: #334155; margin-top: 2px;">
            Mata Pelajaran: <b>${metadata.subject}</b> | Jenjang: <b>${metadata.gradeClass}</b>
          </div>
        </td>
        <td style="width: 20%; text-align: right; vertical-align: top;">
          <div style="background-color: #d1fae5; color: #065f46; font-size: 10pt; font-weight: bold; padding: 4px 8px; border-radius: 4px; display: inline-block;">
            ${metadata.categoryTitle || 'Media Ajar'}
          </div>
        </td>
      </tr>
    </table>`
    }

    <!-- Student Identity Box -->
    <table class="identity-table">
      <tr>
        <td style="width: 20%; font-weight: bold;">Nama Siswa / Tim :</td>
        <td style="width: 50%;"><div class="dotted-line"></div></td>
        <td rowspan="3" style="width: 30%; vertical-align: middle;">
          <div class="score-box">
            <div style="font-size: 9pt; color: #047857; text-transform: uppercase;">Nilai / Paraf Guru</div>
            <div style="font-size: 18pt; color: #059669; margin: 4px 0;">___ / 100</div>
            <div style="font-size: 8pt; color: #d97706;">★★★★★</div>
          </div>
        </td>
      </tr>
      <tr>
        <td style="font-weight: bold;">Kelas / No. Absen :</td>
        <td><b>${metadata.gradeClass}</b> / <div class="dotted-line" style="width: 60px;"></div></td>
      </tr>
      <tr>
        <td style="font-weight: bold;">Hari / Tanggal :</td>
        <td><div class="dotted-line"></div></td>
      </tr>
    </table>

    <!-- Main Content Generated by AI -->
    <div class="main-content">
      ${parsedContent}
    </div>

    <!-- Student & Teacher Reflection Signatures -->
    <table style="width: 100%; margin-top: 35px; border-collapse: collapse;">
      <tr>
        <td style="width: 50%; text-align: center; font-size: 10pt;">
          Mengetahui / Guru Mata Pelajaran,
          <br/><br/><br/><br/>
          <b>( ______________________________ )</b><br/>
          NIP. ............................................
        </td>
        <td style="width: 50%; text-align: center; font-size: 10pt;">
          Peserta Didik / Ketua Regu,
          <br/><br/><br/><br/>
          <b>( ______________________________ )</b><br/>
          NISN. ............................................
        </td>
      </tr>
    </table>

    <div class="footer-note">
      Dokumen LKPD Edukatif Interaktif • Disusun Menggunakan Prompt Generator Media Ajar Kurikulum Merdeka
    </div>
  </div>
</body>
</html>
  `;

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
 * Automatically captures each `.a4-print-page` individually so multi-page workbooks/quizzes never clip text!
 */
export async function exportToPdf(
  element: HTMLElement,
  filename: string
): Promise<void> {
  const prevTransform = element.style.transform;
  const prevDisplay = element.style.display;
  const prevPosition = element.style.position;
  const prevLeft = element.style.left;
  const prevTop = element.style.top;
  const prevWidth = element.style.width;
  const prevBackground = element.style.background;
  const prevZIndex = element.style.zIndex;

  const isInitiallyHidden =
    typeof window !== 'undefined' && window.getComputedStyle(element).display === 'none';

  if (isInitiallyHidden) {
    element.style.display = 'block';
    element.style.position = 'fixed';
    element.style.left = '-99999px';
    element.style.top = '0';
    element.style.width = '794px';
    element.style.background = '#ffffff';
    element.style.zIndex = '-1';
  }

  element.style.transform = 'none';

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = 210; // A4 width in mm
    const pageHeight = 297; // A4 height in mm
    const margin = 6;
    const contentWidth = pageWidth - margin * 2;
    const maxPageContentHeight = pageHeight - margin * 2;

    const a4Pages = Array.from(element.querySelectorAll('.a4-print-page')) as HTMLElement[];

    if (a4Pages.length > 0) {
      let isFirstPdfPage = true;

      for (const pageEl of a4Pages) {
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
          // Scale proportionally to fit cleanly onto one A4 page if slightly taller than 285mm
          const fitScale = maxPageContentHeight / naturalHeight;
          const fittedWidth = contentWidth * fitScale;
          const fittedHeight = maxPageContentHeight;
          const centeredX = (pageWidth - fittedWidth) / 2;
          pdf.addImage(imgData, 'PNG', centeredX, margin, fittedWidth, fittedHeight);
        }
      }
    } else {
      const canvas = await captureElementToCanvas(element);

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
    element.style.transform = prevTransform;
    if (isInitiallyHidden) {
      element.style.display = prevDisplay;
      element.style.position = prevPosition;
      element.style.left = prevLeft;
      element.style.top = prevTop;
      element.style.width = prevWidth;
      element.style.background = prevBackground;
      element.style.zIndex = prevZIndex;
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
  docTitle = 'Naskah Soal Siap Cetak A4'
): void {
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

  const safeTitle = docTitle.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const htmlDoc = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    ${sanitizedCssChunks.join('\n')}
    body {
      margin: 0;
      padding: 16px;
      background: #e2e8f0;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      color: #0f172a;
    }
    .standalone-print-bar {
      max-width: 210mm;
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
      max-width: 210mm;
      margin: 0 auto;
    }
    .a4-print-page {
      background: #ffffff;
      padding: 14mm;
      margin-bottom: 14px;
      border-radius: 8px;
      box-shadow: 0 4px 20px rgba(15, 23, 42, 0.12);
    }
    @media print {
      @page { size: A4 portrait; margin: 10mm; }
      body { background: #ffffff !important; padding: 0 !important; }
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
      <div style="font-size:11px;color:#cbd5e1;">File A4 Siap Cetak — Klik tombol Cetak Sekarang atau Ctrl+P</div>
    </div>
    <button class="standalone-print-btn" onclick="window.print()">Cetak Sekarang (A4)</button>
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
export function triggerNativePrintWithFallback(onPrintBlocked: () => void): void {
  let didOpenPrint = false;

  const markOpened = () => {
    didOpenPrint = true;
  };

  window.addEventListener('beforeprint', markOpened, { once: true });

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
      onPrintBlocked();
    }
  }, 450);
}

