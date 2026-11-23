// Transformer de Shiki: marca los bloques ```java run para que el cliente
// les añada el botón «Ejecutar».
//
// Uso en Markdown/MDX:
//   ```java run                -> ejemplo ejecutable
//   ```java run title="Main.java"
//   ```java run stdin="Ana"    -> entrada estándar para el programa
//   ```java run error          -> ejemplo que falla a propósito (Moka lo explica)

/** @param {string} raw */
function parseMeta(raw) {
  /** @type {Record<string, string | true>} */
  const out = {};
  const re = /(\w+)(?:="([^"]*)")?/g;
  let m;
  while ((m = re.exec(raw))) out[m[1]] = m[2] ?? true;
  return out;
}

export function runnableCodeTransformer() {
  return {
    name: 'aprende-java:runnable',
    /** @param {any} node */
    pre(node) {
      // @ts-ignore - `this` es el contexto del transformer de Shiki
      const raw = this.options.meta?.__raw;
      if (!raw) return;
      const meta = parseMeta(raw);
      if (meta.title) node.properties['data-title'] = String(meta.title);
      if (!meta.run) return;
      node.properties['data-run'] = '';
      if (typeof meta.stdin === 'string') node.properties['data-stdin'] = meta.stdin.replace(/\\n/g, '\n');
      if (meta.error) node.properties['data-expect-error'] = '';
    },
  };
}
