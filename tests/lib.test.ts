import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeCert, encodeCert, linkedInUrl } from '../src/lib/certificate.ts';
import { normalizeOutput, requirementMet } from '../src/lib/check.ts';
import { explainCompileError, explainRuntimeError } from '../src/lib/explain.ts';
import { certificatePercent } from '../src/lib/progress.ts';
import { isFragment, mapLines, parseTestOutput, prepareProgram } from '../src/lib/runner/prepare.ts';

test('los requisitos ignoran comentarios y textos', () => {
  assert.equal(requirementMet('// for\nString s = "for";', 'for'), false);
  assert.equal(requirementMet('String.format("x")', 'for'), false);
  assert.equal(requirementMet('} else\n  if (a) {', 'else if'), true);
  assert.equal(requirementMet('x+=1', '+='), true);
});

test('la salida se compara sin espacios finales', () => {
  assert.equal(normalizeOutput('a  \r\nb\n\n'), 'a\nb');
});

test('los fragmentos se envuelven y los errores apuntan a la línea del alumno', () => {
  const p = prepareProgram('import java.util.List;\nint x = 1;');
  assert.ok(p.wrapped);
  assert.equal(p.source.split('\n')[2], 'int x = 1;');
  assert.equal(mapLines('./Main.java:3: error', p), 'Main.java:2: error');
});

test('llaves en textos y clases locales', () => {
  assert.equal(isFragment('String s = "class X {";'), true);
  assert.equal(isFragment('record P(int x) {}\nSystem.out.println(new P(1));'), true);
  assert.equal(isFragment('import java.util.*;\npublic class Main { char c = \'}\'; }'), false);
});

test('los tests no mueven las líneas del alumno', () => {
  const code = 'public class Main {\n  static int f() { return 1; }\n}';
  const p = prepareProgram(code, [{ call: 'Main.f()', expected: '1' }]);
  assert.deepEqual(p.source.split('\n').slice(0, 2), code.split('\n').slice(0, 2));
  assert.equal(parseTestOutput('hola\n@@AJ-OK@@f\n@@AJ-FIN@@').finished, true);
});

test('Moka explica los errores típicos sin el mensaje genérico', () => {
  const messages = `package system does not exist
package java.utl does not exist
')' or ',' expected
'}' expected
'[' expected
incompatible types: missing return value
class Main is already defined in package unnamed package
array dimension missing
illegal initializer for int
call to super must be first statement in constructor
no suitable method found for println(int,int)
no suitable constructor found for Perro(no arguments)
Animal is abstract; cannot be instantiated
area() in Circulo cannot implement area() in Figura
duplicate case label
'void' type not allowed here
cannot inherit from final Animal
method does not override or implement a method from a supertype
unexpected type
exception IOException is never thrown in body of corresponding try statement
'catch' without 'try'
'try' without 'catch', 'finally' or resource declarations
local variables referenced from a lambda expression must be final or effectively final
modifier private not allowed here
malformed floating-point literal
unclosed comment
orphaned case
';' expected
missing return statement`.split('\n');
  for (const m of messages) {
    const e = explainCompileError(`Main.java:3: error: ${m}\n  x\n  ^\n1 error`);
    assert.notEqual(e.title, 'No compila', m);
    assert.equal(e.line, 3);
    assert.doesNotMatch(e.html, /undefined|\$\{/, m);
  }
  assert.match(explainCompileError('Main.java:1: error: package system does not exist\n x\n ^').html, /System/);
  assert.match(explainRuntimeError('Exception in thread "main" java.lang.ArithmeticException: / by zero\n\tat Main.main(Main.java:4)').title, /línea 4/);
});

test('el certificado viaja en el enlace con tildes', () => {
  const c = { n: 'Íñigo Muñoz', d: '2026-12-13', i: 'AJ-1234-ABCD' };
  assert.deepEqual(decodeCert(encodeCert(c)), c);
  assert.equal(decodeCert('basura'), null);
  assert.match(linkedInUrl(c, 'https://x.test/#a'), /issueMonth=12/);
});

test('con medio curso publicado no se llega al 100 %', () => {
  const s = { exercisesSolved: 10, exercisesTotal: 10, lessonsComplete: 2, lessonsTotal: 2, examsPassed: 1, examsTotal: 1 };
  assert.equal(certificatePercent(s, 0.5), 50);
  assert.equal(certificatePercent(s, 1), 100);
});
