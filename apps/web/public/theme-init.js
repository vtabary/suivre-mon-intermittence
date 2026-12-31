/* global document, localStorage, matchMedia */
// Applies the saved theme before the first paint, to avoid a flash of the wrong colors.
// Keep the key, the rule and the colors in sync with src/lib/theme.ts.
(() => {
  let preference = null;
  try {
    preference = localStorage.getItem('smi-theme');
  } catch {
    // Storage can be blocked by the browser: follow the system.
  }
  const dark =
    preference === 'dark' ||
    (preference !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#08161b' : '#f9fcfc');
})();
