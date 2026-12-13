// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { runnableCodeTransformer } from './src/lib/shiki-runnable.mjs';

// En GitHub Actions estas variables las rellena el workflow (actions/configure-pages).
// En local se usan los valores por defecto.
// BASE_PATH vacío (dominio propio) significa la raíz.
const site = process.env.SITE_URL || 'https://cristianvalentinmazilu.github.io';
const base = process.env.BASE_PATH === undefined ? '/aprende-java' : process.env.BASE_PATH || '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  integrations: [mdx()],
  markdown: {
    shikiConfig: {
      // Los colores salen de variables CSS (src/styles/code.css), así el modo claro/oscuro es automático.
      theme: 'css-variables',
      transformers: [runnableCodeTransformer()],
    },
  },
});
