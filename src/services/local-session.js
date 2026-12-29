import { buildStorageKeys } from "../core/exam-config.js";
import { sanitizeAnswerMap, sanitizeDoubtMap } from "../core/validate.js";

/**
 * @typedef {{
 *   nis: string,
 *   answers: Record<string, string>,
 *   doubts: Record<number, boolean>,
 *   currentIndex: number,
 *   remainingSeconds: number
 * }} StoredExamSession
 */

/**
 * Memuat sesi ujian yang belum selesai dari localStorage dengan proteksi JSON korup.
 * @param {string} suffix
 * @param {number} defaultDuration
 * @returns {StoredExamSession | null}
 */
export function loadExamSession(suffix, defaultDuration) {
  const keys = buildStorageKeys(suffix);
  try {
    const nis = localStorage.getItem(keys.nis)?.trim() ?? "";
    const rawTime = localStorage.getItem(keys.remainingSeconds);
    if (!nis || rawTime === null) return null;

    const parsedTime = Number.parseInt(rawTime, 10);
    const remainingSeconds =
      Number.isFinite(parsedTime) && parsedTime > 0 ? parsedTime : defaultDuration;

    const rawAnswers = localStorage.getItem(keys.answers);
    const rawDoubts = localStorage.getItem(keys.doubts);
    const rawIndex = Number.parseInt(localStorage.getItem(keys.currentIndex) ?? "0", 10);

    return {
      nis,
      answers: rawAnswers ? sanitizeAnswerMap(JSON.parse(rawAnswers)) : {},
      doubts: rawDoubts ? sanitizeDoubtMap(JSON.parse(rawDoubts)) : {},
      currentIndex: Number.isInteger(rawIndex) && rawIndex >= 0 ? rawIndex : 0,
      remainingSeconds,
    };
  } catch {
    return null;
  }
}

/**
 * Menyimpan progres ujian aktif ke localStorage agar aman saat refresh.
 * @param {string} suffix
 * @param {StoredExamSession} session
 */
export function saveExamSession(suffix, session) {
  const keys = buildStorageKeys(suffix);
  try {
    localStorage.setItem(keys.nis, session.nis);
    localStorage.setItem(keys.answers, JSON.stringify(session.answers));
    localStorage.setItem(keys.doubts, JSON.stringify(session.doubts));
    localStorage.setItem(keys.currentIndex, String(session.currentIndex));
    localStorage.setItem(keys.remainingSeconds, String(session.remainingSeconds));
  } catch {
    // Abaikan jika localStorage tidak tersedia.
  }
}

/**
 * Menghapus seluruh jejak sesi ujian setelah pengumpulan selesai.
 * @param {string} suffix
 */
export function clearExamSession(suffix) {
  const keys = buildStorageKeys(suffix);
  try {
    localStorage.removeItem(keys.nis);
    localStorage.removeItem(keys.answers);
    localStorage.removeItem(keys.doubts);
    localStorage.removeItem(keys.currentIndex);
    localStorage.removeItem(keys.remainingSeconds);
  } catch {
    // Abaikan jika localStorage tidak tersedia.
  }
}
