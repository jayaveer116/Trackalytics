/** Product name + reusable logo (SVG) for header & sidebar */

export const SITE_NAME = "Trackalytics";
export const SITE_TAGLINE = "Track money. See the story.";

/**
 * Interactive logo: gradient mark + chart path; hover scales via CSS (.logo-btn).
 * @param {string} [extraClass]
 */
export function logoMarkHtml(extraClass = "") {
  const gid = `ta-grad-${Math.random().toString(36).slice(2, 9)}`;
  return `
    <button type="button" class="logo-btn logo-home-btn ${extraClass}" aria-label="${SITE_NAME} — scroll to overview">
      <svg class="logo-svg" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#34d399"/>
            <stop offset="45%" stop-color="#14b8a6"/>
            <stop offset="100%" stop-color="#06b6d4"/>
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="44" height="44" rx="14" fill="url(#${gid})" opacity="0.22"/>
        <path class="logo-path-a" d="M9 34 C14 30 16 24 20 20 S28 14 34 11" stroke="url(#${gid})" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path class="logo-path-b" d="M9 34 L17 28 L24 31 L34 22 L40 18" stroke="url(#${gid})" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
        <circle class="logo-pulse-dot" cx="40" cy="18" r="3.5" fill="#10b981"/>
        <circle cx="40" cy="18" r="6" fill="none" stroke="#34d399" stroke-width="1" opacity="0.45" class="logo-ring"/>
      </svg>
    </button>
  `;
}
