// Servidor del código personal de Aprende Java: guarda el progreso de quien lo pide, sin cuentas.
//
//   POST   /progreso  { progress }        -> 201 { code, rev }
//   GET    /progreso                      -> 200 { rev, progress }
//   PUT    /progreso  { rev, progress }   -> 200 { rev } · 409 { rev, progress } si otro dispositivo guardó antes
//   DELETE /progreso                      -> 204
//
// El código va en la cabecera Authorization, no en la dirección, para que no quede en historiales ni registros.
// La unión de progresos la hace la web: aquí solo se valida y se evita pisar lo de otro dispositivo (rev).

import { cleanProgress, isObject } from "../../src/lib/progress-data.ts";
import { readCode } from "../../src/lib/personal-code.ts";
import { createCode, hashCode } from "./code.ts";

const DAY = 86_400_000;
export const KEEP_DAYS = 730;
/** Un curso entero ocupa unos 10 KB. */
const MAX_BYTES = 48_000;

interface Row {
	data: string;
	rev: number;
	used_at: number;
}

class HttpError extends Error {
	constructor(
		readonly status: number,
		message: string,
	) {
		super(message);
	}
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
	if (!request.body) throw new HttpError(400, "Falta el progreso.");
	const decoder = new TextDecoder();
	let text = "";
	let size = 0;
	for await (const chunk of request.body as ReadableStream<Uint8Array>) {
		size += chunk.byteLength;
		if (size > MAX_BYTES) throw new HttpError(413, "El progreso ocupa demasiado.");
		text += decoder.decode(chunk, { stream: true });
	}
	text += decoder.decode();
	let body: unknown;
	try {
		body = JSON.parse(text);
	} catch {
		throw new HttpError(400, "Los datos no son válidos.");
	}
	if (!isObject(body) || !isObject(body.progress) || body.progress.v !== 1) throw new HttpError(400, "Los datos no son válidos.");
	return body;
}

async function handle(request: Request, env: Env): Promise<Response> {
	if (new URL(request.url).pathname !== "/progreso") throw new HttpError(404, "No existe.");

	const ip = request.headers.get("CF-Connecting-IP") ?? "local";
	if (!(await env.LIMIT.limit({ key: ip })).success) throw new HttpError(429, "Demasiadas peticiones.");

	if (request.method === "POST") {
		if (!(await env.LIMIT_CREATE.limit({ key: ip })).success) throw new HttpError(429, "Demasiados códigos seguidos.");
		const data = JSON.stringify(cleanProgress((await readBody(request)).progress));
		const code = createCode();
		await env.DB.prepare("INSERT INTO progreso (hash, data, rev, used_at) VALUES (?, ?, 1, ?)")
			.bind(await hashCode(readCode(code)!), data, Date.now())
			.run();
		return Response.json({ code, rev: 1 }, { status: 201 });
	}

	const chars = readCode(request.headers.get("Authorization")?.replace(/^Bearer /, "") ?? "");
	if (!chars) throw new HttpError(401, "El código no es válido.");
	const hash = await hashCode(chars);
	const find = () => env.DB.prepare("SELECT data, rev, used_at FROM progreso WHERE hash = ?").bind(hash).first<Row>();
	const found = (row: Row | null): Row => {
		if (!row) throw new HttpError(404, "Ese código no existe.");
		return row;
	};

	switch (request.method) {
		case "GET": {
			const row = found(await find());
			// Anota que se sigue usando, como mucho una vez al día para no gastar escrituras.
			if (row.used_at < Date.now() - DAY) {
				await env.DB.prepare("UPDATE progreso SET used_at = ? WHERE hash = ?").bind(Date.now(), hash).run();
			}
			return Response.json({ rev: row.rev, progress: JSON.parse(row.data) });
		}
		case "PUT": {
			const body = await readBody(request);
			if (!Number.isInteger(body.rev)) throw new HttpError(400, "Los datos no son válidos.");
			const saved = await env.DB.prepare("UPDATE progreso SET data = ?, rev = rev + 1, used_at = ? WHERE hash = ? AND rev = ? RETURNING rev")
				.bind(JSON.stringify(cleanProgress(body.progress)), Date.now(), hash, body.rev as number)
				.first<{ rev: number }>();
			if (saved) return Response.json({ rev: saved.rev });
			const row = found(await find());
			return Response.json({ rev: row.rev, progress: JSON.parse(row.data) }, { status: 409 });
		}
		case "DELETE":
			await env.DB.prepare("DELETE FROM progreso WHERE hash = ?").bind(hash).run();
			return new Response(null, { status: 204 });
		default:
			throw new HttpError(405, "Método no permitido.");
	}
}

export default {
	async fetch(request, env): Promise<Response> {
		const origin = request.headers.get("Origin") ?? "";
		const allowed = env.ALLOWED_ORIGINS.split(",").includes(origin);
		const cors: Record<string, string> = { Vary: "Origin", "Cache-Control": "no-store" };
		if (allowed) cors["Access-Control-Allow-Origin"] = origin;

		if (request.method === "OPTIONS") {
			return new Response(null, {
				status: 204,
				headers: {
					...cors,
					"Access-Control-Allow-Methods": "GET, POST, PUT, DELETE",
					"Access-Control-Allow-Headers": "Authorization, Content-Type",
					"Access-Control-Max-Age": "86400",
				},
			});
		}

		let response: Response;
		try {
			if (!allowed) throw new HttpError(403, "Origen no permitido.");
			response = await handle(request, env);
		} catch (err) {
			if (err instanceof HttpError) {
				response = Response.json({ error: err.message }, { status: err.status });
			} else {
				console.error(JSON.stringify({ event: "error", method: request.method, message: String(err) }));
				response = Response.json({ error: "Algo ha fallado en el servidor." }, { status: 500 });
			}
		}
		for (const [k, v] of Object.entries(cors)) response.headers.set(k, v);
		return response;
	},

	/** Una vez al mes borra los códigos que llevan dos años sin usarse. */
	async scheduled(_controller, env): Promise<void> {
		const { meta } = await env.DB.prepare("DELETE FROM progreso WHERE used_at < ?")
			.bind(Date.now() - KEEP_DAYS * DAY)
			.run();
		console.log(JSON.stringify({ event: "limpieza", borrados: meta.changes }));
	},
} satisfies ExportedHandler<Env>;
