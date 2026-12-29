import { getExamConfig } from "./core/exam-config.js";
import { cloneTemplateElement, qs, qsTemplate, renderMathInContainer } from "./ui/dom.js";
import { renderSafeRichText, renderSafeSvg } from "./ui/safe-rich-text.js";
import { applyTheme, loadStoredTheme, toggleTheme } from "./ui/theme.js";

/**
 * @typedef {{
 *   nomor: string,
 *   pertanyaan: string,
 *   gambar: string,
 *   opsi: string[],
 *   kunci: string,
 *   pembahasan: string
 * }} PembahasanItem
 */

/**
 * Membaca string aman dari properti objek mentah.
 * @param {Record<string, unknown>} obj
 * @param {string} key
 * @returns {string}
 */
function readText(obj, key) {
  return typeof obj[key] === "string" ? obj[key] : "";
}

/**
 * Memvalidasi satu item pembahasan.
 * @param {unknown} entry
 * @returns {PembahasanItem | null}
 */
function parsePembahasanItem(entry) {
  if (!entry || typeof entry !== "object") return null;
  const obj = /** @type {Record<string, unknown>} */ (entry);
  const nomor = readText(obj, "nomor");
  const pertanyaan = readText(obj, "pertanyaan");
  if (!nomor || !pertanyaan) return null;
  const opsi = Array.isArray(obj.opsi) ? obj.opsi.filter((x) => typeof x === "string") : [];
  return {
    nomor,
    pertanyaan,
    gambar: readText(obj, "gambar"),
    kunci: readText(obj, "kunci"),
    pembahasan: readText(obj, "pembahasan"),
    opsi,
  };
}

/**
 * Memvalidasi daftar pembahasan dari JSON.
 * @param {unknown} raw
 * @returns {PembahasanItem[]}
 */
function sanitizePembahasan(raw) {
  if (!Array.isArray(raw)) return [];
  /** @type {PembahasanItem[]} */
  const items = [];
  for (const entry of raw) {
    const parsed = parsePembahasanItem(entry);
    if (parsed) items.push(parsed);
  }
  return items;
}

/**
 * Membangun satu kartu pembahasan soal dengan dukungan spoiler per nomor.
 * @param {PembahasanItem} item
 * @param {HTMLTemplateElement} cardTpl
 * @returns {HTMLElement}
 */
function buildPembahasanCard(item, cardTpl) {
  const card = cloneTemplateElement(cardTpl);
  qs(card, '[data-ref="pb-number"]').textContent = item.nomor;
  qs(card, '[data-ref="pb-key"]').textContent = `Kunci: ${item.kunci}`;
  renderSafeRichText(qs(card, '[data-ref="pb-question"]'), item.pertanyaan);
  renderSafeSvg(qs(card, '[data-ref="pb-svg"]'), item.gambar);

  const listEl = qs(card, '[data-ref="pb-options"]');
  const optNodes = item.opsi.map((text) => {
    const li = document.createElement("li");
    renderSafeRichText(li, text);
    return li;
  });
  listEl.replaceChildren(...optNodes);
  listEl.dataset.state = optNodes.length > 0 ? "open" : "closed";

  renderSafeRichText(qs(card, '[data-ref="pb-body"]'), item.pembahasan);
  const summaryEl = qs(card, '[data-ref="pb-toggle"]');
  summaryEl.textContent = `Tampilkan Pembahasan ${item.nomor}`;
  return card;
}

async function bootstrap() {
  const controller = new AbortController();
  const config = getExamConfig(document.documentElement.dataset.examVariant);
  const themeBtn = qs(document, '[data-action="toggle-theme"]');
  const listEl = qs(document, '[data-ref="pembahasan-list"]');
  const cardTpl = qsTemplate(document, '[data-ui="pembahasan-card-template"]');
  const toggleAllBtn = qs(document, '[data-action="toggle-all-solutions"]');

  applyTheme(loadStoredTheme(), themeBtn);
  let allOpen = false;

  /** @param {boolean} nextOpen */
  const setAllOpen = (nextOpen) => {
    allOpen = nextOpen;
    for (const node of listEl.querySelectorAll("details")) {
      node.open = allOpen;
    }
    toggleAllBtn.textContent = allOpen ? "Tutup Semua Pembahasan" : "Buka Semua Pembahasan";
  };

  document.addEventListener(
    "click",
    (event) => {
      if (!(event.target instanceof Element)) return;
      const actionEl = event.target.closest("[data-action]");
      if (!(actionEl instanceof HTMLElement)) return;
      if (actionEl.dataset.action === "toggle-theme") toggleTheme(themeBtn);
      if (actionEl.dataset.action === "toggle-all-solutions") setAllOpen(!allOpen);
    },
    { signal: controller.signal },
  );

  try {
    const res = await fetch(config.pembahasanPath, { cache: "no-store" });
    if (!res.ok) throw new Error("Gagal memuat pembahasan.");
    const items = sanitizePembahasan(await res.json());
    listEl.replaceChildren(...items.map((item) => buildPembahasanCard(item, cardTpl)));
    renderMathInContainer(listEl);
    window.addEventListener("load", () => renderMathInContainer(listEl), {
      once: true,
      signal: controller.signal,
    });
  } catch {
    qs(document, '[data-ref="pembahasan-error"]').dataset.state = "open";
  }
}

void bootstrap();
