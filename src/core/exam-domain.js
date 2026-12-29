/** @typedef {import("./validate.js").ExamQuestion} ExamQuestion */
/** @typedef {import("./validate.js").ExamResultRecord} ExamResultRecord */
/** @typedef {import("./validate.js").UserRecord} UserRecord */

/**
 * @typedef {{
 *   nis: string,
 *   nama: string,
 *   benar: number,
 *   salah: number,
 *   kosong: number,
 *   skor: number
 * }} AdminSummaryRow
 */

/**
 * Mengambil huruf pilihan (A-E) dari teks opsi seperti "A. Rp18.000".
 * @param {string} optionText
 * @returns {string}
 */
export function extractOptionLetter(optionText) {
  const trimmed = optionText.trim();
  return trimmed.length > 0 ? trimmed.charAt(0).toUpperCase() : "";
}

/**
 * Memformat detik menjadi "MM:SS" yang selalu tidak negatif.
 * @param {number} totalSeconds
 * @returns {string}
 */
export function formatTimer(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return `${mm}:${ss}`;
}

/**
 * Menghitung jumlah soal yang sudah dijawab.
 * @param {readonly ExamQuestion[]} questions
 * @param {Readonly<Record<string, string>>} answers
 * @returns {number}
 */
export function countAnswered(questions, answers) {
  let count = 0;
  for (const question of questions) {
    const val = answers[question.id];
    if (typeof val === "string" && val.length > 0) {
      count += 1;
    }
  }
  return count;
}

/**
 * Menghitung hasil penilaian akhir (benar, salah, kosong, skor skala 0-1000).
 * @param {readonly ExamQuestion[]} questions
 * @param {Readonly<Record<string, string>>} answers
 * @param {string} nis
 * @param {string} isoTimestamp
 * @returns {ExamResultRecord}
 */
export function gradeExam(questions, answers, nis, isoTimestamp) {
  let benar = 0;
  let salah = 0;
  let kosong = 0;

  for (const question of questions) {
    const chosen = answers[question.id];
    if (!chosen) {
      kosong += 1;
    } else if (chosen === question.kunci) {
      benar += 1;
    } else {
      salah += 1;
    }
  }

  const total = questions.length;
  const skor = total > 0 ? Math.round((benar / total) * 1000) : 0;

  return {
    nis,
    benar,
    salah,
    kosong,
    skor,
    waktu_pengumpulan: isoTimestamp,
  };
}

/**
 * Menggabungkan data hasil ujian dengan kamus nama siswa untuk tabel admin, urut berdasarkan NIS.
 * @param {readonly ExamResultRecord[]} results
 * @param {readonly UserRecord[]} users
 * @returns {AdminSummaryRow[]}
 */
export function buildAdminRows(results, users) {
  /** @type {Map<string, string>} */
  const nameMap = new Map();
  for (const user of users) {
    nameMap.set(user.nis, user.nama);
  }

  const rows = results.map((res) => ({
    nis: res.nis,
    nama: nameMap.get(res.nis) ?? "Tidak Diketahui",
    benar: res.benar,
    salah: res.salah,
    kosong: res.kosong,
    skor: res.skor,
  }));

  rows.sort((a, b) => a.nis.localeCompare(b.nis, "id"));
  return rows;
}

/**
 * Menjaga satu sel CSV terhadap tanda kutip dan rumus spreadsheet.
 * @param {string | number} rawValue
 * @returns {string}
 */
function escapeCsvCell(rawValue) {
  const text = String(rawValue).trim().replaceAll('"', '""');
  return `"${text}"`;
}

/**
 * Menghasilkan teks CSV rekap nilai dari baris dashboard admin.
 * @param {readonly AdminSummaryRow[]} rows
 * @returns {string}
 */
export function buildAdminCsv(rows) {
  const header = ["NIS", "Nama", "Benar", "Salah", "Kosong", "Skor"].map(escapeCsvCell).join(",");
  const lines = [header];
  for (const row of rows) {
    lines.push(
      [row.nis, row.nama, row.benar, row.salah, row.kosong, row.skor].map(escapeCsvCell).join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}

/**
 * Memastikan indeks soal selalu berada dalam rentang valid.
 * @param {number} index
 * @param {number} total
 * @returns {number}
 */
export function clampQuestionIndex(index, total) {
  if (total <= 0) return 0;
  if (!Number.isInteger(index) || index < 0) return 0;
  if (index >= total) return total - 1;
  return index;
}
