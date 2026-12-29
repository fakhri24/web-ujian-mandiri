/**
 * @typedef {{
 *   left: string,
 *   right: string,
 *   display: boolean
 * }} KatexDelimiter
 * @typedef {(
 *   element: HTMLElement,
 *   options: { delimiters: KatexDelimiter[], throwOnError: boolean }
 * ) => void} RenderMathFn
 */

/**
 * Mengambil elemen HTMLElement dari root tertentu secara aman.
 * @param {ParentNode} root
 * @param {string} selector
 * @returns {HTMLElement}
 */
export function qs(root, selector) {
  const found = root.querySelector(selector);
  if (!(found instanceof HTMLElement)) {
    throw new Error(`Elemen wajib tidak ditemukan: ${selector}`);
  }
  return found;
}

/**
 * Mengambil elemen HTMLInputElement dari root tertentu.
 * @param {ParentNode} root
 * @param {string} selector
 * @returns {HTMLInputElement}
 */
export function qsInput(root, selector) {
  const found = root.querySelector(selector);
  if (!(found instanceof HTMLInputElement)) {
    throw new Error(`Elemen input tidak ditemukan: ${selector}`);
  }
  return found;
}

/**
 * Mengambil elemen HTMLButtonElement dari root tertentu.
 * @param {ParentNode} root
 * @param {string} selector
 * @returns {HTMLButtonElement}
 */
export function qsButton(root, selector) {
  const found = root.querySelector(selector);
  if (!(found instanceof HTMLButtonElement)) {
    throw new Error(`Elemen tombol tidak ditemukan: ${selector}`);
  }
  return found;
}

/**
 * Mengambil elemen dialog native dari root tertentu.
 * @param {ParentNode} root
 * @param {string} selector
 * @returns {HTMLDialogElement}
 */
export function qsDialog(root, selector) {
  const found = root.querySelector(selector);
  if (!(found instanceof HTMLDialogElement)) {
    throw new Error(`Elemen dialog tidak ditemukan: ${selector}`);
  }
  return found;
}

/**
 * Mengambil elemen template HTML dari root tertentu.
 * @param {ParentNode} root
 * @param {string} selector
 * @returns {HTMLTemplateElement}
 */
export function qsTemplate(root, selector) {
  const found = root.querySelector(selector);
  if (!(found instanceof HTMLTemplateElement)) {
    throw new Error(`Elemen template tidak ditemukan: ${selector}`);
  }
  return found;
}

/**
 * Menduplikasi node akar dari template tanpa memakai innerHTML.
 * @param {HTMLTemplateElement} templateEl
 * @returns {HTMLElement}
 */
export function cloneTemplateElement(templateEl) {
  const fragment = templateEl.content.cloneNode(true);
  if (
    !(fragment instanceof DocumentFragment) ||
    !(fragment.firstElementChild instanceof HTMLElement)
  ) {
    throw new Error("Isi template harus memiliki satu elemen akar yang valid.");
  }
  return fragment.firstElementChild;
}

/**
 * Merender ekspresi KaTeX hanya dengan delimiter standar $...$ dan $$...$$.
 * @param {HTMLElement} container
 */
export function renderMathInContainer(container) {
  const host = /** @type {typeof globalThis & { renderMathInElement?: RenderMathFn }} */ (
    globalThis
  );
  if (typeof host.renderMathInElement !== "function") return;

  host.renderMathInElement(container, {
    delimiters: [
      { left: "$$", right: "$$", display: true },
      { left: "$", right: "$", display: false },
    ],
    throwOnError: false,
  });
}

/**
 * Memicu unduhan berkas teks (CSV/JSON) secara aman lalu membersihkan ObjectURL.
 * @param {string} content
 * @param {string} filename
 * @param {string} mimeType
 */
export function downloadTextFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
