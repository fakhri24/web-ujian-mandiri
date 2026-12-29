import { buildAdminCsv, buildAdminRows } from "../core/exam-domain.js";
import { sanitizeUsers } from "../core/validate.js";
import { downloadTextFile, qs, qsDialog, qsInput } from "./dom.js";

/** @typedef {import("../core/exam-config.js").ExamConfig} ExamConfig */
/** @typedef {import("../services/firestore-exam.js").ExamRepository} ExamRepository */
/** @typedef {import("./exam-session-ctrl.js").ExamStore} ExamStore */

/**
 * Mengelola login siswa/admin, rekap dashboard guru, impor siswa JSON, dan ekspor CSV.
 * @param {ExamConfig} config
 * @param {ExamStore} store
 * @param {() => Promise<ExamRepository>} getRepo
 * @param {{
 *   showBanner: (msg: string, tone: "error" | "success" | "info") => void,
 *   startExamFlow: (nis: string) => Promise<void>
 * }} sessionCtrl
 */
export function createAdminController(config, store, getRepo, sessionCtrl) {
  async function loadAdminDashboard() {
    store.setState((prev) => ({ ...prev, isBusy: true, screen: "admin", bannerMessage: "" }));
    try {
      const repo = await getRepo();
      const [users, results] = await Promise.all([repo.listUsers(), repo.listResults()]);
      store.setState((prev) => ({
        ...prev,
        isBusy: false,
        adminRows: buildAdminRows(results, users),
      }));
    } catch {
      store.setState((prev) => ({ ...prev, isBusy: false }));
      sessionCtrl.showBanner("Gagal memuat rekap nilai siswa.", "error");
    }
  }

  /** @param {string} nis @param {HTMLInputElement} nisInput @param {HTMLInputElement} passInput */
  async function enterStudentExam(nis, nisInput, passInput) {
    const repo = await getRepo();
    if (await repo.hasSubmittedResult(nis)) {
      nisInput.value = "";
      passInput.value = "";
      store.setState((prev) => ({ ...prev, isBusy: false }));
      sessionCtrl.showBanner(
        "Akses ditolak. Kamu sudah menyelesaikan ujian ini sebelumnya.",
        "error",
      );
      return;
    }
    await sessionCtrl.startExamFlow(nis);
  }

  /** @param {string} nis @param {string} pass @param {HTMLInputElement} nisInput @param {HTMLInputElement} passInput */
  async function authenticateUser(nis, pass, nisInput, passInput) {
    const repo = await getRepo();
    const user = await repo.getUserByNis(nis);
    if (!user) {
      store.setState((prev) => ({ ...prev, isBusy: false }));
      sessionCtrl.showBanner("NIS tidak terdaftar dalam sistem.", "error");
      return;
    }
    if (user.tanggal_lahir !== pass) {
      store.setState((prev) => ({ ...prev, isBusy: false }));
      sessionCtrl.showBanner("Password tidak sesuai.", "error");
      return;
    }
    if (user.role === "admin") {
      await loadAdminDashboard();
      return;
    }
    await enterStudentExam(nis, nisInput, passInput);
  }

  async function handleLoginSubmit() {
    const nisInput = qsInput(document, '[data-ref="login-nis"]');
    const passInput = qsInput(document, '[data-ref="login-password"]');
    const nis = nisInput.value.trim();
    const pass = passInput.value.trim();
    if (!nis || !pass) {
      sessionCtrl.showBanner("Isi NIS dan Password terlebih dahulu.", "error");
      return;
    }

    store.setState((prev) => ({ ...prev, isBusy: true, bannerMessage: "" }));
    try {
      await authenticateUser(nis, pass, nisInput, passInput);
    } catch {
      store.setState((prev) => ({ ...prev, isBusy: false }));
      sessionCtrl.showBanner("Gagal terhubung ke server ujian. Coba beberapa saat lagi.", "error");
    }
  }

  async function openImportConfirm() {
    try {
      const res = await fetch(config.studentsPath, { cache: "no-store" });
      const users = res.ok ? sanitizeUsers(await res.json()) : [];
      qs(document, '[data-ref="import-count-text"]').textContent =
        `Ditemukan ${users.length} data siswa di berkas data-siswa.json. Yakin ingin mengunggah semuanya ke database?`;
      qsDialog(document, '[data-ui="import-dialog"]').showModal();
    } catch {
      sessionCtrl.showBanner("Gagal membaca berkas data-siswa.json.", "error");
    }
  }

  async function executeImportStudents() {
    qsDialog(document, '[data-ui="import-dialog"]').close();
    store.setState((prev) => ({ ...prev, isBusy: true, bannerMessage: "" }));
    try {
      const res = await fetch(config.studentsPath, { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal membaca berkas siswa.");
      const users = sanitizeUsers(await res.json());
      const repo = await getRepo();
      await repo.importUsers(users);
      await loadAdminDashboard();
      sessionCtrl.showBanner(`Impor berhasil: ${users.length} data siswa tersimpan.`, "success");
    } catch {
      store.setState((prev) => ({ ...prev, isBusy: false }));
      sessionCtrl.showBanner("Gagal mengimpor data siswa dari JSON.", "error");
    }
  }

  function exportAdminCsv() {
    const csv = buildAdminCsv(store.getState().adminRows);
    downloadTextFile(csv, config.csvFilename, "text/csv;charset=utf-8;");
    sessionCtrl.showBanner(`Rekap CSV diunduh (${config.csvFilename}).`, "info");
  }

  return { handleLoginSubmit, openImportConfirm, executeImportStudents, exportAdminCsv };
}
