/**
 * @typedef {{
 *   id: string,
 *   pertanyaan: string,
 *   gambar: string,
 *   opsi: string[],
 *   kunci: string
 * }} ExamQuestion
 * @typedef {{
 *   nis: string,
 *   nama: string,
 *   tanggal_lahir: string,
 *   role: "admin" | "siswa"
 * }} UserRecord
 * @typedef {{
 *   nis: string,
 *   benar: number,
 *   salah: number,
 *   kosong: number,
 *   skor: number,
 *   waktu_pengumpulan: string
 * }} ExamResultRecord
 */

/**
 * Mengambil array string opsi yang valid dari data mentah.
 * @param {unknown} rawOpsi
 * @returns {string[]}
 */
function parseOptionList(rawOpsi) {
  if (!Array.isArray(rawOpsi)) return [];
  /** @type {string[]} */
  const opsi = [];
  for (const entry of rawOpsi) {
    if (typeof entry === "string" && entry.trim()) opsi.push(entry.trim());
  }
  return opsi;
}

/**
 * Memvalidasi satu item soal ujian dari JSON mentah.
 * @param {unknown} raw
 * @returns {ExamQuestion | null}
 */
function parseQuestion(raw) {
  if (!raw || typeof raw !== "object") return null;
  const item = /** @type {Record<string, unknown>} */ (raw);
  const id = typeof item.id === "string" ? item.id.trim() : "";
  const pertanyaan = typeof item.pertanyaan === "string" ? item.pertanyaan.trim() : "";
  const kunci = typeof item.kunci === "string" ? item.kunci.trim().toUpperCase() : "";
  const gambar = typeof item.gambar === "string" ? item.gambar.trim() : "";
  const opsi = parseOptionList(item.opsi);
  if (!id || !pertanyaan || !kunci || opsi.length < 2) return null;
  return { id, pertanyaan, gambar, opsi, kunci };
}

/**
 * Memvalidasi daftar soal ujian dari sumber JSON eksternal.
 * @param {unknown} rawList
 * @returns {ExamQuestion[]}
 */
export function sanitizeQuestions(rawList) {
  if (!Array.isArray(rawList)) return [];
  /** @type {ExamQuestion[]} */
  const clean = [];
  for (const raw of rawList) {
    const parsed = parseQuestion(raw);
    if (parsed) clean.push(parsed);
  }
  return clean;
}

/**
 * Memvalidasi satu baris akun siswa/admin dari JSON atau Firestore.
 * @param {unknown} raw
 * @returns {UserRecord | null}
 */
export function sanitizeUser(raw) {
  if (!raw || typeof raw !== "object") return null;
  const item = /** @type {Record<string, unknown>} */ (raw);
  const nis = typeof item.nis === "string" ? item.nis.trim() : String(item.nis ?? "").trim();
  const nama = typeof item.nama === "string" ? item.nama.trim() : "";
  const tanggalLahir =
    typeof item.tanggal_lahir === "string"
      ? item.tanggal_lahir.trim()
      : String(item.tanggal_lahir ?? "").trim();
  const role = item.role === "admin" ? "admin" : "siswa";
  if (!nis || !tanggalLahir) return null;
  return { nis, nama: nama || "Tanpa Nama", tanggal_lahir: tanggalLahir, role };
}

/**
 * Memvalidasi daftar data siswa untuk impor massal.
 * @param {unknown} rawList
 * @returns {UserRecord[]}
 */
export function sanitizeUsers(rawList) {
  if (!Array.isArray(rawList)) return [];
  /** @type {UserRecord[]} */
  const clean = [];
  for (const raw of rawList) {
    const parsed = sanitizeUser(raw);
    if (parsed) clean.push(parsed);
  }
  return clean;
}

/**
 * Memvalidasi objek jawaban tersimpan di localStorage agar kebal JSON korup.
 * @param {unknown} raw
 * @returns {Record<string, string>}
 */
export function sanitizeAnswerMap(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  /** @type {Record<string, string>} */
  const clean = {};
  for (const [key, val] of Object.entries(raw)) {
    if (typeof val === "string" && val.trim()) {
      clean[key] = val.trim().toUpperCase();
    }
  }
  return clean;
}

/**
 * Memvalidasi peta tanda ragu-ragu dari localStorage.
 * @param {unknown} raw
 * @returns {Record<number, boolean>}
 */
export function sanitizeDoubtMap(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  /** @type {Record<number, boolean>} */
  const clean = {};
  for (const [key, val] of Object.entries(raw)) {
    const idx = Number(key);
    if (Number.isInteger(idx) && idx >= 0 && Boolean(val)) {
      clean[idx] = true;
    }
  }
  return clean;
}

/**
 * Memvalidasi satu rekap hasil ujian dari Firestore/lokal.
 * @param {unknown} raw
 * @param {string} [fallbackId]
 * @returns {ExamResultRecord | null}
 */
export function sanitizeResultRecord(raw, fallbackId = "") {
  if (!raw || typeof raw !== "object") return null;
  const item = /** @type {Record<string, unknown>} */ (raw);
  const nis = typeof item.nis === "string" && item.nis.trim() ? item.nis.trim() : fallbackId;
  if (!nis) return null;
  const benar = Number.isFinite(Number(item.benar))
    ? Math.max(0, Math.round(Number(item.benar)))
    : 0;
  const salah = Number.isFinite(Number(item.salah))
    ? Math.max(0, Math.round(Number(item.salah)))
    : 0;
  const kosong = Number.isFinite(Number(item.kosong))
    ? Math.max(0, Math.round(Number(item.kosong)))
    : 0;
  const skor = Number.isFinite(Number(item.skor)) ? Math.max(0, Math.round(Number(item.skor))) : 0;
  const waktu = typeof item.waktu_pengumpulan === "string" ? item.waktu_pengumpulan : "";
  return { nis, benar, salah, kosong, skor, waktu_pengumpulan: waktu };
}
