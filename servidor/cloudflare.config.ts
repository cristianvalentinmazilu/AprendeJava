import { bindings, defineConfig, triggers } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

const SITE = "https://cristianvalentinmazilu.github.io";
const LOCAL = "http://localhost:4321";

// No es secreto: sin iniciar sesión en la cuenta no sirve de nada. En local (cf dev) se usa una base aparte.
const DATABASE_ID = "6a9e9aae-8a66-42fe-bcab-29329373398b";

export default defineConfig(({ mode }) => ({
	worker: {
		name: "aprende-java-progreso",
		compatibilityDate: "2026-12-08",
		entrypoint,
		env: {
			DB: bindings.d1({ id: DATABASE_ID, name: "aprende-java-progreso" }),
			// Por dirección IP. Holgado a propósito: en un aula todos salen por la misma.
			LIMIT: bindings.rateLimit({ namespace: "4201", simple: { limit: 300, period: 60 } }),
			LIMIT_CREATE: bindings.rateLimit({ namespace: "4202", simple: { limit: 40, period: 60 } }),
			// Solo `cf dev` (modo development) acepta la web en local.
			ALLOWED_ORIGINS: bindings.text(mode === "development" ? `${SITE},${LOCAL}` : SITE),
		},
		triggers: [triggers.scheduled({ schedule: "0 4 1 * *" })],
		// Solo los avisos que escribe el código: sin registrar cada visita, por privacidad.
		observability: { enabled: true, logs: { enabled: true, invocationLogs: false } },
	},
}));
