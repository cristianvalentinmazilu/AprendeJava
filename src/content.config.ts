import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

// Un requisito sobre el código del alumno: texto literal o expresión regular.
const requirement = z.union([
  z.string(),
  z.object({
    pattern: z.string(),
    message: z.string(),
    regex: z.boolean().default(false),
  }),
]);

// Test simple: se evalúa `call` (expresión Java) y se compara con `expected` (otra expresión Java).
const testCase = z.object({
  call: z.string(),
  expected: z.string(),
  label: z.string().optional(),
});

const exercise = z
  .object({
    id: z.string(),
    title: z.string(),
    prompt: z.string(),
    starter: z.string(),
    solution: z.string(),
    expectedOutput: z.string().optional(),
    tests: z.array(testCase).optional(),
    stdin: z.string().optional(),
    mustContain: z.array(requirement).default([]),
    mustNotContain: z.array(requirement).default([]),
    hints: z.array(z.string()).default([]),
  })
  .refine((e) => e.expectedOutput !== undefined || (e.tests?.length ?? 0) > 0, {
    message: 'Cada ejercicio necesita `expectedOutput` o `tests`.',
  });

const lessons = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/lecciones' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    order: z.number(),
    minutes: z.number().default(5),
    // 'borrador' = esqueleto: aparece en el temario como «en preparación».
    status: z.enum(['lista', 'borrador']).default('lista'),
    exercises: z.array(exercise).default([]),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/proyectos' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    block: z.string(),
    order: z.number(),
    minutes: z.number(),
    exercises: z.array(exercise).min(1),
  }),
});

const exams = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/examenes' }),
  schema: z.object({
    block: z.string(),
    title: z.string(),
    description: z.string(),
    status: z.enum(['lista', 'borrador']).default('lista'),
    // Fracción mínima de aciertos para aprobar.
    passScore: z.number().min(0).max(1).default(0.7),
    questions: z
      .array(
        z.object({
          id: z.string(),
          question: z.string(),
          code: z.string().optional(),
          options: z.array(z.string()).min(2),
          answer: z.number().int().min(0),
          explanation: z.string(),
        }),
      )
      .default([]),
  }),
});

const glossary = defineCollection({
  loader: file('./src/content/glosario.yaml'),
  schema: z.object({
    term: z.string(),
    category: z.string(),
    definition: z.string(),
    example: z.string().optional(),
    lesson: z.string().optional(),
    aka: z.array(z.string()).default([]),
  }),
});

export const collections = { lessons, projects, exams, glossary };
