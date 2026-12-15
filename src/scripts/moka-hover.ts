// Moka salta al pasar el ratón. No se hace con :hover porque al salir el puntero
// el navegador quitaría la animación a medias; así, el salto siempre termina.

import { reducedMotion } from '../lib/motion';

const RISE = 'cubic-bezier(0.2, 0.7, 0.4, 1)';
const FALL = 'cubic-bezier(0.6, 0, 0.8, 0.4)';

const cupJump: Keyframe[] = [
  { transform: 'none', easing: 'ease' },
  { offset: 0.16, transform: 'scale(1.1, 0.86)', easing: RISE },
  { offset: 0.44, transform: 'translateY(-15px) rotate(5deg) scale(0.95, 1.07)', easing: FALL },
  { offset: 0.68, transform: 'scale(1.12, 0.84)', easing: 'ease' },
  { offset: 0.84, transform: 'scale(0.97, 1.04)', easing: 'ease' },
  { transform: 'none' },
];

const shadowJump: Keyframe[] = [
  { transform: 'none', easing: 'ease' },
  { offset: 0.44, transform: 'scale(0.88)', easing: 'ease' },
  { offset: 0.68, transform: 'none' },
  { transform: 'none' },
];

// Un solo oyente para toda la página: los mensajes de Moka se crean sobre la marcha.
document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse' || !(e.target instanceof Element)) return;
  const area = e.target.closest('.brand, .moka');
  // Moverse por dentro de la zona no cuenta como entrar.
  if (!area || (e.relatedTarget instanceof Node && area.contains(e.relatedTarget))) return;
  const cup = area.querySelector('.cup');
  // Si ya está saltando o haciendo otro gesto, se deja acabar.
  if (!cup || cup.getAnimations().length || reducedMotion()) return;
  cup.animate(cupJump, 900);
  area.querySelector('.shadow')?.animate(shadowJump, 900);
});
