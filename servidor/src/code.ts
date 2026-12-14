// Crear y proteger códigos personales. Cómo se leen está en src/lib/personal-code.ts, que comparte con la web.
import { formatCode } from "../../src/lib/personal-code.ts";

// Alfabeto de Crockford: sin I, L, O ni U, que se confunden al copiarlas a mano.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** 16 caracteres aleatorios: 80 bits, imposible de adivinar probando. */
export function createCode(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	// 256 es múltiplo de 32: todos los caracteres son igual de probables.
	return formatCode([...bytes].map((b) => ALPHABET[b % 32]).join(""));
}

/** La huella es lo único que se guarda. */
export async function hashCode(chars: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chars));
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
