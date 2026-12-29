import { getExamConfig } from "./core/exam-config.js";
import { clampQuestionIndex } from "./core/exam-domain.js";
import { createStore } from "./core/store.js";
import { createExamRepository } from "./services/firestore-exam.js";
import { loadExamSession } from "./services/local-session.js";
import { qs, qsDialog, qsTemplate } from "./ui/dom.js";
import { createAdminController } from "./ui/exam-admin-ctrl.js";
import { createSessionController } from "./ui/exam-session-ctrl.js";
import { renderExamApp } from "./ui/exam-view.js";
import { applyTheme, loadStoredTheme, toggleTheme } from "./ui/theme.js";

/** @typedef {import("./services/firestore-exam.js").ExamRepository} ExamRepository */
/** @typedef {import("./ui/exam-view.js").ExamAppState} ExamAppState */

function bootstrap() {
  const controller = new AbortController();
  const config = getExamConfig(document.documentElement.dataset.examVariant);

  /** @type {ExamAppState} */
  const initialState = {
    screen: "login",
    nis: "",
    bannerMessage: "",
    bannerTone: "closed",
    isBusy: false,
    questions: [],
    currentIndex: 0,
    answers: {},
    doubts: {},
    remainingSeconds: config.durationSeconds,
    lastResult: null,
    adminRows: [],
  };

  const store = createStore(initialState);
  /** @type {Promise<ExamRepository> | null} */
  let repoPromise = null;
  const getRepo = () => {
    if (!repoPromise) repoPromise = createExamRepository(config);
    return repoPromise;
  };

  const sessionCtrl = createSessionController(config, store, getRepo);
  const adminCtrl = createAdminController(config, store, getRepo, sessionCtrl);
  const themeBtn = qs(document, '[data-action="toggle-theme"]');
  const templates = {
    navTpl: qsTemplate(document, '[data-ui="nav-btn-template"]'),
    optionTpl: qsTemplate(document, '[data-ui="option-radio-template"]'),
    rowTpl: qsTemplate(document, '[data-ui="admin-row-template"]'),
  };

  applyTheme(loadStoredTheme(), themeBtn);
  store.subscribe((state) => renderExamApp(templates, state), { signal: controller.signal });

  /** @param {number} nextIndex */
  const goToQuestion = (nextIndex) => {
    store.setState((prev) => ({
      ...prev,
      currentIndex: clampQuestionIndex(nextIndex, prev.questions.length),
    }));
    sessionCtrl.persistCurrentSession();
  };

  /** @type {Record<string, (target: HTMLElement) => void>} */
  const clickHandlers = {
    "toggle-theme": () => toggleTheme(themeBtn),
    "prev-question": () => goToQuestion(store.getState().currentIndex - 1),
    "next-question": () => goToQuestion(store.getState().currentIndex + 1),
    "jump-question": (el) => goToQuestion(Number(el.dataset.index)),
    "toggle-doubt": () => {
      store.setState((prev) => {
        const idx = prev.currentIndex;
        return { ...prev, doubts: { ...prev.doubts, [idx]: !prev.doubts[idx] } };
      });
      sessionCtrl.persistCurrentSession();
    },
    "open-submit-confirm": () => qsDialog(document, '[data-ui="submit-dialog"]').showModal(),
    "confirm-submit-exam": () => {
      qsDialog(document, '[data-ui="submit-dialog"]').close();
      void sessionCtrl.submitExam();
    },
    "open-import-confirm": () => void adminCtrl.openImportConfirm(),
    "confirm-import-users": () => void adminCtrl.executeImportStudents(),
    "export-csv": () => adminCtrl.exportAdminCsv(),
    "logout-reset": () => {
      sessionCtrl.stopTimer();
      store.setState(() => initialState);
    },
  };

  document.addEventListener(
    "submit",
    (event) => {
      if (!(event.target instanceof HTMLFormElement)) return;
      if (event.target.dataset.ui !== "login-form") return;
      event.preventDefault();
      void adminCtrl.handleLoginSubmit();
    },
    { signal: controller.signal },
  );

  document.addEventListener(
    "click",
    (event) => {
      if (!(event.target instanceof Element)) return;
      const actionEl = event.target.closest("[data-action]");
      if (!(actionEl instanceof HTMLElement)) return;
      const handler = clickHandlers[actionEl.dataset.action ?? ""];
      if (handler) handler(actionEl);
    },
    { signal: controller.signal },
  );

  document.addEventListener(
    "change",
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement) || target.type !== "radio") return;
      const qId = target.dataset.questionId;
      if (!qId) return;
      store.setState((prev) => ({
        ...prev,
        answers: { ...prev.answers, [qId]: target.value },
        doubts: { ...prev.doubts, [prev.currentIndex]: false },
      }));
      sessionCtrl.persistCurrentSession();
    },
    { signal: controller.signal },
  );

  renderExamApp(templates, store.getState());

  // Perbaikan bug lama: auto-resume sesi ujian aktif berjalan saat halaman dimuat ulang.
  const saved = loadExamSession(config.storageSuffix, config.durationSeconds);
  if (saved) {
    void sessionCtrl.startExamFlow(saved.nis, saved);
  }
}

bootstrap();
