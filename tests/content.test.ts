// Errores de contenido que el esquema no detecta.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';

const dir = new URL('../src/content/', import.meta.url).pathname;
const lessons = ['basico', 'intermedio', 'avanzado'].flatMap((b) =>
  readdirSync(`${dir}lecciones/${b}`).map((f) => {
    const text = readFileSync(`${dir}lecciones/${b}/${f}`, 'utf8');
    return { slug: f.replace('.mdx', ''), text, data: parse(/^---\n([\s\S]*?)\n---\n/.exec(text)![1]) };
  }),
);
const unique = (ids: string[], where: string) => assert.equal(new Set(ids).size, ids.length, `ids repetidos en ${where}`);

test('exámenes: respuestas dentro de rango e ids únicos', () => {
  for (const f of readdirSync(`${dir}examenes`)) {
    const { questions = [] } = parse(readFileSync(`${dir}examenes/${f}`, 'utf8'));
    unique(questions.map((q: any) => q.id), f);
    for (const q of questions) {
      assert.ok(q.answer >= 0 && q.answer < q.options.length, `${f}: ${q.id}`);
      unique(q.options.map(String), `${f}: ${q.id}`);
    }
  }
});

test('lecciones: retos únicos, con pistas, y explicación inicial', () => {
  for (const l of lessons) {
    unique((l.data.exercises ?? []).map((e: any) => e.id), l.slug);
    if (l.data.status === 'borrador') continue;
    assert.match(l.text, /<Explicacion/, l.slug);
    for (const e of l.data.exercises) assert.ok(e.hints?.length, `${l.slug}: ${e.id} sin pistas`);
  }
});

test('glosario: ids únicos y lecciones que existen', () => {
  const terms = parse(readFileSync(`${dir}glosario.yaml`, 'utf8'));
  unique(terms.map((t: any) => t.id), 'glosario');
  const slugs = new Set(lessons.map((l) => l.slug));
  for (const t of terms) if (t.lesson) assert.ok(slugs.has(t.lesson), `${t.id}: ${t.lesson}`);
});
