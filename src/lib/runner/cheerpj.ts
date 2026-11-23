// Motor CheerpJ (Java en el propio navegador con WebAssembly) — PENDIENTE.
//
// Este fichero existe para que cambiar de motor sea cuestión de implementar `run`
// y añadir 'cheerpj' a PUBLIC_JAVA_BACKENDS. Plan:
//   1. Cargar https://cjrtnc.leaningtech.com/4.2/loader.js (CDN comprobada el 23/11/2026).
//   2. await cheerpjInit({ version: 11 }) una sola vez.
//   3. Compilar con javac dentro del navegador:
//        cheerpOSAddStringFile('/str/Main.java', program.source);
//        await cheerpjRunMain('com.sun.tools.javac.Main', '/app/tools.jar', '-d', '/files/', '/str/Main.java');
//      (necesita servir un tools.jar/jdk.compiler compatible junto a la web).
//   4. Ejecutar: await cheerpjRunMain(program.mainClass, '/files/') capturando System.out.
//   5. Devolver { status, stdout, stderr, compileOutput, exitCode } igual que los otros motores.
// Ventaja: sin servidor ni límites de terceros. Inconveniente: ~20 MB de descarga la primera vez.
// Revisa la licencia de CheerpJ antes de usarlo (gratis para proyectos no comerciales).

import { BackendUnavailableError, type JavaBackend } from './types';

export const cheerpj: JavaBackend = {
  id: 'cheerpj',
  label: 'CheerpJ (en el navegador)',
  async run() {
    throw new BackendUnavailableError('cheerpj', 'El motor CheerpJ todavía no está implementado');
  },
};
