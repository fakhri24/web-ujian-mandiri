import { cloneTemplateElement, qs } from "./dom.js";

/** @typedef {import("./exam-view.js").ExamAppState} ExamAppState */

/**
 * Merender tabel rekap admin dan layar skor akhir siswa.
 * @param {HTMLTemplateElement} rowTpl
 * @param {ExamAppState} state
 */
export function renderAdminAndResult(rowTpl, state) {
  const tbody = qs(document, '[data-ref="admin-tbody"]');
  const emptyEl = qs(document, '[data-ref="admin-empty"]');
  if (state.adminRows.length === 0) {
    tbody.replaceChildren();
    emptyEl.dataset.state = "open";
  } else {
    emptyEl.dataset.state = "closed";
    const rows = state.adminRows.map((row) => {
      const tr = cloneTemplateElement(rowTpl);
      qs(tr, '[data-ref="col-nis"]').textContent = row.nis;
      qs(tr, '[data-ref="col-nama"]').textContent = row.nama;
      qs(tr, '[data-ref="col-benar"]').textContent = String(row.benar);
      qs(tr, '[data-ref="col-salah"]').textContent = String(row.salah);
      qs(tr, '[data-ref="col-kosong"]').textContent = String(row.kosong);
      qs(tr, '[data-ref="col-skor"]').textContent = String(row.skor);
      return tr;
    });
    tbody.replaceChildren(...rows);
  }

  if (state.lastResult) {
    qs(document, '[data-ref="result-score"]').textContent = String(state.lastResult.skor);
    qs(document, '[data-ref="result-benar"]').textContent = String(state.lastResult.benar);
    qs(document, '[data-ref="result-salah"]').textContent = String(state.lastResult.salah);
    qs(document, '[data-ref="result-kosong"]').textContent = String(state.lastResult.kosong);
  }
}
