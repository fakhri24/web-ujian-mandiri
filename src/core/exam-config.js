/**
 * @typedef {"pm" | "pk"} ExamVariant
 * @typedef {{
 *   variant: ExamVariant,
 *   title: string,
 *   loginTitle: string,
 *   resultSubtitle: string,
 *   durationSeconds: number,
 *   questionsPath: string,
 *   studentsPath: string,
 *   pembahasanPath: string,
 *   resultsCollection: string,
 *   storageSuffix: string,
 *   csvFilename: string
 * }} ExamConfig
 */

/** @type {Readonly<Record<ExamVariant, ExamConfig>>} */
export const EXAM_CONFIGS = Object.freeze({
  pm: Object.freeze({
    variant: "pm",
    title: "Ujian Mandiri PM",
    loginTitle: "Login Ujian PM",
    resultSubtitle: "Skor Ujian Mandiri Kamu:",
    durationSeconds: 1800,
    questionsPath: "./assets/data/pm-soal.json",
    studentsPath: "./assets/data/data-siswa.json",
    pembahasanPath: "./assets/data/pm-pembahasan.json",
    resultsCollection: "hasil_ujian",
    storageSuffix: "",
    csvFilename: "rekap_nilai_ujian_umum.csv",
  }),
  pk: Object.freeze({
    variant: "pk",
    title: "Try Out Penalaran Kuantitatif SNBT",
    loginTitle: "Login Ujian PK",
    resultSubtitle: "Skor TO PK Kamu:",
    durationSeconds: 1200,
    questionsPath: "../assets/data/pk-soal.json",
    studentsPath: "../assets/data/data-siswa.json",
    pembahasanPath: "../assets/data/pk-pembahasan.json",
    resultsCollection: "hasil_ujian_pk",
    storageSuffix: "_pk",
    csvFilename: "rekap_nilai_pk_siswa.csv",
  }),
});

/**
 * Mengambil konfigurasi ujian berdasarkan varian yang tervalidasi.
 * @param {unknown} rawVariant
 * @returns {ExamConfig}
 */
export function getExamConfig(rawVariant) {
  return rawVariant === "pk" ? EXAM_CONFIGS.pk : EXAM_CONFIGS.pm;
}

/**
 * Membangun peta kunci localStorage dengan suffix varian agar PM dan PK tidak bertabrakan.
 * @param {string} suffix
 */
export function buildStorageKeys(suffix) {
  return Object.freeze({
    nis: `nisSiswa${suffix}`,
    answers: `jawabanSiswa${suffix}`,
    doubts: `listRagu${suffix}`,
    currentIndex: `currentSoalIndex${suffix}`,
    remainingSeconds: `sisaWaktu${suffix}`,
  });
}
