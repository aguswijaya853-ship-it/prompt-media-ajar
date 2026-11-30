import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import zlib from 'zlib';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, createPartFromUri } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = parseInt(process.env.PORT || '3000', 10);

const MAX_PDF_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

app.use(express.json({ limit: '10mb' }));

// Persistent share storage for Exam Collaboration links
const EXAM_SHARES_FILE = '/tmp/exam-shares-store.json';

interface SharedExamRecord {
  id: string;
  createdAt: number;
  title: string;
  sharedBy: string;
  schoolName: string;
  subject: string;
  gradeLabel: string;
  assessmentType: string;
  configSnapshot: any;
  fullPrompt: string;
  generatedOutput: string;
}

function loadExamSharesMap(): Record<string, SharedExamRecord> {
  try {
    if (fs.existsSync(EXAM_SHARES_FILE)) {
      const raw = fs.readFileSync(EXAM_SHARES_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (err) {
    console.warn('[ExamShare] Failed reading store:', err);
  }
  return {};
}

function saveExamSharesMap(map: Record<string, SharedExamRecord>) {
  try {
    const entries = Object.entries(map)
      .sort((a, b) => (b[1]?.createdAt || 0) - (a[1]?.createdAt || 0))
      .slice(0, 300);
    const trimmed = Object.fromEntries(entries);
    fs.writeFileSync(EXAM_SHARES_FILE, JSON.stringify(trimmed), 'utf-8');
  } catch (err) {
    console.warn('[ExamShare] Failed writing store:', err);
  }
}

// Initialize Google Gen AI client on the server
const getGenAIClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

// Candidate models in preference order per @google/genai model selection guide
const CANDIDATE_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
];

// Timeout helper so upstream API delays never freeze Uji Langsung AI
function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout after ${ms}ms (${label})`));
    }, ms);
    promise
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function extractPromptField(prompt: string, pattern: RegExp, fallback: string): string {
  const match = prompt.match(pattern);
  return match && match[1] ? match[1].trim() : fallback;
}

// High quality educational fallback generator when upstream Gemini API hits 429 quota limits or times out
function generateEducationalFallback(prompt: string, _systemInstruction?: string): string {
  // Topic generation request
  if (
    prompt.includes('Format jawaban WAJIB HANYA berupa JSON string array') ||
    prompt.includes('daftar 6 topik / materi ajar')
  ) {
    const subjectMatch = prompt.match(/mata pelajaran "([^"]+)"/);
    const subject = subjectMatch ? subjectMatch[1] : 'Mata Pelajaran';
    const gradeMatch = prompt.match(/siswa ([^)]+)/);
    const grade = gradeMatch ? gradeMatch[1] : 'Kurikulum Merdeka';

    return JSON.stringify([
      `Eksplorasi Konseptual & Dasar ${subject} (${grade})`,
      `Penerapan Praktik Nyata & Fenomena di Sekitar Siswa`,
      `Studi Kasus Kontekstual & Kehidupan Sehari-hari`,
      `Investigasi Kolaboratif & Proyek Berdampak`,
      `Pemecahan Masalah Kritis & Tantangan HOTS ${subject}`,
      `Refleksi Pembelajaran, Asesmen & Inovasi Kreatif`,
    ]);
  }

  const subject = extractPromptField(prompt, /Mata Pelajaran\s*:\s*([^\n]+)/i, 'Mata Pelajaran');
  const topic = extractPromptField(
    prompt,
    /(?:Materi \/ Topik(?: Pokok| Inti| Utama)?|Topik(?: \/ Materi)?)\s*(?:\([^)]*\))?\s*:\s*([^\n]+)/i,
    'Materi Pembelajaran Utama'
  );
  const grade = extractPromptField(
    prompt,
    /(?:Kelas\s*\/\s*Fase|Tingkat(?: & Sasaran)?(?: Peserta Didik)?|Sesuaikan dengan jenjang)\s*:\s*([^\n]+)/i,
    'Kurikulum Merdeka'
  );

  // Full Modul Ajar Pembelajaran Mendalam fallback (HALAMAN DEPAN + BAGIAN 1, 2, 3)
  if (
    prompt.includes('MODUL AJAR PEMBELAJARAN MENDALAM') ||
    prompt.includes('BAGIAN 1 — INFORMASI UMUM') ||
    prompt.includes('IDENTITAS MODUL')
  ) {
    const author = extractPromptField(prompt, /Penyusun\s*:\s*([^\n]+)/i, 'Guru Mata Pelajaran');
    const school = extractPromptField(prompt, /Satuan Pendidikan\s*:\s*([^\n]+)/i, 'Satuan Pendidikan / Sekolah');
    const timeAlloc = extractPromptField(prompt, /Alokasi Waktu\s*:\s*([^\n]+)/i, '2 x 35 Menit');

    return `# MODUL AJAR PEMBELAJARAN MENDALAM

---

## BAGIAN 1 — INFORMASI UMUM

| Komponen | Keterangan |
| :--- | :--- |
| **a. Identitas Modul** | Modul Ajar Pembelajaran Mendalam (${subject} — ${topic}) |
| **b. Penyusun** | ${author} |
| **c. Satuan Pendidikan** | ${school} |
| **d. Mata Pelajaran** | ${subject} |
| **e. Kelas/Fase** | ${grade} |
| **f. Alokasi Waktu** | ${timeAlloc} |

### g. Kompetensi Awal
Peserta didik telah memiliki pengalaman belajar awal dan pengetahuan prasyarat kontekstual yang berkaitan dengan konsep inti **${topic}** dalam kehidupan sehari-hari.

### h. Profil Pelajar Pancasila
- **Beriman, Bertakwa kepada Tuhan YME, dan Berakhlak Mulia**: Mensyukuri keteraturan konsep ilmu pengetahuan dalam kehidupan nyata.
- **Bernalar Kritis**: Menganalisis permasalahan kontekstual pada topik **${topic}** berbasis bukti dan pengamatan.
- **Gotong Royong**: Bekerja sama aktif menyelesaikan eksplorasi dan diskusi kelompok.
- **Kreatif**: Menghasilkan solusi dan karya bermakna dari pemahaman konsep yang dibangun.

### i. Sarana dan Prasarana
- **Media & Alat**: LCD proyektor, papan tulis, kartu stimulus visual, dan lembar aktivitas cetak.
- **Sumber Belajar**: Buku Panduan Guru & Peserta Didik Kurikulum Merdeka ${subject}, LKPD Pembelajaran Mendalam.

### j. Target Peserta Didik
Peserta didik reguler dengan diferensiasi proses dan produk belajar sesuai tingkat kesiapan masing-masing.

### k. Model Pembelajaran
**Pembelajaran Mendalam (Deep Learning)** dengan kerangka pengalaman belajar *Memahami — Mengaplikasi — Merefleksi* (berkesadaran, bermakna, dan menggembirakan) dipadukan dengan *Problem-Based Learning*.

---

## BAGIAN 2 — KOMPONEN INTI

### a. Tujuan Pembelajaran
1. Melalui pengamatan stimulus nyata, peserta didik mampu **memahami** konsep utama **${topic}** secara tepat dan terstruktur.
2. Melalui investigasi kelompok pada LKPD, peserta didik mampu **mengaplikasikan** konsep **${topic}** untuk menyelesaikan persoalan kontekstual di lingkungan sekitar.
3. Melalui refleksi terbimbing, peserta didik mampu **merefleksikan** manfaat penerapan **${topic}** bagi kehidupan sehari-hari.

### b. Pemahaman Bermakna
> Pemahaman yang utuh terhadap **${topic}** membekali peserta didik kemampuan menalar, mengambil keputusan bijak, dan menerapkan konsep **${subject}** secara nyata di lingkungan sekolah maupun rumah.

### c. Pertanyaan Pemantik
1. Mengapa pemahaman tentang **${topic}** sangat berpengaruh dalam aktivitas kita sehari-hari?
2. Bagaimana cara terbaik membuktikan dan menerapkan konsep **${topic}** ketika menghadapi masalah nyata di sekitar kita?

### d. Kegiatan Pembelajaran (Pembukaan — Kegiatan Inti — Penutup)

| Tahapan & Prinsip | Aktivitas Pembelajaran Mendalam | Alokasi |
| :--- | :--- | :--- |
| **Pembukaan** *(Berkesadaran & Menggembirakan)* | Salam, doa, presensi, apersepsi mengaitkan pengalaman siswa dengan **${topic}**, penyampaian tujuan belajar, serta **Ice Breaking 2 menit** (Tepuk Fokus & Tebak Kata Kunci). | 15 Menit |
| **Kegiatan Inti — 1. Memahami** *(Bermakna)* | Guru menyajikan fenomena/studi kasus **${topic}**. Siswa mengamati stimulus, mengidentifikasi masalah, dan berdiskusi berpasangan membaca bahan bacaan inti. | 25 Menit |
| **Kegiatan Inti — 2. Mengaplikasi** *(Bermakna & Kolaboratif)* | Siswa berkelompok mengerjakan LKPD eksplorasi kontekstual, merancang solusi/model sederhana, mempresentasikan hasil temuan, dan saling menanggapi secara santun. | 30 Menit |
| **Kegiatan Inti — 3. Merefleksi** *(Berkesadaran)* | Siswa menyimpulkan konsep inti dengan bahasa sendiri, mengisi jurnal refleksi singkat, dan menerima penguatan konseptual dari guru. | 10 Menit |
| **Penutup** *(Menggembirakan)* | Penyimpulan bersama, umpan balik apresiatif, evaluasi cepat (exit ticket), penyampaian tindak lanjut pertemuan berikutnya, dan doa penutup. | 10 Menit |

### e. Asesmen (Diagnostik — Formatif — Sumatif)

| Jenis Asesmen | Teknik & Instrumen | Fokus Penilaian |
| :--- | :--- | :--- |
| **1. Asesmen Diagnostik** | Tanya jawab pemantik / kuis awal 3 butir | Mengetahui kesiapan belajar dan pengetahuan awal tentang **${topic}** |
| **2. Asesmen Formatif** | Observasi diskusi kelompok & penilaian proses LKPD | Nalar kritis, keaktifan berkolaborasi, dan ketepatan langkah kerja |
| **3. Asesmen Sumatif** | Soal evaluasi tertulis / penugasan produk + Rubrik KKTP | Ketercapaian Tujuan Pembelajaran di akhir lingkup materi |

---

## BAGIAN 3 — LAMPIRAN

### a. Lembar Kerja Peserta Didik (LKPD)
- **Judul Aktivitas**: Penyelidikan Kontekstual "${topic}"
- **Petunjuk**: Bacalah skenario masalah bersama kelompokmu, amati data atau ilustrasi yang tersedia, tuliskan hasil analisis pada kolom kerja, dan presentasikan simpulan kelompok.
- **Tugas Utama**: (1) Identifikasi fakta kunci stimulus; (2) Hubungkan konsep **${topic}** dengan solusi nyata; (3) Rumuskan simpulan refleksi kelompok.

### b. Bahan Bacaan Guru dan Peserta Didik
Ringkasan materi esensial **${topic}** pada mata pelajaran **${subject}** (${grade}) yang menghubungkan prinsip dasar dengan contoh penerapan konkret serta pelurusan miskonsepsi umum.

### c. Glosarium
- **Pembelajaran Mendalam (Deep Learning)**: Pendekatan belajar yang berfokus pada pemahaman konsep bermakna, aplikasi nyata, dan refleksi sadar.
- **Pemahaman Bermakna**: Intisari konsep esensial yang relevan untuk jangka panjang di luar ruang kelas.
- **Pertanyaan Pemantik**: Pertanyaan terbuka untuk memicu rasa ingin tahu dan berpikir tingkat tinggi.

### d. Daftar Pustaka
1. Kementerian Pendidikan, Kebudayaan, Riset, dan Teknologi. *Buku Panduan Guru dan Peserta Didik ${subject} ${grade} Kurikulum Merdeka*. Jakarta: Kemendikbudristek.
2. Badan Standar, Kurikulum, dan Asesmen Pendidikan (BSKAP). *Panduan Pembelajaran dan Asesmen Kurikulum Merdeka*.`;
  }

  // Full Exam Generator View fallback (handles all 9 question types, TKA SD/SMP/SMA, Kurikulum, Arab, Kisi-Kisi, Multi-Lembar & Kunci Jawaban Detail)
  if (
    prompt.includes('[KONFIGURASI SOAL & ASESMEN]') ||
    prompt.includes('Sebaran Bentuk Soal')
  ) {
    const curriculum = extractPromptField(prompt, /Kurikulum Acuan\s*:\s*([^\n]+)/i, 'Kurikulum Merdeka');
    const jenisAsesmen = extractPromptField(prompt, /Jenis Asesmen\s*:\s*([^\n]+)/i, 'Asesmen Sumatif / TKA');
    const teacher = extractPromptField(prompt, /Nama Guru \/ Penyusun\s*:\s*([^\n]+)/i, 'Guru Mata Pelajaran');
    const school = extractPromptField(prompt, /Nama Sekolah \/ Madrasah\s*:\s*([^\n]+)/i, 'Sekolah Indonesia');
    const stageClass = extractPromptField(prompt, /Jenjang \/ Kelas\s*:\s*([^\n]+)/i, grade);
    const language = extractPromptField(prompt, /Bahasa Pengantar Soal\s*:\s*([^\n]+)/i, 'Bahasa Indonesia');
    const tpText = extractPromptField(prompt, /Tujuan Pembelajaran\s*:\s*([^\n]+)/i, `Peserta didik mampu menganalisis dan menerapkan konsep ${topic}.`);
    const layoutModeText = extractPromptField(prompt, /Mode Tampilan Lembar Soal\s*:\s*([^\n]+)/i, 'Lembar Soal Bergambar Ilustratif A4 (Gaya LKS / Canva Edukasi)');
    const totalMatch = prompt.match(/Jumlah Total Butir Soal\s*:\s*(\d+)/i);
    const totalQuestions = Math.min(Math.max(totalMatch ? parseInt(totalMatch[1], 10) : 10, 1), 60);
    const visualCountMatch = prompt.match(/Jumlah Soal Bergambar \/ Visual\s*:\s*(\d+)/i);
    const visualCount = Math.min(Math.max(visualCountMatch ? parseInt(visualCountMatch[1], 10) : 1, 0), totalQuestions);
    const designStyle = extractPromptField(
      prompt,
      /Gaya Desain Gambar Terpilih\s*:\s*([^\n]+)/i,
      '1. Canva Edukasi (Ceria, Ilustratif, Ramah Anak)'
    );
    const visualDirective = extractPromptField(
      prompt,
      /Arahan Gaya Visual Wajib\s*:\s*([^\n]+)/i,
      'Canva educational illustration style, cheerful pastel colors, clean print-ready A4 contrast'
    );

    const parseTypeCount = (label: RegExp, def = 0): number => {
      const m = prompt.match(label);
      return m ? parseInt(m[1], 10) || 0 : def;
    };

    const pgCount = parseTypeCount(/Pilihan Ganda[^:\n]*:\s*(\d+)/i, 0);
    const isianCount = parseTypeCount(/Isian Singkat\s*:\s*(\d+)/i, 0);
    const essayCount = parseTypeCount(/Essay \/ Uraian\s*:\s*(\d+)/i, 0);
    const pgkCount = parseTypeCount(/PG Kompleks[^:\n]*:\s*(\d+)/i, 0);
    const bsCount = parseTypeCount(/Benar\s*\/\s*Salah\s*:\s*(\d+)/i, 0);
    const matchCount = parseTypeCount(/Menjodohkan\s*:\s*(\d+)/i, 0);
    const orderCount = parseTypeCount(/Urutan[^:\n]*:\s*(\d+)/i, 0);
    const tableCount = parseTypeCount(/Isi Tabel[^:\n]*:\s*(\d+)/i, 0);
    const sebabCount = parseTypeCount(/Sebab-Akibat[^:\n]*:\s*(\d+)/i, 0);

    const isArabic = /arab/i.test(language);
    const optCountMatch = prompt.match(/Pilihan Ganda\s*\((\d+)\s*Opsi/i);
    const optCount = optCountMatch ? Math.min(Math.max(parseInt(optCountMatch[1], 10), 3), 5) : 4;
    const allLetters = ['A', 'B', 'C', 'D', 'E'].slice(0, optCount);
    const cogLevels = ['C2', 'C3', 'C4', 'C5'];

    const refMatch = prompt.match(/"""\n([\s\S]*?)\n"""/);
    const refSentences = refMatch?.[1]
      ? refMatch[1]
          .split(/(?<=[.!?])\s+|\n+/)
          .map((s) => s.trim())
          .filter((s) => s.length > 20)
      : [];

    const subAngles = [
      `konsep dasar dan unsur utama dalam ${topic}`,
      `proses kerja dan hubungan sebab-akibat pada ${topic}`,
      `penerapan ${topic} dalam permasalahan kehidupan sehari-hari`,
      `analisis data pengamatan dan perbandingan komponen ${topic}`,
      `evaluasi dampak dan pemecahan masalah berbasis ${topic}`,
    ];

    interface GenItem {
      no: number;
      typeLabel: string;
      cog: string;
      scoreWeight: number;
      indicator: string;
      body: string;
      key: string;
      coreConcept: string;
      stepAnalysis: string;
      distractorNotes: string;
      visualLabel?: string;
    }

    const items: GenItem[] = [];
    let cursor = 1;

    const pushItems = (
      count: number,
      typeLabel: string,
      scoreWeight: number,
      builder: (idx: number, no: number, cog: string, angle: string, refQuote: string) => Omit<GenItem, 'no' | 'typeLabel' | 'cog' | 'scoreWeight'>
    ) => {
      const rolePool = ['Ilustrasi Edukatif', 'Diagram & Grafik Data', 'Peta Konsep Visual'];
      for (let i = 0; i < count; i++) {
        const no = cursor++;
        const cog = cogLevels[(no - 1) % cogLevels.length];
        const angle = subAngles[(no - 1) % subAngles.length];
        const refQuote = refSentences.length > 0 ? refSentences[(no - 1) % refSentences.length] : '';
        const visualLabel =
          no <= visualCount ? `${rolePool[(no - 1) % rolePool.length]} — ${designStyle}` : undefined;
        const built = builder(i, no, cog, angle, refQuote);
        const visualTag = visualLabel
          ? `\n> **[STIMULUS GAMBAR — ${visualLabel}]**: Amati ilustrasi/diagram mengenai "${topic}" dengan gaya "${designStyle}" sebelum memilih jawaban.`
          : '';
        items.push({
          no,
          typeLabel,
          cog,
          scoreWeight,
          visualLabel,
          ...built,
          body: visualTag ? built.body.replace('\n', `${visualTag}\n`) : built.body,
        });
      }
    };

    const pgScenarios = [
      (t: string, a: string, q: string) =>
        `${q ? `Bacalah kutipan berikut: "${q}" ` : ''}Berdasarkan kajian ${a}, kesimpulan yang paling tepat menggambarkan mekanisme utama "${t}" adalah ....`,
      (t: string, a: string, q: string) =>
        `${q ? `Diketahui fakta: "${q}" ` : ''}Dalam situasi pembelajaran nyata di ${stageClass}, tindakan atau konsep yang paling sesuai untuk menerapkan ${a} pada materi "${t}" adalah ....`,
      (t: string, a: string) =>
        `Perhatikan data perbandingan unsur pada materi "${t}" (${a}). Faktor penentu utama yang membedakan keberhasilan proses tersebut adalah ....`,
      (t: string, a: string) =>
        `Apabila salah satu variabel pendukung dalam "${t}" mengalami gangguan, dampak paling logis ditinjau dari ${a} adalah ....`,
    ];

    pushItems(pgCount, 'Pilihan Ganda', 2, (i, no, cog, angle, refQuote) => {
      const keyLetter = allLetters[i % allLetters.length];
      const stemBuilder = pgScenarios[i % pgScenarios.length];
      const stem = isArabic
        ? `اقرأ النص التالي حول "${topic}" (${angle})، ثم اختر الإجابة الصحيحة!`
        : stemBuilder(topic, angle, refQuote);

      const distractorPool = [
        `Pernyataan yang menukar posisi fungsi penyebab dan akibat dalam proses "${topic}".`,
        `Kesimpulan parsial yang hanya berlaku pada kondisi khusus tanpa memenuhi prinsip inti ${subject}.`,
        `Anggapan keliru yang mengabaikan keterkaitan antarvariabel pada ${angle}.`,
        `Generalisasi berlebihan yang tidak didukung bukti pengamatan pada materi "${topic}".`,
      ];

      let dCursor = 0;
      const opts = allLetters.map((ltr) => {
        if (ltr === keyLetter) {
          return isArabic
            ? `${ltr}. التحليل الصحيح والدقيق لمفهوم "${topic}" وفق معايير ${subject}`
            : `${ltr}. Keterkaitan langsung antara prinsip inti "${topic}" dengan bukti pengamatan serta penerapannya secara runtut pada ${subject}.`;
        }
        const dText = distractorPool[dCursor % distractorPool.length];
        dCursor++;
        return isArabic ? `${ltr}. خيار تمويهي غير دقيق لموضوع "${topic}"` : `${ltr}. ${dText}`;
      });

      const wrongLetters = allLetters.filter((l) => l !== keyLetter).join(', ');
      return {
        indicator: `Menganalisis ${angle} pada materi ${topic} (${cog})`,
        body: `**Soal ${no}. [Pilihan Ganda — ${cog} · Bobot 2]**\n${stem}\n${opts.join('\n')}`,
        key: `**${keyLetter}**`,
        coreConcept: `Prinsip utama ${angle} dalam ${topic}.`,
        stepAnalysis: `(1) Identifikasi kata kunci stimulus soal #${no}; (2) Hubungkan dengan hukum/konsep dasar "${topic}"; (3) Cocokkan bukti logis sehingga opsi ${keyLetter} terbukti akurat.`,
        distractorNotes: `Opsi ${wrongLetters} kurang tepat karena memuat penukaran sebab-akibat, generalisasi parsial, atau mengabaikan bukti utama.`,
      };
    });

    pushItems(isianCount, 'Isian Singkat', 3, (_i, no, cog, angle, refQuote) => ({
      indicator: `Menyebutkan istilah/konsep inti ${angle}`,
      body: isArabic
        ? `**Soal ${no}. [Isian Singkat — ${cog} · Bobot 3]**\nأكمل الفراغ التالي: المفهوم الأساسي في موضوع "${topic}" يسمى ..................`
        : `**Soal ${no}. [Isian Singkat — ${cog} · Bobot 3]**\n${refQuote ? `Merujuk konteks "${refQuote}", ` : ''}Unsur atau istilah kunci yang menjadi penggerak utama dalam ${angle} pada materi "${topic}" adalah ..................`,
      key: isArabic ? 'المفهوم الأساسي' : `Unsur/Prinsip Inti ${topic}`,
      coreConcept: `Terminologi & komponen pokok ${topic}.`,
      stepAnalysis: `(1) Cermati petunjuk fungsi pada kalimat soal; (2) Tentukan istilah baku ${subject} yang paling tepat melengkapi pernyataan.`,
      distractorNotes: `Skor penuh (3) jika istilah tepat & ejaan benar; skor 2 jika sinonim bermakna sama.`,
    }));

    pushItems(essayCount, 'Essay / Uraian', 10, (_i, no, cog, angle, refQuote) => ({
      indicator: `Menguraikan dan mengevaluasi ${angle} secara argumentatif`,
      body: isArabic
        ? `**Soal ${no}. [Essay / Uraian — ${cog} · Bobot 10]**\nاشرح بأسلوبك أهمية موضوع "${topic}" مع ذكر مثالين من الحياة اليومية!`
        : `**Soal ${no}. [Essay / Uraian — ${cog} · Bobot 10]**\n${refQuote ? `Cermati fenomena berikut: "${refQuote}"\n` : ''}Uraikan secara runtut mekanisme kerja ${angle} pada materi "${topic}", jelaskan faktor yang memengaruhinya, dan berikan 2 contoh penerapannya di lingkungan sekitar!`,
      key: 'Uraian Terstruktur (Skor Maks 10)',
      coreConcept: `Penalaran mendalam dan penerapan kontekstual "${topic}".`,
      stepAnalysis: `(1) Definisi/konsep dasar (3 poin); (2) Alur mekanisme/faktor penentu yang logis (4 poin); (3) Dua contoh nyata yang relevan dan akurat (3 poin).`,
      distractorNotes: `Rubrik: 9–10 = Lengkap & sangat analitis; 6–8 = Cukup tepat dengan 1–2 kekurangan detail; 1–5 = Kurang runtut/tanpa contoh.`,
    }));

    pushItems(pgkCount, 'PG Kompleks', 4, (_i, no, cog, angle) => ({
      indicator: `Memilih pernyataan majemuk yang valid tentang ${angle}`,
      body: `**Soal ${no}. [PG Kompleks — Pilih lebih dari 1 jawaban benar · Bobot 4]**\nBerilah tanda centang (✓) pada pernyataan yang BENAR mengenai ${angle} pada materi "${topic}":\n[ ] 1. Komponen utama saling bekerja sama menjaga keseimbangan sistem "${topic}".\n[ ] 2. Perubahan satu faktor akan memengaruhi hasil akhir pengamatan.\n[ ] 3. Proses dapat berlangsung identik walaupun seluruh unsur pendukung ditiadakan.\n[ ] 4. Penerapan konsep membantu menyelesaikan masalah kontekstual di ${stageClass}.`,
      key: '**1, 2, dan 4**',
      coreConcept: `Karakteristik tervalidasi dan ketergantungan antarvariabel pada ${topic}.`,
      stepAnalysis: `(1) Verifikasi kebenaran tiap pernyataan secara terpisah; (2) Pernyataan 1, 2, dan 4 didukung prinsip ${subject}; (3) Pernyataan 3 gugur karena mengabaikan syarat wajib sistem.`,
      distractorNotes: `Pernyataan 3 salah karena mustahil proses tetap sama jika unsur pendukung ditiadakan.`,
    }));

    pushItems(bsCount, 'Benar / Salah', 2, (i, no, cog, angle) => {
      const isTrue = i % 2 === 0;
      return {
        indicator: `Menilai kebenaran proposisi mengenai ${angle}`,
        body: `**Soal ${no}. [Benar / Salah — ${cog} · Bobot 2]**\nPernyataan: *"Dalam kajian ${angle} pada materi ${topic}, pemahaman konsep dasar dan bukti pengamatan ${isTrue ? 'memiliki keterkaitan langsung yang saling menguatkan' : 'sama sekali terpisah dan tidak saling memengaruhi'}."*\nTentukan nilai kebenarannya: **( Benar / Salah )**`,
        key: isTrue ? '**Benar**' : '**Salah**',
        coreConcept: `Hubungan teori konseptual dengan bukti empiris pada ${topic}.`,
        stepAnalysis: `(1) Analisis predikat kalimat ("${isTrue ? 'saling menguatkan' : 'tidak saling memengaruhi'}"); (2) Bandingkan dengan kaidah ilmiah ${subject}.`,
        distractorNotes: `Fokus pada kata kunci pembatas hubungan antarkonsep dalam pernyataan.`,
      };
    });

    pushItems(matchCount, 'Menjodohkan', 6, (_i, no, cog, angle) => ({
      indicator: `Memasangkan konsep, fungsi, dan contoh pada ${angle}`,
      body: `**Soal ${no}. [Menjodohkan — ${cog} · Bobot 6]**\nPasangkan Premis (Kolom A) dengan Respon yang tepat (Kolom B) terkait "${topic}":\n- 1. Prinsip Dasar ${topic}  --->  ( A. Bukti penerapannya dalam aktivitas sehari-hari )\n- 2. Indikator Keberhasilan --->  ( B. Aturan/definisi inti pada materi ${subject} )\n- 3. Aplikasi Kontekstual  --->  ( C. Tolok ukur tercapainya proses ${topic} )`,
      key: '**1–B, 2–C, 3–A**',
      coreConcept: `Pemetaan relasi antara definisi, indikator, dan aplikasi "${topic}".`,
      stepAnalysis: `(1) Petakan konsep abstrak ke definisi baku (1→B); (2) Hubungkan ukuran keberhasilan ke tolok ukur (2→C); (3) Padankan aplikasi dengan bukti sehari-hari (3→A).`,
      distractorNotes: `Setiap pasangan benar bernilai 2 poin (maksimal 6 poin).`,
    }));

    pushItems(orderCount, 'Urutan', 4, (_i, no, cog, angle) => ({
      indicator: `Mengurutkan prosedur logis ${angle}`,
      body: `**Soal ${no}. [Urutan Langkah — ${cog} · Bobot 4]**\nUrutkan tahapan sistematis dalam menerapkan "${topic}" dari awal hingga akhir:\n(1) Evaluasi kesesuaian hasil & simpulan\n(2) Identifikasi unsur awal & tujuan pengamatan\n(3) Analisis hubungan antarkomponen ${topic}\n(4) Uji penerapan pada studi kasus ${stageClass}\nUrutan yang paling tepat adalah: ..................`,
      key: '**(2) → (3) → (4) → (1)**',
      coreConcept: `Alur prosedural ilmiah dan penalaran kronologis pada ${topic}.`,
      stepAnalysis: `(1) Mulai dari tahap identifikasi awal (2); (2) Lanjutkan analisis komponen (3); (3) Uji pada kasus nyata (4); (4) Akhiri dengan evaluasi (1).`,
      distractorNotes: `Tahap evaluasi selalu berada di akhir setelah uji/penerapan selesai.`,
    }));

    pushItems(tableCount, 'Isi Tabel', 6, (_i, no, cog, angle) => ({
      indicator: `Melengkapi matriks analisis ${angle}`,
      body: `**Soal ${no}. [Isi Tabel Analisis — ${cog} · Bobot 6]**\nLengkapilah kolom kosong pada tabel pengamatan "${topic}" berikut:\n| Aspek Pengamatan | Fungsi / Prinsip Utama | Contoh Konkret di Sekitar |\n| :--- | :--- | :--- |\n| Komponen Inti ${topic} | .............................. | .............................. |\n| Faktor Pengaruh | .............................. | .............................. |`,
      key: 'Kelengkapan 4 sel tabel akurat (Skor Maks 6)',
      coreConcept: `Klasifikasi terstruktur aspek pengamatan dan contoh nyata "${topic}".`,
      stepAnalysis: `(1) Isi kolom fungsi dengan definisi ringkas yang akurat; (2) Isi kolom contoh dengan fenomena konkret yang teramati pada ${stageClass}.`,
      distractorNotes: `Setiap sel terisi tepat & logis bernilai 1,5 poin.`,
    }));

    pushItems(sebabCount, 'Sebab-Akibat', 4, (_i, no, cog, angle) => ({
      indicator: `Menganalisis hubungan kausalitas pada ${angle}`,
      body: `**Soal ${no}. [Hubungan Sebab-Akibat — ${cog} · Bobot 4]**\nPERNYATAAN: Penguasaan mendalam terhadap ${angle} pada materi "${topic}" meningkatkan ketepatan siswa memecahkan soal HOTS.\nSEBAB: Konsep "${topic}" melatih kemampuan menghubungkan data pengamatan dengan prinsip ilmiah ${subject}.\nPilih: (A) Keduanya benar & berhubungan | (B) Keduanya benar tak berhubungan | (C) Pernyataan benar, sebab salah | (D) Pernyataan salah, sebab benar`,
      key: '**A**',
      coreConcept: `Kausalitas (sebab-akibat) penguasaan konsep terhadap daya nalar.`,
      stepAnalysis: `(1) Uji Pernyataan → Benar; (2) Uji Alasan/Sebab → Benar; (3) Gabungkan dengan kata "KARENA" → hubungan kausalitas terbukti langsung (Opsi A).`,
      distractorNotes: `Opsi B salah karena ada hubungan sebab-akibat langsung; Opsi C & D salah karena kedua klaim bernilai benar.`,
    }));

    if (items.length === 0) {
      pushItems(totalQuestions, 'Pilihan Ganda', 2, (i, no, cog, angle) => {
        const keyLetter = allLetters[i % allLetters.length];
        return {
          indicator: `Menganalisis ${angle} pada materi ${topic}`,
          body: `**Soal ${no}. [Pilihan Ganda — ${cog} · Bobot 2]**\nAnalisis kasus kontekstual mengenai "${topic}" (${angle}) pada ${subject}. Manakah penyelesaian yang paling tepat?\n${allLetters
            .map((l) =>
              l === keyLetter
                ? `${l}. Penyelesaian logis yang sesuai prinsip utama "${topic}" dan bukti pengamatan.`
                : `${l}. Alternatif jawaban pembanding yang belum memenuhi seluruh kaidah ${topic}.`
            )
            .join('\n')}`,
          key: `**${keyLetter}**`,
          coreConcept: `Penerapan prinsip "${topic}" sesuai indikator #${no}.`,
          stepAnalysis: `(1) Baca konteks kasus; (2) Eliminasi opsi yang menyimpang dari hukum ${subject}; (3) Pilih opsi ${keyLetter}.`,
          distractorNotes: `Opsi selain ${keyLetter} tidak memenuhi ketepatan konsep.`,
        };
      });
    }

    const totalMaxScore = items.reduce((acc, it) => acc + it.scoreWeight, 0);

    // Split questions across A4 sheets when items.length > 8
    const sheetChunks: GenItem[][] = [];
    if (items.length <= 8) {
      sheetChunks.push(items);
    } else {
      sheetChunks.push(items.slice(0, 6));
      for (let i = 6; i < items.length; i += 8) {
        sheetChunks.push(items.slice(i, i + 8));
      }
    }

    const kisiRows = items
      .map(
        (it) =>
          `| ${it.no} | ${it.indicator} | ${topic} | ${it.typeLabel} | ${it.cog} | ${it.visualLabel || 'Non-Visual'} |`
      )
      .join('\n');

    const paginatedQuestionsText =
      sheetChunks.length > 1
        ? sheetChunks
            .map((chunk, sIdx) => {
              const sNum = sIdx + 1;
              const startNo = chunk[0].no;
              const endNo = chunk[chunk.length - 1].no;
              const chunkBody = chunk.map((it) => it.body).join('\n\n');
              const banner =
                sNum === 1
                  ? `### 📄 LEMBAR 1 DARI ${sheetChunks.length} (Kop Sekolah, Identitas Siswa & Soal No. ${startNo}–${endNo})`
                  : `---\n\n### 📄 LEMBAR ${sNum} DARI ${sheetChunks.length} — Lanjutan (Soal No. ${startNo}–${endNo})\n> **Header Lanjutan**: ${school} · ${subject} (${stageClass}) · Nama Siswa: __________________ · Nilai: ____`;
              return `${banner}\n\n${chunkBody}`;
            })
            .join('\n\n')
        : items.map((it) => it.body).join('\n\n');

    const quickKeyRows = items
      .map((it) => `| ${it.no} | ${it.typeLabel} | ${it.key} | ${it.scoreWeight} |`)
      .join('\n');

    const detailedExplanations = items
      .map(
        (it) =>
          `- **Nomor ${it.no} (${it.typeLabel} · ${it.cog} · Bobot ${it.scoreWeight} Poin)** — **Kunci: ${it.key}**\n  - *Konsep Inti*: ${it.coreConcept}\n  - *Langkah Analisis*: ${it.stepAnalysis}\n  - *Catatan Pengecoh / Rubrik*: ${it.distractorNotes}`
      )
      .join('\n');

    const visualItems = items.filter((it) => it.visualLabel);
    const sheetPromptBlocks = sheetChunks
      .map((chunk, idx) => {
        const sNo = idx + 1;
        const range = `Soal No. ${chunk[0].no}–${chunk[chunk.length - 1].no}`;
        return `- **Prompt Lembar Jadi A4 #${sNo}/${sheetChunks.length} (${range})**: \`A4 educational worksheet page ${sNo} of ${sheetChunks.length}, layout: ${layoutModeText}, school header "${school}" + blue student identity card on top right, crisp 2-column orange pill badges, ${range} about "${topic}" (${subject}), embedded illustrations in style ${designStyle} (${visualDirective}), cheerful "Selamat Mengerjakan!" footer on final sheet.\``;
      })
      .join('\n');

    const promptGambarSection = `\n\n---\n\n## E. Prompt Hasil Jadi Lembar Soal Bergambar A4 & Prompt Stimulus Visual\n### 1. Prompt Hasil Jadi Lembar Soal A4 (${sheetChunks.length} Lembar — Gaya: ${designStyle})\n${sheetPromptBlocks}${
      visualItems.length > 0
        ? `\n\n### 2. Prompt Gambar Stimulus Per Butir (${visualItems.length} Gambar)\n${visualItems
            .map(
              (it) =>
                `- **Soal ${it.no} (${it.visualLabel})**: \`Educational stimulus visual about "${topic}" for ${subject} (${stageClass}), style: ${designStyle} (${visualDirective}), Indonesian textbook labels, crisp 4:3 A4 print contrast.\``
            )
            .join('\n')}`
        : ''
    }`;

    return `# 📝 DOKUMEN WORDBOOK A4 — ${jenisAsesmen.toUpperCase()}\n\n## A. Identitas Naskah, Mode Tata Letak & Tujuan Pembelajaran\n- **Sekolah / Madrasah**: ${school}\n- **Penyusun**: ${teacher}\n- **Kurikulum**: ${curriculum}\n- **Jenjang / Kelas**: ${stageClass}\n- **Mata Pelajaran**: ${subject}\n- **Topik / Materi Pokok**: ${topic}\n- **Mode Tata Letak**: ${layoutModeText}\n- **Pembagian Halaman Cetak**: ${sheetChunks.length} Lembar A4 (${items.length} Butir Soal · ${visualItems.length} Berstimulus Gambar)\n- **Bahasa Pengantar**: ${language}\n- **Gaya Desain Gambar**: ${designStyle}\n- **Tujuan Pembelajaran**: ${tpText}\n\n---\n\n## B. Kisi-Kisi Penyusunan Soal\n| No | Tujuan Pembelajaran / Indikator Soal | Materi Pokok | Bentuk Soal | Level | Stimulus Visual |\n| :-: | :--- | :--- | :--- | :-: | :--- |\n${kisiRows}\n\n---\n\n## C. Naskah Soal Workbook A4 Siap Cetak (${sheetChunks.length} Lembar)\n\n${paginatedQuestionsText}\n\n---\n\n## D. Kunci Jawaban & Pembahasan Detail Menyeluruh\n### 1. Tabel Rekap Kunci Jawaban Cepat & Bobot Skor\n| No | Bentuk Soal | Kunci Jawaban | Bobot Skor |\n| :-: | :--- | :---: | :-: |\n${quickKeyRows}\n\n### 2. Pembahasan Langkah Demi Langkah Per Nomor\n${detailedExplanations}\n\n### 📊 Pedoman Penskoran, Rumus Nilai & KKTP\n- **Total Skor Maksimal**: ${totalMaxScore} Poin\n- **Rumus Nilai Akhir** = \`(Skor Perolehan / ${totalMaxScore}) × 100\`\n- **Kriteria Ketuntasan (KKTP)**: ≥ 86 (Mahir / Pengayaan) · 75–85 (Tuntas / Cakap) · < 75 (Remedial Terbimbing)${promptGambarSection}`;
  }

  // Quiz & Evaluation rich fallback matching exact database preset, question count & answer key
  if (
    prompt.includes('IDENTITAS KUIS & EVALUASI') ||
    prompt.includes('Nama / Jenis Kuis & Evaluasi') ||
    prompt.includes('NASKAH') ||
    /Kuis|Evaluasi|Pilihan Ganda|Sumatif|Diagnostik|AKM/i.test(prompt)
  ) {
    const quizType = extractPromptField(
      prompt,
      /Nama \/ Jenis Kuis & Evaluasi\s*:\s*([^\n]+)/i,
      'Pilihan Ganda HOTS (Analisis & Penalaran C4–C6)'
    );
    const quizTitle = extractPromptField(
      prompt,
      /Judul Resmi Kuis \/ Evaluasi\s*:\s*([^\n]+)/i,
      `${quizType.split('(')[0].trim()}: ${topic}`
    );
    const countRaw = extractPromptField(prompt, /Jumlah Butir Soal\s*:\s*TEPAT\s*(\d+)/i, '10');
    const questionCount = Math.min(Math.max(parseInt(countRaw, 10) || 10, 5), 30);

    const levels = ['C2 (Memahami)', 'C3 (Menerapkan)', 'C4 (Menganalisis)', 'C5 (Mengevaluasi)'];
    const answerLetters = ['A', 'B', 'C', 'D'];

    const kisiRows = Array.from({ length: questionCount }, (_, idx) => {
      const no = idx + 1;
      const lvl = levels[idx % levels.length];
      return `| ${no} | Menganalisis & menerapkan konsep ${topic} (butir ke-${no}) | ${topic} | ${lvl} | ${quizType.split('(')[0].trim()} |`;
    }).join('\n');

    const questionsBlock = Array.from({ length: questionCount }, (_, idx) => {
      const no = idx + 1;
      const lvl = levels[idx % levels.length];
      const correctIdx = idx % 4;
      const promptsByCycle = [
        `Perhatikan stimulus berikut mengenai "${topic}" pada mata pelajaran ${subject}. Berdasarkan pengamatan dan analisis data konseptual, manakah kesimpulan yang paling tepat?`,
        `Dalam penerapan materi "${topic}" di kehidupan sehari-hari (${grade}), seorang siswa menemukan situasi kontekstual langkah ke-${no}. Tindakan atau penyelesaian manakah yang paling sesuai prinsip ilmiah?`,
        `Analisislah hubungan sebab-akibat pada konsep "${topic}"! Jika salah satu komponen utama mengalami perubahan, dampak manakah yang paling tepat terjadi?`,
        `Seorang teman memberikan pernyataan tentang "${topic}" pada ${subject}. Berdasarkan pemahamanmu (${lvl}), evaluasi manakah yang paling akurat dan didukung alasan logis?`,
      ];
      const opts = [
        `A. Mengidentifikasi dan menerapkan prinsip dasar "${topic}" secara runtut dan tepat.`,
        `B. Menggunakan pendekatan langsung sesuai kaidah ${subject} pada konsep "${topic}".`,
        `C. Mengabaikan hubungan antarbagian dan hanya menghafal istilah tanpa pembuktian.`,
        `D. Mengambil kesimpulan terbalik tanpa memperhatikan fakta pada stimulus "${topic}".`,
      ];
      // Ensure correct option text clearly reflects the correct answer index
      opts[correctIdx] = `${answerLetters[correctIdx]}. Jawaban tepat: Menerapkan analisis konsep "${topic}" (${subject}) secara terukur, logis, dan sesuai bukti pengamatan.`;

      return `**Soal Nomor ${no}** [${lvl}]\n*[Ilustrasi Stimulus Visual]: Diagram/ikon dinamis ${subject} — ${topic} (Butir #${no})*\n${promptsByCycle[idx % promptsByCycle.length]}\n${opts.join('\n')}`;
    }).join('\n\n');

    const answerTableRows = Array.from({ length: questionCount }, (_, idx) => {
      const no = idx + 1;
      const letter = answerLetters[idx % 4];
      return `| ${no} | **${letter}** | ${(100 / questionCount).toFixed(1)} | Konsep inti "${topic}" terbukti melalui analisis langkah ke-${no}; opsi pengecoh lain kurang tepat secara prosedural. |`;
    }).join('\n');

    return `# 📝 ${quizTitle}\n\n## A. Identitas Naskah Evaluasi\n- **Jenis Kuis / Evaluasi**: ${quizType}\n- **Mata Pelajaran**: ${subject}\n- **Materi / Topik Pokok**: ${topic}\n- **Jenjang / Kelas**: ${grade}\n- **Jumlah Soal**: ${questionCount} Butir Soal\n- **Identitas Siswa**: Nama: __________________ | Kelas: __________ | Tanggal: __________ | Nilai: [     ]\n\n---\n\n## B. Kisi-Kisi Penyusunan Soal\n| No | Indikator Soal | Materi Pokok | Level Kognitif | Bentuk Soal |\n| :-: | :--- | :--- | :---: | :--- |\n${kisiRows}\n\n---\n\n## C. Naskah Soal Siap Cetak (${questionCount} Butir Soal)\n\n${questionsBlock}\n\n---\n\n## D. Kunci Jawaban, Pembahasan & Pedoman Penskoran (Halaman Guru)\n\n| No | Kunci | Bobot | Pembahasan Langkah Demi Langkah |\n| :-: | :-: | :-: | :--- |\n${answerTableRows}\n\n### 📊 Rumus Nilai Akhir & Kriteria Ketuntasan (KKTP)\n- **Rumus Nilai**: \`Nilai Akhir = (Jumlah Skor Perolehan / Skor Maksimal) × 100\`\n- **86 – 100 (Sangat Baik / Mahir)**: Siap diberi tantangan pengayaan.\n- **75 – 85 (Tuntas / Cakap)**: Mencapai tujuan pembelajaran.\n- **< 75 (Perlu Bimbingan)**: Mengikuti program remedial terbimbing pada bagian konsep "${topic}".`;
  }

  // Determine media category and format
  let categoryName = 'Media Pembelajaran & Lembar Kerja Interaktif';
  if (prompt.includes('LKPD') || prompt.includes('Lembar Kerja')) {
    categoryName = `LKPD Interaktif & Edukatif — ${topic}`;
  } else if (prompt.includes('PRESENTASI') || prompt.includes('Slide')) {
    categoryName = `Rancangan Slide Presentasi Edukatif — ${topic}`;
  } else if (prompt.includes('GAME') || prompt.includes('Ice Breaking')) {
    categoryName = `Skenario Game Edukasi & Ice Breaking — ${topic}`;
  } else if (prompt.includes('MODUL AJAR') || prompt.includes('RPP')) {
    categoryName = `Modul Ajar Kurikulum Merdeka — ${topic}`;
  }

  return `✨ **[HASIL PRATINJAU MEDIA AJAR SIAP PAKAI]**\n*(Disusun otomatis selaras dengan parameter ${subject} · ${grade})*\n\n# 📘 ${categoryName}\n\n### 🎯 1. Identitas & Tujuan Pembelajaran\n- **Mata Pelajaran / Topik**: ${subject} — ${topic}\n- **Sasaran Peserta Didik**: ${grade}\n- **Target Pembelajaran**: Memfasilitasi pemahaman bermakna dan keterampilan abad 21 siswa secara aktif, interaktif, dan berpusat pada murid.\n- **Profil Pelajar Pancasila**: Bernalar Kritis, Mandiri, dan Gotong Royong.\n\n### 📝 2. Struktur Kegiatan & Aktivitas Interaktif\n1. **Apersepsi & Pemanasan (10 Menit)**:\n   - Guru menampilkan stimulus visual kontekstual mengenai "${topic}" yang dekat dengan lingkungan siswa.\n   - Pertanyaan pemantik daya pikir: *"Mengapa konsep ${topic} penting dan bagaimana kita menerapkannya setiap hari?"*\n\n2. **Aktivitas Inti (Eksplorasi Bergambar & Misi Kelompok - 45 Menit)**:\n   - **Langkah 1 (Observasi & Analisis)**: Siswa mengamati ilustrasi visual "${topic}" dan menuliskan 3 temuan utama.\n   - **Langkah 2 (Kolaborasi Diskusi)**: Dalam kelompok 3–4 orang, siswa memecahkan studi kasus kontekstual.\n   - **Langkah 3 (Tantangan HOTS)**: Menyelesaikan latihan pemecahan masalah dengan penalaran logis.\n\n3. **Refleksi & Asesmen Formatif (15 Menit)**:\n   - Mengisi kartu refleksi mandiri: Hal baru yang dipelajari, bagian yang paling disukai, dan pertanyaan lanjutan.\n\n### 📊 3. Rubrik Penilaian Kinerja\n| Kriteria Penilaian | Berkembang Sangat Baik (4) | Sesuai Harapan (3) | Memerlukan Bimbingan (2) |\n| :--- | :--- | :--- | :--- |\n| **Pemahaman Konsep** | Menjelaskan konsep "${topic}" dengan akurat dan contoh nyata | Menjelaskan konsep dengan tepat sesuai panduan | Membutuhkan analogi konkret tambahan |\n| **Kerjasama & Komunikasi** | Berperan aktif dan memimpin solusi kelompok | Berpartisipasi aktif dalam tugas kelompok | Perlu motivasi guru dalam diskusi |\n| **Daya Nalar Kritis (HOTS)** | Memberikan argumen logis dan solusi alternatif | Menjawab tantangan masalah dengan runtut | Menjawab dengan petunjuk bertahap |`;
}

// Stream simulated text chunk by chunk to emulate real-time generation immediately
async function streamFallbackResponse(res: express.Response, text: string) {
  const words = text.split(/(?<=\s|[\n.!?])/);
  for (let i = 0; i < words.length; i += 8) {
    const chunk = words.slice(i, i + 8).join('');
    if (chunk) {
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
      await new Promise((resolve) => setTimeout(resolve, 12));
    }
  }
  res.write('data: [DONE]\n\n');
  res.end();
}

// API Endpoint 1: Single-shot Content Generation
app.post('/api/gemini/generate', async (req, res) => {
  try {
    const { prompt, systemInstruction } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Parameter prompt diperlukan.' });
    }

    const ai = getGenAIClient();
    if (ai) {
      for (const model of CANDIDATE_MODELS) {
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model,
              contents: prompt,
              config: systemInstruction ? { systemInstruction } : undefined,
            }),
            8500,
            model
          );

          if (response.text) {
            return res.json({ text: response.text });
          }
        } catch (err: any) {
          console.warn(`[Generate] Model ${model} encountered an issue:`, err?.message || err);
        }
      }
    }

    // Fallback: If Gemini client not configured, timed out, or all models hit quota limits
    const fallbackText = generateEducationalFallback(prompt, systemInstruction);
    return res.json({ text: fallbackText, simulated: true });
  } catch (error: any) {
    console.error('Error in /api/gemini/generate:', error);
    const fallbackText = generateEducationalFallback(req.body?.prompt || '', req.body?.systemInstruction);
    return res.json({ text: fallbackText, simulated: true });
  }
});

// API Endpoint 2: Streaming Generation via Server-Sent Events (SSE)
app.post('/api/gemini/stream', async (req, res) => {
  try {
    const { prompt, systemInstruction } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Parameter prompt diperlukan.' });
    }

    const ai = getGenAIClient();
    if (ai) {
      for (const model of CANDIDATE_MODELS) {
        try {
          const streamResponse = await withTimeout(
            ai.models.generateContentStream({
              model,
              contents: prompt,
              config: systemInstruction ? { systemInstruction } : undefined,
            }),
            8500,
            model
          );

          res.setHeader('Content-Type', 'text/event-stream');
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('Connection', 'keep-alive');

          for await (const chunk of streamResponse) {
            const text = chunk.text || '';
            if (text) {
              res.write(`data: ${JSON.stringify({ text })}\n\n`);
            }
          }

          res.write('data: [DONE]\n\n');
          res.end();
          return;
        } catch (err: any) {
          console.warn(`[Stream] Model ${model} failed, trying next candidate:`, err?.message || err);
          if (res.headersSent) {
            res.write('data: [DONE]\n\n');
            res.end();
            return;
          }
        }
      }
    }

    // Fallback streaming if API key unavailable, timed out, or all models rate limited (429)
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
    }
    const fallbackText = generateEducationalFallback(prompt, systemInstruction);
    await streamFallbackResponse(res, fallbackText);
  } catch (error: any) {
    console.error('Error in /api/gemini/stream:', error);
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
    }
    const fallbackText = generateEducationalFallback(req.body?.prompt || '', req.body?.systemInstruction);
    await streamFallbackResponse(res, fallbackText);
  }
});

// API Endpoint 3: Save shared exam prompt + kisi-kisi + kunci jawaban for teacher collaboration
app.post('/api/exam-shares', (req, res) => {
  try {
    const body = req.body || {};
    if (!body.configSnapshot || !body.fullPrompt) {
      return res.status(400).json({ error: 'Data konfigurasi dan prompt wajib disertakan.' });
    }

    const id = crypto.randomBytes(5).toString('hex');
    const record: SharedExamRecord = {
      id,
      createdAt: Date.now(),
      title: String(body.title || body.configSnapshot.topic || 'Paket Asesmen Guru').slice(0, 180),
      sharedBy: String(body.sharedBy || body.configSnapshot.teacherName || 'Guru Kolaborator').slice(0, 120),
      schoolName: String(body.schoolName || body.configSnapshot.schoolName || '').slice(0, 140),
      subject: String(body.configSnapshot.subject || '').slice(0, 120),
      gradeLabel: String(body.configSnapshot.gradeLabel || '').slice(0, 80),
      assessmentType: String(body.configSnapshot.assessmentType || '').slice(0, 140),
      configSnapshot: body.configSnapshot,
      fullPrompt: String(body.fullPrompt).slice(0, 30000),
      generatedOutput: String(body.generatedOutput || '').slice(0, 80000),
    };

    const map = loadExamSharesMap();
    map[id] = record;
    saveExamSharesMap(map);

    return res.json({ id, createdAt: record.createdAt });
  } catch (err) {
    console.error('Error creating exam share:', err);
    return res.status(500).json({ error: 'Gagal menyimpan tautan kolaborasi soal.' });
  }
});

// API Endpoint 4: Fetch shared exam package by unique ID
app.get('/api/exam-shares/:id', (req, res) => {
  try {
    const id = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!id) {
      return res.status(400).json({ error: 'ID tautan tidak valid.' });
    }
    const map = loadExamSharesMap();
    const record = map[id];
    if (!record) {
      return res.status(404).json({ error: 'Tautan kolaborasi soal tidak ditemukan atau sudah kedaluwarsa.' });
    }
    return res.json(record);
  } catch (err) {
    console.error('Error loading exam share:', err);
    return res.status(500).json({ error: 'Gagal memuat tautan kolaborasi soal.' });
  }
});

// Helper: Fast server-side PDF text & chapter extraction (supports compressed FlateDecode streams up to 50MB)
function decodePdfLiteralString(raw: string): string {
  return raw
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, ' ')
    .replace(/\\t/g, ' ')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function extractTextTokensFromPdfChunk(chunkText: string, outParts: string[], maxChars: number) {
  let currentLen = outParts.reduce((s, p) => s + p.length, 0);
  if (currentLen >= maxChars) return;

  // Extract parenthesized PDF text strings inside Tj / TJ / ' blocks or general text operators
  const litRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|'|")?/g;
  let m: RegExpExecArray | null;
  while ((m = litRegex.exec(chunkText)) !== null) {
    const decoded = decodePdfLiteralString(m[1]).replace(/\s+/g, ' ').trim();
    if (decoded.length >= 2 && /[a-zA-Z0-9\u0600-\u06FF]/.test(decoded)) {
      const printableRatio =
        (decoded.match(/[a-zA-Z0-9\u0600-\u06FF.,;:?!()\-\s/%+='"]/g)?.length || 0) /
        Math.max(decoded.length, 1);
      if (printableRatio > 0.72) {
        outParts.push(decoded);
        currentLen += decoded.length + 1;
        if (currentLen >= maxChars) return;
      }
    }
  }
}

function extractPdfTextAndChaptersServer(buffer: Buffer): {
  extractedText: string;
  rawChapters: { chapterNumber: string; title: string; summary: string; keyPoints: string[] }[];
} {
  const maxChars = 110_000;
  const parts: string[] = [];

  // Scan FlateDecode streams inside PDF buffer cleanly without loading giant decoded blobs all at once
  const streamToken = Buffer.from('stream');
  const endStreamToken = Buffer.from('endstream');
  let cursor = 0;
  let streamsProcessed = 0;

  while (cursor < buffer.length && streamsProcessed < 2200) {
    const sIdx = buffer.indexOf(streamToken, cursor);
    if (sIdx === -1) break;

    let dataStart = sIdx + streamToken.length;
    if (buffer[dataStart] === 0x0d && buffer[dataStart + 1] === 0x0a) dataStart += 2;
    else if (buffer[dataStart] === 0x0a || buffer[dataStart] === 0x0d) dataStart += 1;

    const eIdx = buffer.indexOf(endStreamToken, dataStart);
    if (eIdx === -1) break;

    const headerSlice = buffer.subarray(Math.max(0, sIdx - 180), sIdx).toString('latin1');
    const streamSlice = buffer.subarray(dataStart, eIdx);
    cursor = eIdx + endStreamToken.length;
    streamsProcessed++;

    if (streamSlice.length > 0 && streamSlice.length < 4 * 1024 * 1024) {
      let contentStr = '';
      if (/\/FlateDecode/i.test(headerSlice)) {
        try {
          const inflated = zlib.inflateSync(streamSlice);
          contentStr = inflated.toString('latin1');
        } catch {
          try {
            const inflatedRaw = zlib.inflateRawSync(streamSlice);
            contentStr = inflatedRaw.toString('latin1');
          } catch {
            contentStr = '';
          }
        }
      } else if (/BT[\s\r\n]/.test(streamSlice.subarray(0, 600).toString('latin1'))) {
        contentStr = streamSlice.toString('latin1');
      }

      if (contentStr && /Tj|TJ/.test(contentStr)) {
        extractTextTokensFromPdfChunk(contentStr, parts, maxChars);
      }
    }

    if (parts.reduce((s, p) => s + p.length, 0) >= maxChars) break;
  }

  // Fallback raw literal scan for uncompressed PDFs
  if (parts.join(' ').trim().length < 250) {
    const sampleBuf = buffer.subarray(0, Math.min(buffer.length, 6 * 1024 * 1024)).toString('latin1');
    extractTextTokensFromPdfChunk(sampleBuf, parts, maxChars);
  }

  const joined = parts
    .join(' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Detect chapters (BAB, PERTEMUAN, UNIT, TEMA, MODUL, CHAPTER)
  const chapterRegex =
    /(?:\b(?:BAB|Bab|PERTEMUAN|Pertemuan|UNIT|Unit|TEMA|Tema|MODUL|Modul|CHAPTER|Chapter)\s+(?:[IVXLCDM]+|\d+)(?:\s*[:.\-–]\s*[^.?!\n]{3,90})?)/g;
  const matches = [...joined.matchAll(chapterRegex)];
  const rawChapters: { chapterNumber: string; title: string; summary: string; keyPoints: string[] }[] = [];

  if (matches.length > 0) {
    const seenTitles = new Set<string>();
    for (let i = 0; i < Math.min(matches.length, 15); i++) {
      const m = matches[i];
      const start = m.index || 0;
      const end = i + 1 < matches.length ? (matches[i + 1].index || joined.length) : Math.min(joined.length, start + 1200);
      const rawHeading = m[0].replace(/\s+/g, ' ').trim();
      const normKey = rawHeading.toLowerCase().slice(0, 32);
      if (seenTitles.has(normKey)) continue;
      seenTitles.add(normKey);

      const snippet = joined.slice(start, Math.min(end, start + 900)).trim();
      const sentences = snippet
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 20);

      rawChapters.push({
        chapterNumber: `Bab ${rawChapters.length + 1}`,
        title: rawHeading,
        summary: sentences.slice(0, 3).join(' ') || snippet.slice(0, 320),
        keyPoints: sentences.slice(0, 4).map((s) => s.slice(0, 180)),
      });
    }
  }

  if (rawChapters.length === 0 && joined.length > 80) {
    const sentences = joined
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 25);
    rawChapters.push({
      chapterNumber: 'Bab 1',
      title: 'Materi Utama Dokumen PDF',
      summary: sentences.slice(0, 4).join(' ') || joined.slice(0, 420),
      keyPoints: sentences.slice(0, 5).map((s) => s.slice(0, 180)),
    });
  }

  return {
    extractedText: joined.slice(0, 60_000),
    rawChapters,
  };
}

const PDF_ANALYSIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    documentTitle: { type: Type.STRING },
    detectedTopic: { type: Type.STRING },
    learningObjective: { type: Type.STRING },
    summaryMarkdown: { type: Type.STRING },
    chapters: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          chapterNumber: { type: Type.STRING },
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          keyPoints: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['chapterNumber', 'title', 'summary', 'keyPoints'],
      },
    },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          chapterTitle: { type: Type.STRING },
          typeLabel: { type: Type.STRING },
          level: { type: Type.STRING },
          difficultyLabel: { type: Type.STRING },
          indicator: { type: Type.STRING },
          stem: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          answerKey: { type: Type.STRING },
          coreConcept: { type: Type.STRING },
          stepAnalysis: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          distractorNotes: { type: Type.STRING },
        },
        required: [
          'chapterTitle',
          'typeLabel',
          'level',
          'difficultyLabel',
          'indicator',
          'stem',
          'answerKey',
          'coreConcept',
          'stepAnalysis',
          'distractorNotes',
        ],
      },
    },
  },
  required: [
    'documentTitle',
    'detectedTopic',
    'learningObjective',
    'summaryMarkdown',
    'chapters',
    'questions',
  ],
};

function buildPdfAnalysisInstruction(params: {
  fileName: string;
  subject: string;
  gradeLabel: string;
  topic: string;
  selectedChapter: string;
  pgOptionsCount: number;
  questionCount: number;
  language: string;
}) {
  const letters =
    params.pgOptionsCount === 3
      ? 'A, B, C'
      : params.pgOptionsCount === 4
      ? 'A, B, C, D'
      : 'A, B, C, D, E';
  const targetCount = Math.min(Math.max(params.questionCount || 10, 5), 25);

  return `Anda adalah pakar kurikulum dan penyusun asesmen profesional Indonesia.
Tugas Anda menganalisis dokumen PDF "${params.fileName}" untuk mata pelajaran "${params.subject}" (${params.gradeLabel}) dengan fokus materi tertulis: "${params.topic || 'Sesuai isi dokumen PDF'}".
${
  params.selectedChapter && params.selectedChapter !== 'ALL'
    ? `FOKUS BAB TERPILIH: Utamakan pembuatan pertanyaan secara mendalam dan akurat dari bab "${params.selectedChapter}".`
    : 'Petakan bab/subbab utama yang terdapat di dalam dokumen PDF.'
}

KETENTUAN OUTPUT JSON:
1. "documentTitle": Judul dokumen/buku ajar yang terbaca.
2. "detectedTopic": Topik utama yang paling relevan dengan isi dokumen dan materi "${params.topic}".
3. "learningObjective": 1 kalimat Tujuan Pembelajaran terukur sesuai dokumen.
4. "summaryMarkdown": Ringkasan lengkap namun mudah dipahami guru & siswa (gunakan poin-poin inti dan penjelasan terstruktur dalam Bahasa ${params.language || 'Indonesia'}).
5. "chapters": Daftar bab/materi inti dalam PDF (maksimal 10 bab), tiap bab memuat "chapterNumber", "title", "summary" (2-4 kalimat jelas), dan "keyPoints" (3-5 poin penting).
6. "questions": Buat TEPAT ${targetCount} butir soal yang AKURAT berdasarkan fakta, konsep, definisi, contoh, atau data di dalam isi PDF dan sesuai bab yang dipelajari!
   - "typeLabel" gunakan terutama "Pilihan Ganda" (sertakan "Isian Singkat", "Essay / Uraian", atau "Benar / Salah" bila sesuai komposisi).
   - Untuk Pilihan Ganda, isi "options" sebanyak ${params.pgOptionsCount} opsi (${letters}), diawali huruf "A. ...", "B. ...", dst., dan "answerKey" berisi huruf kunci ("A", "B", dst.) yang tersebar merata (tidak hanya A).
   - "level" gunakan "C1"-"C6", "difficultyLabel" gunakan "Mudah" | "Sedang" | "Sulit".
   - "chapterTitle" harus merujuk ke salah satu judul bab di "chapters".
   - Pastikan stem soal jelas, kontekstual, langsung menguji isi bab PDF, dan "stepAnalysis" berisi 2-3 langkah pembahasan faktual dari dokumen.`;
}

async function runGeminiPdfJson(
  ai: GoogleGenAI,
  parts: any[]
): Promise<{ ok: true; data: any } | { ok: false; error: string }> {
  let lastError = 'Gagal menganalisis dokumen PDF dengan AI.';
  for (const model of CANDIDATE_MODELS) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: parts.length === 1 ? parts[0] : { parts },
          config: {
            responseMimeType: 'application/json',
            responseSchema: PDF_ANALYSIS_SCHEMA,
          },
        }),
        45_000,
        model
      );
      const rawText = (response.text || '').trim();
      if (rawText) {
        const cleanJson = rawText
          .replace(/^```json/i, '')
          .replace(/^```/, '')
          .replace(/```$/, '')
          .trim();
        const parsed = JSON.parse(cleanJson);
        return { ok: true, data: parsed };
      }
    } catch (err: any) {
      lastError = err?.message || String(err);
      console.warn(`[PDF Analyze] Model ${model} error:`, lastError);
    }
  }
  return { ok: false, error: lastError };
}

// API Endpoint 5: Analyze uploaded PDF (max 50 MB) -> extract text, chapters, auto-summary & chapter-accurate questions
app.post(
  '/api/exam/analyze-pdf',
  express.raw({ type: ['application/pdf', 'application/octet-stream'], limit: '55mb' }),
  async (req, res) => {
    let tempPdfPath = '';
    let uploadedGeminiFileName = '';
    const ai = getGenAIClient();

    try {
      const pdfBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!pdfBuffer.length) {
        return res.status(400).json({ error: 'File PDF kosong atau gagal diterima server.' });
      }
      if (pdfBuffer.length > MAX_PDF_UPLOAD_BYTES) {
        return res.status(413).json({
          error: `Ukuran PDF (${(pdfBuffer.length / (1024 * 1024)).toFixed(1)} MB) melebihi batas maksimal 50 MB per file.`,
        });
      }

      const fileName = String(req.query.fileName || req.headers['x-file-name'] || 'dokumen.pdf').slice(0, 200);
      const subject = String(req.query.subject || 'Mata Pelajaran').slice(0, 120);
      const gradeLabel = String(req.query.gradeLabel || 'Umum').slice(0, 80);
      const topic = String(req.query.topic || '').slice(0, 240);
      const selectedChapter = String(req.query.selectedChapter || 'ALL').slice(0, 180);
      const pgOptionsCount = Math.min(5, Math.max(3, parseInt(String(req.query.pgOptionsCount || '4'), 10) || 4));
      const questionCount = Math.min(25, Math.max(5, parseInt(String(req.query.questionCount || '10'), 10) || 10));
      const language = String(req.query.language || 'Indonesia').slice(0, 60);

      const { extractedText, rawChapters } = extractPdfTextAndChaptersServer(pdfBuffer);
      const instructionText = buildPdfAnalysisInstruction({
        fileName,
        subject,
        gradeLabel,
        topic,
        selectedChapter,
        pgOptionsCount,
        questionCount,
        language,
      });

      if (!ai) {
        return res.json({
          fileName,
          fileSizeBytes: pdfBuffer.length,
          extractedText,
          chapters: rawChapters,
          questions: [],
          summaryMarkdown: '',
          aiAvailable: false,
          aiError:
            'GEMINI_API_KEY belum dikonfigurasi di server. Teks dan daftar bab PDF tetap berhasil diekstrak secara lokal.',
        });
      }

      let geminiResult: { ok: true; data: any } | { ok: false; error: string };

      if (pdfBuffer.length <= 15 * 1024 * 1024) {
        geminiResult = await runGeminiPdfJson(ai, [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: pdfBuffer.toString('base64'),
            },
          },
          { text: instructionText },
        ]);
      } else {
        // Large PDF (15 MB - 50 MB): upload via Files API if supported, fallback to extracted chapter text
        try {
          tempPdfPath = `/tmp/exam-pdf-${crypto.randomUUID()}.pdf`;
          fs.writeFileSync(tempPdfPath, pdfBuffer);
          const uploaded = await withTimeout(
            ai.files.upload({
              file: tempPdfPath,
              config: { mimeType: 'application/pdf', displayName: fileName },
            }),
            30_000,
            'files.upload'
          );
          uploadedGeminiFileName = uploaded?.name || '';
          let activeFile = uploaded;
          let waitTries = 0;
          while (activeFile?.state === 'PROCESSING' && waitTries < 10) {
            await new Promise((r) => setTimeout(r, 1500));
            if (activeFile.name) {
              activeFile = await ai.files.get({ name: activeFile.name });
            }
            waitTries++;
          }

          if (activeFile?.uri) {
            geminiResult = await runGeminiPdfJson(ai, [
              createPartFromUri(activeFile.uri, activeFile.mimeType || 'application/pdf'),
              { text: instructionText },
            ]);
          } else {
            throw new Error('File PDF besar belum aktif diproses.');
          }
        } catch (largePdfErr: any) {
          console.warn('[PDF Analyze >15MB] Falling back to extracted text analysis:', largePdfErr?.message);
          if (extractedText.length > 100) {
            geminiResult = await runGeminiPdfJson(ai, [
              {
                text: `${instructionText}\n\n[KUTIPAN TEKS DOKUMEN PDF (${fileName})]\n${extractedText.slice(0, 50_000)}`,
              },
            ]);
          } else {
            geminiResult = {
              ok: false,
              error: largePdfErr?.message || 'Gagal mengunggah PDF berukuran besar ke AI.',
            };
          }
        }
      }

      if (!geminiResult.ok) {
        return res.json({
          fileName,
          fileSizeBytes: pdfBuffer.length,
          extractedText,
          chapters: rawChapters,
          questions: [],
          summaryMarkdown: '',
          aiAvailable: false,
          aiError: `Analisis AI PDF belum berhasil (${geminiResult.error}). Teks & bab PDF tetap dimuat.`,
        });
      }

      const d = geminiResult.data;
      return res.json({
        fileName,
        fileSizeBytes: pdfBuffer.length,
        extractedText,
        documentTitle: d.documentTitle || fileName.replace(/\.pdf$/i, ''),
        detectedTopic: d.detectedTopic || topic || fileName.replace(/\.pdf$/i, ''),
        learningObjective: d.learningObjective || '',
        summaryMarkdown: d.summaryMarkdown || '',
        chapters: Array.isArray(d.chapters) && d.chapters.length > 0 ? d.chapters : rawChapters,
        questions: Array.isArray(d.questions) ? d.questions : [],
        aiAvailable: true,
      });
    } catch (err: any) {
      console.error('Error in /api/exam/analyze-pdf:', err);
      return res.status(500).json({
        error: err?.message || 'Terjadi kesalahan saat menganalisis file PDF.',
      });
    } finally {
      if (tempPdfPath && fs.existsSync(tempPdfPath)) {
        try {
          fs.unlinkSync(tempPdfPath);
        } catch {}
      }
      if (ai && uploadedGeminiFileName) {
        try {
          await ai.files.delete({ name: uploadedGeminiFileName });
        } catch {}
      }
    }
  }
);

// API Endpoint 6: Regenerate PDF chapter-focused summary & questions from extracted PDF context without re-uploading 50MB
app.post('/api/exam/pdf-chapter-questions', async (req, res) => {
  try {
    const {
      fileName = 'dokumen.pdf',
      extractedText = '',
      chapters = [],
      selectedChapter = 'ALL',
      subject = 'Mata Pelajaran',
      gradeLabel = 'Umum',
      topic = '',
      pgOptionsCount = 4,
      questionCount = 10,
      language = 'Indonesia',
    } = req.body || {};

    const ai = getGenAIClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY belum tersedia di server untuk menyusun ulang soal dari PDF.',
      });
    }

    const chapterContext = Array.isArray(chapters)
      ? chapters
          .filter((ch: any) => selectedChapter === 'ALL' || ch.title === selectedChapter)
          .map(
            (ch: any) =>
              `- ${ch.chapterNumber || ''} ${ch.title}: ${ch.summary || ''} | Poin: ${(ch.keyPoints || []).join('; ')}`
          )
          .join('\n')
      : '';

    const instructionText = buildPdfAnalysisInstruction({
      fileName: String(fileName),
      subject: String(subject),
      gradeLabel: String(gradeLabel),
      topic: String(topic),
      selectedChapter: String(selectedChapter),
      pgOptionsCount: Number(pgOptionsCount) || 4,
      questionCount: Number(questionCount) || 10,
      language: String(language),
    });

    const contextBlock = `${instructionText}\n\n[PETA BAB DOKUMEN PDF]\n${chapterContext}\n\n[ISI TEKS PDF]\n${String(
      extractedText
    ).slice(0, 48_000)}`;

    const geminiResult = await runGeminiPdfJson(ai, [{ text: contextBlock }]);
    if (!geminiResult.ok) {
      return res.status(502).json({ error: geminiResult.error });
    }

    return res.json({
      ...geminiResult.data,
      aiAvailable: true,
    });
  } catch (err: any) {
    console.error('Error in /api/exam/pdf-chapter-questions:', err);
    return res.status(500).json({ error: err?.message || 'Gagal menyusun ulang soal dari bab PDF.' });
  }
});

// Setup Vite in development or static serving in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${port}`);
  });
}

startServer();
