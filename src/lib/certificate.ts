// Certificado: se crea en el navegador (no hay servidor). Se guarda en localStorage y se
// comparte con un enlace que lleva los datos en el hash (#…), que nunca llega a ningún servidor.

const KEY = 'aprende-java:certificado';

export interface CertData {
  /** Nombre */
  n: string;
  /** Fecha ISO (aaaa-mm-dd) */
  d: string;
  /** Código */
  i: string;
}

export function loadCert(): CertData | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CertData) : null;
  } catch {
    return null;
  }
}

export function saveCert(c: CertData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* sin almacenamiento */
  }
}

export function newCertId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `AJ-${hex.slice(0, 4)}-${hex.slice(4)}`;
}

export function encodeCert(c: CertData): string {
  const bytes = new TextEncoder().encode(JSON.stringify(c));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeCert(s: string): CertData | null {
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0))));
    if (typeof data?.n === 'string' && typeof data?.d === 'string' && typeof data?.i === 'string') return data;
  } catch {
    /* enlace dañado */
  }
  return null;
}

export const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

export function fillCertificate(root: ParentNode, c: CertData) {
  const set = (sel: string, v: string) => {
    const el = root.querySelector(sel);
    if (el) el.textContent = v;
  };
  set('[data-cert-name]', c.n);
  set('[data-cert-date]', formatDate(c.d));
  set('[data-cert-id]', c.i);
  root.querySelector('[data-cert]')?.removeAttribute('data-preview');
}

export function linkedInUrl(c: CertData, certUrl: string): string {
  const [y, m] = c.d.split('-');
  const p = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: 'Aprende Java, de básico a avanzado',
    organizationName: 'Aprende Java',
    issueYear: y,
    issueMonth: String(Number(m)),
    certUrl,
    certId: c.i,
  });
  return `https://www.linkedin.com/profile/add?${p.toString()}`;
}
