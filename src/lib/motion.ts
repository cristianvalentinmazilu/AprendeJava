// Animaciones hechas desde JavaScript. La hoja de estilos ya respeta «reducir movimiento»,
// pero `element.animate()` y el desplazamiento suave hay que comprobarlos aquí.

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const scrollBehavior = (): ScrollBehavior => (reducedMotion() ? 'auto' : 'smooth');

/** El texto nuevo entra con un fundido corto. */
export function fadeIn(el: Element | null | undefined) {
  if (!el || reducedMotion()) return;
  el.animate({ opacity: [0, 1], translate: ['0 4px', '0 0'] }, { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
}

/** Descubre la salida de arriba abajo, como cuando la escribe una terminal. */
export function printOut(el: Element | null | undefined) {
  if (!el || reducedMotion()) return;
  const lines = Math.min(12, Math.max(1, (el.textContent ?? '').split('\n').length));
  el.animate(
    { clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0 0)'] },
    { duration: 120 + lines * 45, easing: `steps(${lines + 1}, end)` },
  );
}
