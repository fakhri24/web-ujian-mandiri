import { clampQuestionIndex, gradeExam } from "../core/exam-domain.js";
import { sanitizeQuestions } from "../core/validate.js";
import { clearExamSession, saveExamSession } from "../services/local-session.js";

/** @typedef {import("../core/exam-config.js").ExamConfig} ExamConfig */
/** @typedef {import("../services/firestore-exam.js").ExamRepository} ExamRepository */
/** @typedef {import("./exam-view.js").ExamAppState} ExamAppState */
/**
 * @typedef {{
 *   getState: () => ExamAppState,
 *   setState: (updater: (prev: ExamAppState) => ExamAppState) => void
 * }} ExamStore
 */

/**
 * Mengelola siklus sesi ujian aktif: muat soal, timer mundur, simpan lokal, dan pengumpulan nilai.
 * @param {ExamConfig} config
 * @param {ExamStore} store
 * @param {() => Promise<ExamRepository>} getRepo
 */
export function createSessionController(config, store, getRepo) {
  /** @type {number | null} */
  let timerId = null;

  function stopTimer() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  /** @param {string} msg @param {"error" | "success" | "info"} tone */
  function showBanner(msg, tone) {
    store.setState((prev) => ({ ...prev, bannerMessage: msg, bannerTone: tone }));
  }

  function persistCurrentSession() {
    const state = store.getState();
    if (state.screen !== "exam" || !state.nis) return;
    saveExamSession(config.storageSuffix, {
      nis: state.nis,
      answers: state.answers,
      doubts: state.doubts,
      currentIndex: state.currentIndex,
      remainingSeconds: state.remainingSeconds,
    });
  }

  async function submitExam() {
    stopTimer();
    const current = store.getState();
    if (current.questions.length === 0 || !current.nis) return;

    store.setState((prev) => ({ ...prev, isBusy: true, bannerMessage: "" }));
    const result = gradeExam(
      current.questions,
      current.answers,
      current.nis,
      new Date().toISOString(),
    );

    try {
      const repo = await getRepo();
      await repo.saveExamResult(result);
      clearExamSession(config.storageSuffix);
      store.setState((prev) => ({
        ...prev,
        isBusy: false,
        screen: "result",
        lastResult: result,
        bannerMessage: "",
      }));
    } catch {
      store.setState((prev) => ({ ...prev, isBusy: false }));
      showBanner("Gagal menyimpan hasil ke server. Pastikan koneksi internet stabil.", "error");
      startTimer();
    }
  }

  function startTimer() {
    stopTimer();
    timerId = window.setInterval(() => {
      const prev = store.getState();
      if (prev.screen !== "exam") {
        stopTimer();
        return;
      }
      const nextSeconds = prev.remainingSeconds - 1;
      if (nextSeconds <= 0) {
        store.setState((s) => ({ ...s, remainingSeconds: 0 }));
        void submitExam();
        return;
      }
      store.setState((s) => ({ ...s, remainingSeconds: nextSeconds }));
      persistCurrentSession();
    }, 1000);
  }

  /** @param {string} nis @param {Partial<ExamAppState>} [seed] */
  async function startExamFlow(nis, seed = {}) {
    store.setState((prev) => ({ ...prev, isBusy: true, bannerMessage: "" }));
    try {
      const res = await fetch(config.questionsPath, { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal mengambil data soal.");
      const questions = sanitizeQuestions(await res.json());
      if (questions.length === 0) throw new Error("Daftar soal kosong.");

      store.setState((prev) => ({
        ...prev,
        isBusy: false,
        screen: "exam",
        nis,
        questions,
        answers: seed.answers ?? {},
        doubts: seed.doubts ?? {},
        currentIndex: clampQuestionIndex(seed.currentIndex ?? 0, questions.length),
        remainingSeconds: seed.remainingSeconds ?? config.durationSeconds,
      }));
      persistCurrentSession();
      startTimer();
    } catch {
      store.setState((prev) => ({ ...prev, isBusy: false }));
      showBanner("Gagal memuat soal ujian. Silakan muat ulang halaman.", "error");
    }
  }

  return { stopTimer, showBanner, persistCurrentSession, startExamFlow, submitExam };
}
