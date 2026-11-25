// Moka, la mascota: una taza de café esmaltada con vapor. Dibujo original en SVG.
// Se usa desde Astro (componente Moka.astro) y desde el navegador (mensajes dinámicos).
// Los colores salen de variables CSS, así cambia sola con el modo claro/oscuro.

import type { Mood } from './explain';

export function mokaSvg(mood: Mood = 'normal', className = 'moka'): string {
  return `<svg class="${className}" data-mood="${mood}" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <g class="steam" fill="none" stroke="var(--steam)" stroke-width="3" stroke-linecap="round">
    <path d="M34 27c-5-5 5-8 0-14"/>
    <path d="M46 25c-5-6 6-9 0-17"/>
    <path d="M58 27c-5-5 5-8 0-14"/>
  </g>
  <path d="M74 47c15 0 15 25 0 25" fill="none" stroke="var(--ink)" stroke-width="10" stroke-linecap="round"/>
  <path d="M74 47c15 0 15 25 0 25" fill="none" stroke="var(--mug-rim)" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M18 36h56v38c0 11-7 16-16 16H34c-9 0-16-5-16-16z" fill="var(--mug)" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M64 38h8.7v36c0 9-5 13.7-12 14.6 3-3.5 3.3-8 3.3-14.6z" fill="var(--mug-shade)"/>
  <path d="M27 79.5l2.6-1.8 2.4 2.2-1.5 3-3.2-.4z" fill="var(--mug-face)" opacity=".7"/>
  <ellipse cx="46" cy="36" rx="28.5" ry="6.5" fill="var(--mug-rim)" stroke="var(--ink)" stroke-width="2.5"/>
  <ellipse cx="46" cy="36.6" rx="23" ry="3.6" fill="var(--coffee)"/>
  <g class="face">
    <g class="m-normal">
      <ellipse cx="37" cy="58" rx="3" ry="4" fill="var(--mug-face)"/>
      <ellipse cx="55" cy="58" rx="3" ry="4" fill="var(--mug-face)"/>
      <path d="M41 67q5 4.5 10 0" fill="none" stroke="var(--mug-face)" stroke-width="2.5" stroke-linecap="round"/>
      <ellipse cx="30.5" cy="65" rx="4" ry="2.4" fill="var(--cheek)"/>
      <ellipse cx="61.5" cy="65" rx="4" ry="2.4" fill="var(--cheek)"/>
    </g>
    <g class="m-feliz">
      <path d="M33 59.5q4-6 8 0M51 59.5q4-6 8 0" fill="none" stroke="var(--mug-face)" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M39.5 65.5h13q-1.5 7.5-6.5 7.5t-6.5-7.5z" fill="var(--mug-face)" stroke="var(--mug-face)" stroke-width="1.5" stroke-linejoin="round"/>
      <ellipse cx="30" cy="65" rx="4" ry="2.4" fill="var(--cheek)"/>
      <ellipse cx="62" cy="65" rx="4" ry="2.4" fill="var(--cheek)"/>
    </g>
    <g class="m-pensando">
      <ellipse cx="38" cy="57" rx="3" ry="4" fill="var(--mug-face)"/>
      <ellipse cx="56" cy="57" rx="3" ry="4" fill="var(--mug-face)"/>
      <path d="M33 49.5l8-2.5M51 47.5l8 1.5" fill="none" stroke="var(--mug-face)" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M43 68.5h9" fill="none" stroke="var(--mug-face)" stroke-width="2.5" stroke-linecap="round"/>
      <ellipse cx="30.5" cy="64" rx="4" ry="2.4" fill="var(--cheek)"/>
    </g>
    <g class="m-preocupada">
      <ellipse cx="37" cy="58.5" rx="3" ry="3.6" fill="var(--mug-face)"/>
      <ellipse cx="55" cy="58.5" rx="3" ry="3.6" fill="var(--mug-face)"/>
      <path d="M32.5 53l8-3M59.5 53l-8-3" fill="none" stroke="var(--mug-face)" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M39.5 69.5q3-3 6 0t6 0" fill="none" stroke="var(--mug-face)" stroke-width="2.5" stroke-linecap="round"/>
    </g>
  </g>
</svg>`;
}
