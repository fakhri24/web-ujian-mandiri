/**
 * Memisahkan satu baris CSV dengan pemisah koma atau titik koma serta menghapus tanda kutip luar.
 * @param {string} line
 * @returns {string[]}
 */
function splitCsvLine(line) {
  return line.split(/[;,]/).map((cell) =>
    cell
      .trim()
      .replace(/^"(.*)"$/, "$1")
      .trim(),
  );
}

/**
 * Mengonversi teks CSV (Excel Comma/Semicolon Delimited) menjadi array objek JSON untuk data-siswa.
 * @param {string} csvText
 * @returns {Record<string, string>[]}
 */
export function convertCsvToJson(csvText) {
  const normalized = csvText.replace(/^\uFEFF/, "").trim();
  if (!normalized) return [];

  const lines = normalized.split(/\r?\n/);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  /** @type {Record<string, string>[]} */
  const records = [];

  for (let i = 1; i < lines.length; i += 1) {
    const rawLine = lines[i].trim();
    if (!rawLine) continue;

    const cells = splitCsvLine(rawLine);
    /** @type {Record<string, string>} */
    const row = {};
    for (let j = 0; j < headers.length; j += 1) {
      const key = headers[j];
      if (!key) continue;
      row[key] = cells[j] ?? "";
    }
    records.push(row);
  }

  return records;
}
