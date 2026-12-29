const THEME_KEY = "wum-theme-v2";

/**
 * Membaca tema tersimpan dengan fallback aman ke light.
 * @returns {"light" | "dark"}
 */
export function loadStoredTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/**
 * Menerapkan tema ke elemen root dokumen dan memperbarui tombol tema.
 * @param {"light" | "dark"} theme
 * @param {HTMLElement | null} toggleButton
 */
export function applyTheme(theme, toggleButton) {
  const safeTheme = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = safeTheme;
  if (toggleButton) {
    toggleButton.setAttribute("aria-pressed", String(safeTheme === "dark"));
    toggleButton.setAttribute(
      "aria-label",
      safeTheme === "dark" ? "Ubah ke Tema Terang" : "Ubah ke Tema Gelap",
    );
    const label = toggleButton.querySelector('[data-ref="theme-label"]');
    if (label instanceof HTMLElement) {
      label.textContent = safeTheme === "dark" ? "Terang" : "Gelap";
    }
  }
  try {
    localStorage.setItem(THEME_KEY, safeTheme);
  } catch {
    // Abaikan jika penyimpanan lokal diblokir.
  }
}

/**
 * Membalik tema Light <-> Dark.
 * @param {HTMLElement | null} toggleButton
 */
export function toggleTheme(toggleButton) {
  const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  applyTheme(current === "dark" ? "light" : "dark", toggleButton);
}
