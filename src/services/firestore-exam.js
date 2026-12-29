import { sanitizeResultRecord, sanitizeUser } from "../core/validate.js";
import { createLocalRepository } from "./local-repo.js";

/** @typedef {import("../core/exam-config.js").ExamConfig} ExamConfig */
/** @typedef {import("../core/validate.js").ExamResultRecord} ExamResultRecord */
/** @typedef {import("../core/validate.js").UserRecord} UserRecord */

/**
 * @typedef {{
 *   mode: "firebase" | "local",
 *   getUserByNis: (nis: string) => Promise<UserRecord | null>,
 *   hasSubmittedResult: (nis: string) => Promise<boolean>,
 *   saveExamResult: (result: ExamResultRecord) => Promise<void>,
 *   listUsers: () => Promise<UserRecord[]>,
 *   listResults: () => Promise<ExamResultRecord[]>,
 *   importUsers: (users: readonly UserRecord[]) => Promise<void>
 * }} ExamRepository
 */

const FIREBASE_CONFIG = Object.freeze({
  apiKey: "AIzaSyCy4tM3HAvRheJQDA8c4__YFg1_l66whag",
  authDomain: "try-out-snbt-kelas-x-dan-xi.firebaseapp.com",
  projectId: "try-out-snbt-kelas-x-dan-xi",
  storageBucket: "try-out-snbt-kelas-x-dan-xi.firebasestorage.app",
  messagingSenderId: "579790161373",
  appId: "1:579790161373:web:64292fb85397eee52c6234",
});

/**
 * Membuat repositori produksi Cloud Firestore memakai Firebase Modular ESM resmi.
 * @param {ExamConfig} config
 * @returns {Promise<ExamRepository>}
 */
async function createFirebaseRepository(config) {
  const [appMod, fsMod] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js"),
  ]);
  const app = appMod.getApps().length > 0 ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
  const db = fsMod.getFirestore(app);

  return {
    mode: "firebase",
    async getUserByNis(nis) {
      const snap = await fsMod.getDoc(fsMod.doc(db, "users", nis));
      return snap.exists() ? sanitizeUser({ nis: snap.id, ...snap.data() }) : null;
    },
    async hasSubmittedResult(nis) {
      const snap = await fsMod.getDoc(fsMod.doc(db, config.resultsCollection, nis));
      return snap.exists();
    },
    async saveExamResult(result) {
      await fsMod.setDoc(fsMod.doc(db, config.resultsCollection, result.nis), result);
    },
    async listUsers() {
      const snap = await fsMod.getDocs(fsMod.collection(db, "users"));
      /** @type {UserRecord[]} */
      const users = [];
      for (const docSnap of snap.docs) {
        const parsed = sanitizeUser({ nis: docSnap.id, ...docSnap.data() });
        if (parsed) users.push(parsed);
      }
      return users;
    },
    async listResults() {
      const snap = await fsMod.getDocs(fsMod.collection(db, config.resultsCollection));
      /** @type {ExamResultRecord[]} */
      const results = [];
      for (const docSnap of snap.docs) {
        const parsed = sanitizeResultRecord(docSnap.data(), docSnap.id);
        if (parsed) results.push(parsed);
      }
      return results;
    },
    async importUsers(users) {
      const batch = fsMod.writeBatch(db);
      for (const item of users) {
        batch.set(fsMod.doc(db, "users", item.nis), item);
      }
      await batch.commit();
    },
  };
}

/**
 * Menginisialisasi repositori ujian (Firestore produksi atau ?mode=local untuk uji offline/E2E).
 * @param {ExamConfig} config
 * @returns {Promise<ExamRepository>}
 */
export async function createExamRepository(config) {
  const params = new URLSearchParams(window.location.search);
  if (params.get("mode") === "local") {
    return createLocalRepository(config);
  }
  return createFirebaseRepository(config);
}
