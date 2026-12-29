import { convertCsvToJson } from "./core/csv-convert.js";
import { downloadTextFile, qs, qsButton, qsInput } from "./ui/dom.js";
import { applyTheme, loadStoredTheme, toggleTheme } from "./ui/theme.js";

function bootstrap() {
  const controller = new AbortController();
  const themeBtn = qs(document, '[data-action="toggle-theme"]');
  const fileInput = qsInput(document, '[data-ref="csv-file-input"]');
  const dropZone = qs(document, '[data-ref="drop-zone"]');
  const rawOutput = document.querySelector('[data-ref="json-output"]');
  const downloadBtn = qsButton(document, '[data-action="download-json"]');
  const statusEl = qs(document, '[data-ref="converter-status"]');

  if (!(rawOutput instanceof HTMLTextAreaElement)) {
    throw new Error("Textarea output JSON tidak ditemukan.");
  }
  const outputArea = rawOutput;

  let latestJson = "";
  applyTheme(loadStoredTheme(), themeBtn);

  /** @param {File} file */
  async function processFile(file) {
    const text = await file.text();
    const parsed = convertCsvToJson(text);
    latestJson = JSON.stringify(parsed, null, 2);
    outputArea.value = latestJson;
    downloadBtn.disabled = parsed.length === 0;
    statusEl.dataset.state = parsed.length > 0 ? "success" : "error";
    statusEl.textContent =
      parsed.length > 0
        ? `Berhasil mengonversi ${parsed.length} baris siswa dari "${file.name}".`
        : "Berkas CSV kosong atau header tidak valid.";
  }

  document.addEventListener(
    "click",
    (event) => {
      if (!(event.target instanceof Element)) return;
      const actionEl = event.target.closest("[data-action]");
      if (!(actionEl instanceof HTMLElement)) return;
      const action = actionEl.dataset.action;
      if (action === "toggle-theme") toggleTheme(themeBtn);
      if (action === "pick-csv") fileInput.click();
      if (action === "download-json" && latestJson) {
        downloadTextFile(latestJson, "data-siswa.json", "application/json;charset=utf-8;");
      }
    },
    { signal: controller.signal },
  );

  fileInput.addEventListener(
    "change",
    () => {
      const file = fileInput.files?.[0];
      if (file) void processFile(file);
    },
    { signal: controller.signal },
  );

  dropZone.addEventListener(
    "dragover",
    (event) => {
      event.preventDefault();
      dropZone.dataset.state = "drag";
    },
    { signal: controller.signal },
  );

  dropZone.addEventListener(
    "dragleave",
    () => {
      dropZone.dataset.state = "idle";
    },
    { signal: controller.signal },
  );

  dropZone.addEventListener(
    "drop",
    (event) => {
      event.preventDefault();
      dropZone.dataset.state = "idle";
      const file = event.dataTransfer?.files[0];
      if (file) void processFile(file);
    },
    { signal: controller.signal },
  );
}

bootstrap();
