import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(import.meta.dirname, "../../test-results/audit-screenshots");

test.describe("Paritas Penuh & Aksesibilitas — Web Ujian Mandiri (PM, PK, Admin, Converter, Pembahasan)", () => {
  test("alur siswa PM + auto-resume + tolak login ganda + dashboard admin (?mode=local)", async ({
    page,
  }) => {
    /** @type {string[]} */
    const consoleErrors = [];
    /** @type {string[]} */
    const pageErrors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto("/?mode=local", { waitUntil: "networkidle" });

    // 1. Login screen audit
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Login Ujian PM");
    const loginAxe = await new AxeBuilder({ page }).analyze();
    expect(loginAxe.violations).toEqual([]);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "pm-login-light.png"),
      animations: "disabled",
    });

    // 2. Login siswa valid (NIS 252610003)
    await page.locator('[data-ref="login-nis"]').fill("252610003");
    await page.locator('[data-ref="login-password"]').fill("25261000300");
    await page.locator('[data-ref="login-submit"]').click();

    await expect(page.locator('[data-screen="exam"]')).toBeVisible();
    await expect(page.locator('[data-ref="question-badge"]')).toHaveText("Soal 1 dari 20");
    const examAxe = await new AxeBuilder({ page }).analyze();
    expect(examAxe.violations).toEqual([]);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "pm-exam-light.png"),
      animations: "disabled",
    });

    // 3. Tandai Ragu & jawab semua 20 soal
    await page.locator('[data-action="toggle-doubt"]').click();
    await expect(page.locator('[data-action="toggle-doubt"]')).toHaveText("Batal Ragu");

    for (let i = 0; i < 20; i += 1) {
      await page.locator(`[data-action="jump-question"][data-index="${i}"]`).click();
      await page.locator('[data-ref="question-options"] input[type="radio"]').first().check();
    }

    // Uji auto-resume setelah reload (perbaikan bug lama!)
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator('[data-screen="exam"]')).toBeVisible();
    const submitBtn = page.locator('[data-action="open-submit-confirm"]');
    await expect(submitBtn).toBeEnabled();
    await submitBtn.click();

    const submitDialog = page.locator('[data-ui="submit-dialog"]');
    await expect(submitDialog).toBeVisible();
    await expect(submitDialog).toHaveCSS("opacity", "1");
    await page.locator('[data-action="confirm-submit-exam"]').click();

    await expect(page.locator('[data-screen="result"]')).toBeVisible();
    await expect(page.locator('[data-ref="result-score"]')).not.toHaveText("");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "pm-result-light.png"),
      animations: "disabled",
    });

    // 4. Kembali & cek penolakan ujian ganda
    await page.locator('[data-screen="result"] [data-action="logout-reset"]').click();
    await page.locator('[data-ref="login-nis"]').fill("252610003");
    await page.locator('[data-ref="login-password"]').fill("25261000300");
    await page.locator('[data-ref="login-submit"]').click();
    await expect(page.locator('[data-ref="global-banner"]')).toContainText("Akses ditolak");

    // 5. Login Admin & cek tabel rekap
    await page.locator('[data-ref="login-nis"]').fill("admin");
    await page.locator('[data-ref="login-password"]').fill("admin00");
    await page.locator('[data-ref="login-submit"]').click();
    await expect(page.locator('[data-screen="admin"]')).toBeVisible();
    await expect(page.locator('[data-ref="admin-tbody"] tr')).toHaveCount(1);
    const adminAxe = await new AxeBuilder({ page }).analyze();
    expect(adminAxe.violations).toEqual([]);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "pm-admin-light.png"),
      animations: "disabled",
    });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("ujian PK dengan SVG geometri (Dark Mode), pembahasan PK, & converter CSV", async ({
    page,
  }) => {
    /** @type {string[]} */
    const consoleErrors = [];
    /** @type {string[]} */
    const pageErrors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto("/pk/?mode=local", { waitUntil: "networkidle" });

    // Aktifkan Dark Mode & login PK
    await page.locator('[data-action="toggle-theme"]').click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.locator('[data-ref="login-nis"]').fill("252610006");
    await page.locator('[data-ref="login-password"]').fill("25261000600");
    await page.locator('[data-ref="login-submit"]').click();

    await expect(page.locator('[data-screen="exam"]')).toBeVisible();
    // Lompat ke Soal 2 PK yang memiliki SVG geometri segitiga
    await page.locator('[data-action="jump-question"][data-index="1"]').click();
    await expect(page.locator('[data-ref="question-svg"] svg')).toBeVisible();
    const pkDarkAxe = await new AxeBuilder({ page }).analyze();
    expect(pkDarkAxe.violations).toEqual([]);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "pk-exam-dark.png"),
      animations: "disabled",
    });

    // Cek Pembahasan PK (20 kartu + SVG)
    await page.goto("/pk/pembahasan.html", { waitUntil: "networkidle" });
    await expect(page.locator('[data-ref="pembahasan-list"] article')).toHaveCount(20);
    await page.locator('[data-action="toggle-all-solutions"]').click();
    const pbAxe = await new AxeBuilder({ page }).analyze();
    expect(pbAxe.violations).toEqual([]);

    // Cek Converter CSV (Mobile 390px)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/converter.html", { waitUntil: "networkidle" });
    await page.locator('[data-ref="csv-file-input"]').setInputFiles({
      name: "siswa.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("nis,nama,tanggal_lahir,role\n9999,Siswa Uji,999900,siswa\n"),
    });
    await expect(page.locator('[data-ref="json-output"]')).toHaveValue(/Siswa Uji/);
    await expect(page.locator('[data-action="download-json"]')).toBeEnabled();
    const convAxe = await new AxeBuilder({ page }).analyze();
    expect(convAxe.violations).toEqual([]);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "converter-mobile-dark.png"),
      animations: "disabled",
    });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
