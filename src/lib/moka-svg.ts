// Moka, la mascota: una taza de café color crema con su platillo. Dibujo en SVG.
// Se usa desde Astro (componente Moka.astro) y desde el navegador (mensajes dinámicos).
// Los colores salen de variables CSS y las animaciones de src/styles/moka.css (según data-mood).
// Sin degradados ni clip-path: necesitan id y Moka puede salir varias veces en la misma página.

import type { Mood } from './explain';

const eye = (x: number, y: number) => `<g class="eye">
        <ellipse cx="${x}" cy="${y}" rx="3.3" ry="4" fill="var(--mug-face)"/>
        <circle cx="${x - 1}" cy="${y - 1.5}" r="1.1" fill="#fff"/>
      </g>`;

const line = (d: string, width = 1.6) =>
  `<path d="${d}" fill="none" stroke="var(--mug-face)" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

const cheeks = `<ellipse cx="32.5" cy="63.5" rx="4" ry="2.3" fill="var(--cheek)"/>
      <ellipse cx="64.5" cy="63.5" rx="4" ry="2.3" fill="var(--cheek)"/>`;

const HANDLE = 'M75 45.5C83 41 91 44.5 91 52C91 62 81 66 71.5 68.5';

export function mokaSvg(mood: Mood = 'normal', className = 'moka'): string {
  return `<svg class="${className}" data-mood="${mood}" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <ellipse class="shadow" cx="48.7" cy="84" rx="34" ry="7.5" fill="var(--mug-shadow)"/>
  <g stroke="var(--mug-line)" stroke-width="1.6">
    <path d="M26 82c5 8.5 40 8.5 45.5 0z" fill="var(--mug-shade)"/>
    <ellipse cx="48.7" cy="75" rx="36.5" ry="10.8" fill="var(--mug)"/>
  </g>
  <ellipse cx="48.7" cy="74.3" rx="32.5" ry="8.3" fill="var(--mug-shade)" opacity=".6"/>
  <g class="cup">
    <g class="steam" fill="var(--steam)">
      <path d="M41 19.5C38.8 22 40 25 42.5 27.5C45 30.5 43 33 41.8 35C40.3 32 42.5 31 41.5 29C40 26.5 36.5 23.5 41 19.5z"/>
      <path d="M49 12C45.5 16 46.5 20.5 50 25C53.5 29.5 51 34 49 38C45.5 34.5 49.5 31.5 48.5 28C47.5 24 41 19 49 12z"/>
      <path d="M55.8 17.8C53.6 21 55 23.5 57 26C59.5 29 57 32 54.3 33.6C55.2 31 56.5 29.8 55.5 27.8C54 25 51.8 21.5 55.8 17.8z"/>
    </g>
    <path d="${HANDLE}" fill="none" stroke="var(--mug-line)" stroke-width="8" stroke-linecap="round"/>
    <path d="${HANDLE}" fill="none" stroke="var(--mug)" stroke-width="4.8" stroke-linecap="round"/>
    <path d="M20 37.5C20 56 24 67 33 75.5Q38 80.5 48.5 80.5Q59 80.5 64 75.5C73 67 77 56 77 37.5z" fill="var(--mug)"/>
    <path d="M68 42L76.8 40C76.5 57 72.5 67.5 64 75.5Q59 80.5 48.5 80.5Q41 80.5 36.5 78C58 77 68 63 68 42z" fill="var(--mug-shade)"/>
    <path d="M27 47.5C27 53 27.6 56 28.6 59.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".75"/>
    <path d="M20 37.5C20 56 24 67 33 75.5Q38 80.5 48.5 80.5Q59 80.5 64 75.5C73 67 77 56 77 37.5" fill="none" stroke="var(--mug-line)" stroke-width="1.6"/>
    <ellipse cx="48.5" cy="37.5" rx="28.5" ry="8" fill="var(--mug)" stroke="var(--mug-line)" stroke-width="1.6"/>
    <ellipse cx="48.5" cy="37.5" rx="25" ry="6.2" fill="var(--mug-shade)"/>
    <g class="coffee">
      <path d="M25.6 40Q48.5 32 71.4 40A25 6.2 0 0 1 25.6 40z" fill="var(--coffee)"/>
      <path d="M33 40.3Q39 37.6 46 37.7M53 38Q61 38.3 62 40" fill="none" stroke="var(--coffee-light)" stroke-width="1.1" stroke-linecap="round"/>
    </g>
    <ellipse cx="48.5" cy="37.5" rx="25" ry="6.2" fill="none" stroke="var(--mug-line)" stroke-width="1.2"/>
    <g class="face">
      <g class="m-normal">
      ${cheeks}
      ${eye(37.8, 57.5)}${eye(59.2, 57.5)}
      ${line('M34 50.8Q36.5 48.8 39 49.5M58 49.5Q60.5 48.8 63 50.8', 1.3)}
      ${line('M43.5 64.5Q48.5 69.5 53.5 64.5', 1.8)}
      </g>
      <g class="m-feliz">
      ${cheeks}
      ${line('M34 58.5Q37.8 52.5 41.6 58.5M55.4 58.5Q59.2 52.5 63 58.5', 2.1)}
      <path d="M42 63.5H55Q54 71.5 48.5 71.5T42 63.5z" fill="var(--mug-face)" stroke="var(--mug-face)" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M45 69.8Q48.5 66.8 52 69.8Q50.5 71.3 48.5 71.3T45 69.8z" fill="var(--cheek)"/>
      </g>
      <g class="m-pensando">
      ${cheeks}
      <g class="look">${eye(38.8, 56.8)}${eye(60.2, 56.8)}</g>
      ${line('M34.5 49.5L41 48.5M57.5 46.5Q61 45 64.5 48', 1.5)}
      ${line('M46 66.5Q50 65 53.5 66', 1.8)}
      </g>
      <g class="m-preocupada">
      ${cheeks}
      ${eye(37.8, 58)}${eye(59.2, 58)}
      ${line('M33.5 52L40 49M63.5 52L57 49', 1.5)}
      ${line('M43 68Q46 64.8 48.5 67T54 66.5', 1.8)}
      <path class="sweat" d="M69 48.5Q66 52.5 69 54Q72 52.5 69 48.5z" fill="#7cbbe0"/>
      </g>
    </g>
  </g>
</svg>`;
}
