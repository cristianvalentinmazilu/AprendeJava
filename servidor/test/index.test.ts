import { env, exports } from "cloudflare:workers";
import { beforeAll, expect, it } from "vite-plus/test";
import schema from "../migrations/0001_progreso.sql?raw";
import { readCode } from "../../src/lib/personal-code.ts";
import { createCode, hashCode } from "../src/code.ts";
import worker, { KEEP_DAYS } from "../src/index.ts";

const ORIGIN = "https://cristianvalentinmazilu.github.io";
const progress = (over: object = {}) => ({ v: 1, exercises: {}, read: {}, exams: {}, missed: {}, fixed: {}, reviews: {}, reset: 0, ...over });

function call(method: string, code?: string, body?: unknown, origin = ORIGIN) {
	const headers: Record<string, string> = { Origin: origin };
	if (code) headers.Authorization = `Bearer ${code}`;
	if (body !== undefined) headers["Content-Type"] = "application/json";
	return exports.default.fetch("https://api.test/progreso", { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
const create = async (p = progress()) => (await (await call("POST", undefined, { progress: p })).json()) as { code: string; rev: number };

beforeAll(async () => {
	await env.DB.prepare(schema.replace(/^--.*$/gm, "").trim().replace(/;$/, "")).run();
});

it("el código se puede escribir de cualquier manera", () => {
	const code = createCode();
	expect(code).toMatch(/^MOKA(-[0-9A-HJKMNP-TV-Z]{4}){4}$/);
	const chars = readCode(code);
	expect(readCode(code.toLowerCase().replace(/-/g, " "))).toBe(chars);
	expect(readCode(code.slice(5))).toBe(chars);
	expect(readCode("moka-oOiI-lL00-ABCD-EFGH")).toBe("00111100ABCDEFGH");
	for (const bad of ["", "MOKA", "MOKA-1234", `${code}-0000`, "MOKA-UUUU-UUUU-UUUU-UUUU"]) expect(readCode(bad)).toBeNull();
});

it("crea, lee y guarda", async () => {
	const { code, rev } = await create(progress({ exercises: { "a/1": 5 } }));
	expect(rev).toBe(1);
	expect((await call("PUT", code, { rev: 1, progress: progress({ exercises: { "a/1": 5, "a/2": 6 } }) })).status).toBe(200);
	const got = await call("GET", code);
	expect(got.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
	expect(await got.json()).toEqual({ rev: 2, progress: progress({ exercises: { "a/1": 5, "a/2": 6 } }) });
});

it("si otro dispositivo guardó antes, no lo pisa y devuelve lo suyo", async () => {
	const { code } = await create();
	const mine = progress({ exercises: { "a/1": 5 } });
	await call("PUT", code, { rev: 1, progress: mine });
	const late = await call("PUT", code, { rev: 1, progress: progress() });
	expect(late.status).toBe(409);
	expect(await late.json()).toEqual({ rev: 2, progress: mine });
});

it("borra del todo", async () => {
	const { code } = await create();
	expect((await call("DELETE", code)).status).toBe(204);
	expect((await call("GET", code)).status).toBe(404);
	expect((await call("PUT", code, { rev: 1, progress: progress() })).status).toBe(404);
});

it("en la base de datos no está el código", async () => {
	const { code } = await create();
	const { results } = await env.DB.prepare("SELECT * FROM progreso").all();
	expect(JSON.stringify(results)).not.toContain(readCode(code));
	expect(results.map((r) => r.hash)).toContain(await hashCode(readCode(code)!));
});

it("rechaza lo que no es válido", async () => {
	expect((await call("GET")).status).toBe(401);
	expect((await call("GET", "MOKA-1")).status).toBe(401);
	expect((await call("GET", createCode())).status).toBe(404);
	expect((await call("POST", undefined, { progress: "x" })).status).toBe(400);
	expect((await call("POST", undefined, { progress: { v: 1, x: "a".repeat(60_000) } })).status).toBe(413);
	expect((await call("PATCH", createCode())).status).toBe(405);
	const other = await call("POST", undefined, { progress: progress() }, "https://otra.web");
	expect(other.status).toBe(403);
	expect(other.headers.get("Access-Control-Allow-Origin")).toBeNull();
});

it("guarda solo los datos del progreso", async () => {
	const { code } = await create({ ...progress(), nombre: "Ana" } as never);
	expect(await (await call("GET", code)).text()).not.toContain("Ana");
});

it("la limpieza borra solo lo que lleva dos años sin usarse", async () => {
	const [old, recent] = [await create(), await create()];
	const age = async (code: string, days: number) =>
		env.DB.prepare("UPDATE progreso SET used_at = ? WHERE hash = ?").bind(Date.now() - days * 86_400_000, await hashCode(readCode(code)!)).run();
	await age(old.code, KEEP_DAYS + 1);
	await age(recent.code, KEEP_DAYS - 1);
	await worker.scheduled({ cron: "", scheduledTime: Date.now(), noRetry() {} }, env);
	expect((await call("GET", old.code)).status).toBe(404);
	expect((await call("GET", recent.code)).status).toBe(200);
	// Leerlo cuenta como uso: vuelve a tener dos años por delante.
	const row = await env.DB.prepare("SELECT used_at FROM progreso WHERE hash = ?").bind(await hashCode(readCode(recent.code)!)).first<{ used_at: number }>();
	expect(row!.used_at).toBeGreaterThan(Date.now() - 60_000);
});

it("frena a quien crea códigos sin parar", async () => {
	const statuses: number[] = [];
	for (let i = 0; i < 45; i++) statuses.push((await call("POST", undefined, { progress: progress() })).status);
	expect(statuses).toContain(429);
});
