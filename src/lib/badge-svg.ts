// Insignia de logro: un sello circular de tinta, como los que se ponen en los cuadernos.

const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function badgeSvg(label: string, title: string, unlocked: boolean, size = 112): string {
  const ink = unlocked ? 'var(--red)' : 'var(--line-strong)';
  const id = `b${Math.random().toString(36).slice(2, 8)}`;
  return `<svg class="badge-svg" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="${escapeXml(
    `${title}${unlocked ? '' : ' (bloqueado)'}`,
  )}">
  <defs><path id="${id}" d="M60 60m-42 0a42 42 0 1 1 84 0a42 42 0 1 1 -84 0"/></defs>
  <g transform="rotate(-10 60 60)" fill="none" stroke="${ink}">
    <circle cx="60" cy="60" r="55" stroke-width="3"/>
    <circle cx="60" cy="60" r="49" stroke-width="1.5" stroke-dasharray="${unlocked ? '0' : '4 4'}"/>
    <circle cx="60" cy="60" r="30" stroke-width="2"/>
  </g>
  <g transform="rotate(-10 60 60)">
    <text font-family="var(--font-sans)" font-size="10.5" font-weight="800" letter-spacing="1.5" fill="${ink}">
      <textPath href="#${id}" startOffset="25%" text-anchor="middle">${escapeXml(title.toUpperCase())}</textPath>
    </text>
    <text x="60" y="${label.length > 2 ? 66 : 70}" text-anchor="middle" font-family="var(--font-mono)" font-weight="700"
      font-size="${label.length > 2 ? 17 : 24}" fill="${ink}">${escapeXml(label)}</text>
  </g>
</svg>`;
}
