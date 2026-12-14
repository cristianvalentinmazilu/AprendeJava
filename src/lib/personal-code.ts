// Código personal: MOKA- y 16 caracteres. Lo crea el servidor (servidor/) y lo escribe el alumno a mano,
// así que se aceptan minúsculas, espacios y las confusiones típicas (O por 0, I o L por 1).

/** Los 16 caracteres del código, o null si no tiene la forma correcta. */
export function readCode(text: string): string | null {
  const chars = text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^M[O0]KA(?=.{16}$)/, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  return /^[0-9A-HJKMNP-TV-Z]{16}$/.test(chars) ? chars : null;
}

export const formatCode = (chars: string) => `MOKA-${chars.match(/.{4}/g)!.join('-')}`;
