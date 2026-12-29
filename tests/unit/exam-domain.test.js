import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { convertCsvToJson } from "../../src/core/csv-convert.js";
import { buildStorageKeys, getExamConfig } from "../../src/core/exam-config.js";
import {
  buildAdminCsv,
  buildAdminRows,
  clampQuestionIndex,
  countAnswered,
  extractOptionLetter,
  formatTimer,
  gradeExam,
} from "../../src/core/exam-domain.js";
import {
  sanitizeAnswerMap,
  sanitizeDoubtMap,
  sanitizeQuestions,
  sanitizeResultRecord,
  sanitizeUsers,
} from "../../src/core/validate.js";

const SAMPLE_QUESTIONS = sanitizeQuestions([
  { id: "s1", pertanyaan: "Soal 1", opsi: ["A. Satu", "B. Dua"], kunci: "B" },
  { id: "s2", pertanyaan: "Soal 2", opsi: ["A. Tiga", "B. Empat"], kunci: "A" },
  { id: "s3", pertanyaan: "Soal 3", opsi: ["A. Lima", "B. Enam"], kunci: "A" },
  { id: "s4", pertanyaan: "Soal 4", opsi: ["A. Tujuh", "B. Delapan"], kunci: "B" },
]);

describe("Konfigurasi & Penilaian Ujian Mandiri (exam-config + exam-domain)", () => {
  it("membedakan konfigurasi PM (30 menit) dan PK (20 menit) secara tegas", () => {
    const pm = getExamConfig("pm");
    const pk = getExamConfig("pk");
    expect(pm.durationSeconds).toBe(1800);
    expect(pm.resultsCollection).toBe("hasil_ujian");
    expect(pk.durationSeconds).toBe(1200);
    expect(pk.resultsCollection).toBe("hasil_ujian_pk");
    expect(buildStorageKeys(pk.storageSuffix).nis).toBe("nisSiswa_pk");
    expect(getExamConfig("lain").variant).toBe("pm");
  });

  it("memformat timer MM:SS dengan aman untuk seluruh bilangan bulat non-negatif (fast-check)", () => {
    expect(formatTimer(1800)).toBe("30:00");
    expect(formatTimer(65)).toBe("01:05");
    expect(formatTimer(-10)).toBe("00:00");

    fc.assert(
      fc.property(fc.integer({ min: 0, max: 3600 }), (sec) => {
        const formatted = formatTimer(sec);
        expect(formatted).toMatch(/^\d{2}:\d{2}$/);
      }),
    );
  });

  it("menghitung benar + salah + kosong = total soal dan skor 0-1000 (fast-check)", () => {
    const letters = fc.constantFrom("A", "B", "");
    fc.assert(
      fc.property(fc.array(letters, { minLength: 4, maxLength: 4 }), (chosenList) => {
        /** @type {Record<string, string>} */
        const answers = {};
        SAMPLE_QUESTIONS.forEach((q, idx) => {
          if (chosenList[idx]) answers[q.id] = chosenList[idx];
        });
        const result = gradeExam(SAMPLE_QUESTIONS, answers, "252610003", "2026-12-29T00:00:00Z");
        expect(result.benar + result.salah + result.kosong).toBe(SAMPLE_QUESTIONS.length);
        expect(result.skor).toBeGreaterThanOrEqual(0);
        expect(result.skor).toBeLessThanOrEqual(1000);
      }),
    );
  });

  it("menghitung terjawab, ekstraksi huruf opsi, clamp indeks, dan ekspor CSV admin", () => {
    expect(extractOptionLetter(" C. Pilihan C")).toBe("C");
    expect(countAnswered(SAMPLE_QUESTIONS, { s1: "B", s3: "A" })).toBe(2);
    expect(clampQuestionIndex(-1, 20)).toBe(0);
    expect(clampQuestionIndex(50, 20)).toBe(19);

    const users = sanitizeUsers([
      { nis: "252610003", nama: "AIRA", tanggal_lahir: "25261000300", role: "siswa" },
    ]);
    const res = sanitizeResultRecord({
      nis: "252610003",
      benar: 3,
      salah: 1,
      kosong: 0,
      skor: 750,
    });
    const rows = buildAdminRows(res ? [res] : [], users);
    expect(rows[0]?.nama).toBe("AIRA");
    const csv = buildAdminCsv(rows);
    expect(csv).toContain('"NIS","Nama","Benar","Salah","Kosong","Skor"');
    expect(csv).toContain('"252610003","AIRA","3","1","0","750"');
  });

  it("validator tahan data korup dan konverter CSV mendukung koma & titik koma", () => {
    expect(sanitizeAnswerMap(null)).toEqual({});
    expect(sanitizeAnswerMap({ s1: " b ", s2: 123 })).toEqual({ s1: "B" });
    expect(sanitizeDoubtMap({ 0: true, "-1": true, 2: false })).toEqual({ 0: true });

    const fromComma = convertCsvToJson("nis,nama,tanggal_lahir,role\n1001,Budi,100100,siswa\n");
    expect(fromComma).toEqual([
      { nis: "1001", nama: "Budi", tanggal_lahir: "100100", role: "siswa" },
    ]);

    const fromSemi = convertCsvToJson("NIS;Nama;Role\n1002;Ani;siswa");
    expect(fromSemi).toEqual([{ nis: "1002", nama: "Ani", role: "siswa" }]);
  });
});
