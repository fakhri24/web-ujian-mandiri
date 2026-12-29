import {
  clampQuestionIndex,
  countAnswered,
  extractOptionLetter,
  formatTimer,
} from "../core/exam-domain.js";
import { renderAdminAndResult } from "./admin-result-view.js";
import { cloneTemplateElement, qs, qsButton, renderMathInContainer } from "./dom.js";
import { renderSafeRichText, renderSafeSvg } from "./safe-rich-text.js";

/** @typedef {import("../core/exam-domain.js").AdminSummaryRow} AdminSummaryRow */
/** @typedef {import("../core/validate.js").ExamQuestion} ExamQuestion */
/** @typedef {import("../core/validate.js").ExamResultRecord} ExamResultRecord */

/**
 * @typedef {"login" | "exam" | "admin" | "result"} ScreenView
 * @typedef {{
 *   screen: ScreenView,
 *   nis: string,
 *   bannerMessage: string,
 *   bannerTone: "error" | "success" | "info" | "closed",
 *   isBusy: boolean,
 *   questions: ExamQuestion[],
 *   currentIndex: number,
 *   answers: Record<string, string>,
 *   doubts: Record<number, boolean>,
 *   remainingSeconds: number,
 *   lastResult: ExamResultRecord | null,
 *   adminRows: AdminSummaryRow[]
 * }} ExamAppState
 */

/**
 * Menampilkan layar aktif (login, exam, admin, atau result) dan status banner global.
 * @param {ExamAppState} state
 */
function renderScreenVisibility(state) {
  /** @type {readonly ScreenView[]} */
  const views = ["login", "exam", "admin", "result"];
  for (const name of views) {
    qs(document, `[data-screen="${name}"]`).dataset.state =
      state.screen === name ? "open" : "closed";
  }

  const bannerEl = qs(document, '[data-ref="global-banner"]');
  bannerEl.dataset.state = state.bannerMessage ? state.bannerTone : "closed";
  bannerEl.textContent = state.bannerMessage;

  const loginBtn = qsButton(document, '[data-ref="login-submit"]');
  loginBtn.disabled = state.isBusy;
  loginBtn.textContent = state.isBusy ? "Memeriksa..." : "Masuk";
}

/**
 * Merender kotak navigasi nomor soal 1..N beserta status aktif, terjawab, atau ragu.
 * @param {HTMLElement} gridEl
 * @param {HTMLTemplateElement} navTpl
 * @param {ExamAppState} state
 */
function renderNavGrid(gridEl, navTpl, state) {
  /** @type {HTMLElement[]} */
  const items = [];
  for (let i = 0; i < state.questions.length; i += 1) {
    const q = state.questions[i];
    const btn = cloneTemplateElement(navTpl);
    const isAnswered = Boolean(state.answers[q.id]);
    const isDoubt = Boolean(state.doubts[i]);
    const isActive = i === state.currentIndex;

    btn.dataset.action = "jump-question";
    btn.dataset.index = String(i);
    btn.dataset.active = isActive ? "true" : "false";
    btn.textContent = String(i + 1);
    btn.setAttribute("aria-label", `Lompat ke soal nomor ${i + 1}`);
    btn.setAttribute("aria-current", isActive ? "step" : "false");

    if (isDoubt) {
      btn.dataset.state = "doubt";
    } else if (isAnswered) {
      btn.dataset.state = "answered";
    } else {
      btn.dataset.state = "idle";
    }
    items.push(btn);
  }
  gridEl.replaceChildren(...items);
}

/**
 * Membangun elemen radio opsi pilihan ganda untuk satu soal.
 * @param {ExamQuestion} question
 * @param {string} chosen
 * @param {HTMLTemplateElement} optionTpl
 * @returns {HTMLElement[]}
 */
function buildOptionNodes(question, chosen, optionTpl) {
  return question.opsi.map((opsiText) => {
    const letter = extractOptionLetter(opsiText);
    const labelEl = cloneTemplateElement(optionTpl);
    const isChecked = chosen === letter;
    labelEl.dataset.state = isChecked ? "selected" : "idle";

    const radio = labelEl.querySelector('input[type="radio"]');
    if (radio instanceof HTMLInputElement) {
      radio.name = `jawaban_${question.id}`;
      radio.value = letter;
      radio.checked = isChecked;
      radio.dataset.questionId = question.id;
    }
    renderSafeRichText(qs(labelEl, '[data-ref="option-text"]'), opsiText);
    return labelEl;
  });
}

/**
 * Merender butir soal aktif, ilustrasi SVG (bila ada), opsi radio, dan tombol navigasi.
 * @param {HTMLElement} examEl
 * @param {{ navTpl: HTMLTemplateElement, optionTpl: HTMLTemplateElement }} templates
 * @param {ExamAppState} state
 */
function renderExamScreen(examEl, templates, state) {
  qs(examEl, '[data-ref="timer-display"]').textContent =
    `Sisa Waktu: ${formatTimer(state.remainingSeconds)}`;
  renderNavGrid(qs(examEl, '[data-ref="nav-grid"]'), templates.navTpl, state);

  const total = state.questions.length;
  if (total === 0) return;

  const idx = clampQuestionIndex(state.currentIndex, total);
  const question = state.questions[idx];
  const chosen = state.answers[question.id] ?? "";

  qs(examEl, '[data-ref="question-badge"]').textContent = `Soal ${idx + 1} dari ${total}`;
  renderSafeRichText(qs(examEl, '[data-ref="question-stem"]'), question.pertanyaan);
  renderSafeSvg(qs(examEl, '[data-ref="question-svg"]'), question.gambar);
  qs(examEl, '[data-ref="question-options"]').replaceChildren(
    ...buildOptionNodes(question, chosen, templates.optionTpl),
  );
  renderMathInContainer(qs(examEl, '[data-ref="question-stage"]'));

  qsButton(examEl, '[data-action="prev-question"]').disabled = idx === 0;
  qsButton(examEl, '[data-action="next-question"]').disabled = idx >= total - 1;

  const doubtBtn = qsButton(examEl, '[data-action="toggle-doubt"]');
  const isDoubt = Boolean(state.doubts[idx]);
  doubtBtn.dataset.state = isDoubt ? "active" : "idle";
  doubtBtn.setAttribute("aria-pressed", String(isDoubt));
  doubtBtn.textContent = isDoubt ? "Batal Ragu" : "Ragu";

  const answered = countAnswered(state.questions, state.answers);
  const finishBtn = qsButton(examEl, '[data-action="open-submit-confirm"]');
  const allDone = answered === total;
  finishBtn.disabled = !allDone || state.isBusy;
  finishBtn.dataset.state = allDone ? "ready" : "idle";
  finishBtn.textContent = allDone ? "Selesai & Kumpulkan" : `Belum Selesai (${answered}/${total})`;
}

/**
 * Merender keseluruhan UI Ujian Mandiri dari state terkini.
 * @param {{
 *   navTpl: HTMLTemplateElement,
 *   optionTpl: HTMLTemplateElement,
 *   rowTpl: HTMLTemplateElement
 * }} templates
 * @param {ExamAppState} state
 */
export function renderExamApp(templates, state) {
  renderScreenVisibility(state);
  if (state.screen === "exam") {
    renderExamScreen(qs(document, '[data-screen="exam"]'), templates, state);
  }
  renderAdminAndResult(templates.rowTpl, state);
}
