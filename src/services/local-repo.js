import { sanitizeResultRecord, sanitizeUsers } from "../core/validate.js";

/** @typedef {import("../core/exam-config.js").ExamConfig} ExamConfig */
/** @typedef {import("../core/validate.js").ExamResultRecord} ExamResultRecord */
/** @typedef {import("../core/validate.js").UserRecord} UserRecord */
/** @typedef {import("./firestore-exam.js").ExamRepository} ExamRepository */

const LOCAL_USERS_KEY = "wum_local_users_v2";

/**
 * Membuat repositori lokal berbasis localStorage + data-siswa.json untuk mode ?mode=local.
 * @param {ExamConfig} config
 * @returns {ExamRepository}
 */
export function createLocalRepository(config) {
  const resultsKey = `wum_local_${config.resultsCollection}_v2`;

  /** @returns {Promise<UserRecord[]>} */
  async function ensureUsers() {
    try {
      const saved = localStorage.getItem(LOCAL_USERS_KEY);
      if (saved) return sanitizeUsers(JSON.parse(saved));
    } catch {
      // Lanjutkan muat dari berkas JSON statis.
    }
    const res = await fetch(config.studentsPath, { cache: "no-store" });
    const base = res.ok ? sanitizeUsers(await res.json()) : [];
    /** @type {UserRecord} */
    const adminUser = {
      nis: "admin",
      nama: "Guru Pengampu",
      tanggal_lahir: "admin00",
      role: "admin",
    };
    const seeded = [adminUser, ...base];
    try {
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(seeded));
    } catch {
      // Abaikan jika penyimpanan diblokir.
    }
    return seeded;
  }

  /** @returns {ExamResultRecord[]} */
  function readResults() {
    try {
      const raw = localStorage.getItem(resultsKey);
      if (!raw) return [];
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      /** @type {ExamResultRecord[]} */
      const clean = [];
      for (const item of list) {
        const parsed = sanitizeResultRecord(item);
        if (parsed) clean.push(parsed);
      }
      return clean;
    } catch {
      return [];
    }
  }

  return {
    mode: "local",
    async getUserByNis(nis) {
      const users = await ensureUsers();
      return users.find((u) => u.nis === nis) ?? null;
    },
    async hasSubmittedResult(nis) {
      return readResults().some((r) => r.nis === nis);
    },
    async saveExamResult(result) {
      const next = readResults().filter((r) => r.nis !== result.nis);
      next.push(result);
      localStorage.setItem(resultsKey, JSON.stringify(next));
    },
    async listUsers() {
      return ensureUsers();
    },
    async listResults() {
      return readResults();
    },
    async importUsers(users) {
      const current = await ensureUsers();
      const map = new Map(current.map((u) => [u.nis, u]));
      for (const item of users) {
        map.set(item.nis, item);
      }
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify([...map.values()]));
    },
  };
}
