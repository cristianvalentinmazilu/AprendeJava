// Moka traduce los errores de Java a castellano sencillo.
// Recibe la salida ya «mapeada» (números de línea del alumno) y devuelve una explicación corta.

export type Mood = 'normal' | 'feliz' | 'pensando' | 'preocupada';

export interface Explanation {
  mood: Mood;
  title: string;
  /** HTML seguro (todo se escapa; los `backticks` se convierten en <code>). */
  html: string;
  line: number | null;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Escapa el texto y convierte `código` en <code>código</code>. */
export function md(text: string): string {
  return escapeHtml(text).replace(/`([^`]+)`/g, '<code>$1</code>');
}

const IMPORTS: Record<string, string> = {
  Scanner: 'java.util.Scanner',
  ArrayList: 'java.util.ArrayList',
  List: 'java.util.List',
  HashMap: 'java.util.HashMap',
  Map: 'java.util.Map',
  HashSet: 'java.util.HashSet',
  Set: 'java.util.Set',
  Arrays: 'java.util.Arrays',
  Random: 'java.util.Random',
  LinkedList: 'java.util.LinkedList',
  Collections: 'java.util.Collections',
  Iterator: 'java.util.Iterator',
  Optional: 'java.util.Optional',
  Collectors: 'java.util.stream.Collectors',
  Stream: 'java.util.stream.Stream',
  LocalDate: 'java.time.LocalDate',
  Files: 'java.nio.file.Files',
  Path: 'java.nio.file.Path',
  IOException: 'java.io.IOException',
};

const CASE_FIXES: Record<string, string> = {
  system: 'System',
  string: 'String',
  Int: 'int',
  Double: 'double',
  scanner: 'Scanner',
  math: 'Math',
  integer: 'Integer',
  println: 'System.out.println',
};

interface CompileError {
  line: number | null;
  inHarness: boolean;
  message: string;
  sourceLine: string;
  details: string;
}

/** Extrae el primer error de la salida de javac. */
export function parseCompileError(output: string): CompileError | null {
  const re = /(?:^|\n)[\w$]+\.java:(\d+|\(comprobador\)): error: ([^\n]+)\n?([\s\S]*?)(?=\n[\w$]+\.java:|\n\d+ errors?|$)/;
  const m = re.exec(output);
  if (!m) return null;
  const [, lineText, message, rest] = m;
  const restLines = rest.split('\n');
  return {
    line: /^\d+$/.test(lineText) ? Number(lineText) : null,
    inHarness: lineText === '(comprobador)',
    message: message.trim(),
    sourceLine: (restLines[0] ?? '').trim(),
    details: rest,
  };
}

function detail(details: string, key: string): string | null {
  const m = new RegExp(`${key}:\\s*(.+)`).exec(details);
  return m ? m[1].trim() : null;
}

function explainCannotFind(err: CompileError): string {
  const symbol = detail(err.details, 'symbol') ?? '';
  const [kind, ...rest] = symbol.split(/\s+/);
  const name = rest.join(' ');
  const bare = name.replace(/\(.*$/, '');

  if (err.inHarness) {
    return `El comprobador busca \`${name || bare}\` y no lo encuentra. Revisa que se llame exactamente así (mayúsculas incluidas), que esté dentro de la clase correcta, que no sea \`private\` y que reciba los parámetros que pide el enunciado.`;
  }
  if (CASE_FIXES[bare]) {
    return `Java no conoce \`${bare}\`. ¿Querías decir \`${CASE_FIXES[bare]}\`? Java distingue mayúsculas de minúsculas.`;
  }
  if (kind === 'class' && IMPORTS[bare]) {
    return `\`${bare}\` es una clase de la biblioteca de Java, pero hay que importarla. Añade al principio del fichero: \`import ${IMPORTS[bare]};\``;
  }
  if (kind === 'class') {
    return `Java no encuentra la clase \`${bare}\`. Revisa cómo está escrita (las clases empiezan por mayúscula) o, si es de la biblioteca, que tengas su \`import\`.`;
  }
  if (kind === 'method') {
    return `No existe ningún método \`${name}\` en ese sitio. Comprueba el nombre (mayúsculas incluidas) y que le pasas el número y el tipo de datos que espera.`;
  }
  return `Java no conoce ninguna variable llamada \`${bare}\`. Asegúrate de declararla antes de usarla (por ejemplo \`int ${bare} = 0;\`), de que está escrita igual y de que la usas dentro del bloque \`{ }\` donde se declaró.`;
}

const COMPILE_RULES: { test: RegExp; title: string; explain: (m: RegExpExecArray, e: CompileError) => string }[] = [
  {
    test: /^cannot find symbol/,
    title: 'Java no reconoce un nombre',
    explain: (_m, e) => explainCannotFind(e),
  },
  {
    test: /^';' expected/,
    title: 'Falta un punto y coma',
    explain: () =>
      'Cada instrucción de Java termina en `;`. Mira el final de la línea que te indico: el símbolo `^` de la consola marca dónde lo echa en falta.',
  },
  {
    test: /^'([)\]])' expected/,
    title: 'Falta cerrar algo',
    explain: (m) => `Falta un \`${m[1]}\` de cierre. Cuenta los que abres y los que cierras en esa línea: deben salir iguales.`,
  },
  {
    test: /^(?:'\(' expected|'\{' expected)/,
    title: 'Falta un paréntesis o una llave',
    explain: () =>
      'Java esperaba un `(` o un `{` en ese punto. Revisa la estructura: `if (condición) { … }`, `for (…; …; …) { … }`.',
  },
  {
    test: /^reached end of file while parsing/,
    title: 'Falta cerrar una llave',
    explain: () => 'El fichero se ha acabado con alguna llave abierta. Cada `{` necesita su `}`: cuéntalas.',
  },
  {
    test: /^class, interface, enum, or record expected/,
    title: 'Hay código fuera de la clase',
    explain: () =>
      'Sobra alguna llave `}` antes de esta línea, así que el código ha quedado fuera de la clase. Revisa que cada `}` cierre lo que toca.',
  },
  {
    test: /^unclosed string literal/,
    title: 'Un texto sin cerrar',
    explain: () => 'Has abierto un texto con `"` y no lo has cerrado. Los textos van entre comillas dobles: `"Hola"`.',
  },
  {
    test: /^(?:unclosed character literal|empty character literal)/,
    title: 'Un char mal escrito',
    explain: () =>
      'Un `char` va entre comillas simples y lleva exactamente un carácter: `\'a\'`. Si quieres un texto, usa comillas dobles: `"hola"`.',
  },
  {
    test: /^illegal character: '(.+)'/,
    title: 'Un carácter extraño',
    explain: (m) =>
      `Java no entiende el carácter \`${m[1]}\`. Suele pasar al copiar código con comillas tipográficas (“ ”). Usa comillas rectas: \`"\`.`,
  },
  {
    test: /^incompatible types: possible lossy conversion from (\w+) to (\w+)/,
    title: 'Se perderían datos',
    explain: (m) =>
      `Pasar de \`${m[1]}\` a \`${m[2]}\` puede perder información (decimales o cifras), y Java no lo hace sin permiso. Si es lo que quieres, usa un cast: \`(${m[2]}) valor\`.`,
  },
  {
    test: /^incompatible types: (String) cannot be converted to (int|double|long)/,
    title: 'Un texto no es un número',
    explain: (m) =>
      `Estás usando un texto donde va un \`${m[2]}\`. Los textos no se convierten solos: usa \`${m[2] === 'int' ? 'Integer.parseInt(texto)' : m[2] === 'double' ? 'Double.parseDouble(texto)' : 'Long.parseLong(texto)'}\`, o quita las comillas si querías escribir un número.`,
  },
  {
    test: /^incompatible types: (\w+) cannot be converted to boolean/,
    title: 'La condición no es verdadera o falsa',
    explain: () =>
      'Las condiciones de `if` y `while` deben dar `true` o `false`. ¿Has escrito `=` (asignar) donde querías `==` (comparar)?',
  },
  {
    test: /^incompatible types: (int|double|boolean|char|long) cannot be converted to String/,
    title: 'Un número no es un texto',
    explain: (m) =>
      `Estás guardando un \`${m[1]}\` en un \`String\`. Para convertirlo usa \`String.valueOf(valor)\` o júntalo con un texto: \`"" + valor\`.`,
  },
  {
    test: /^incompatible types: unexpected return value/,
    title: 'Un método void no devuelve nada',
    explain: () =>
      'Este método es `void`, así que no puede devolver un valor. Quita el valor del `return` o cambia `void` por el tipo que quieres devolver.',
  },
  {
    test: /^incompatible types: (.+) cannot be converted to (.+)/,
    title: 'Tipos que no encajan',
    explain: (m) =>
      `Estás usando un valor de tipo \`${m[1]}\` donde Java espera un \`${m[2]}\`. Revisa el tipo de la variable o lo que devuelve el método.`,
  },
  {
    test: /^variable (\w+) might not have been initialized/,
    title: 'Variable sin valor',
    explain: (m) =>
      `Usas \`${m[1]}\` antes de darle un valor. Inicialízala al declararla (\`int ${m[1]} = 0;\`) o asegúrate de que todos los caminos del programa le asignan uno.`,
  },
  {
    test: /^variable (\w+) is already defined/,
    title: 'Variable repetida',
    explain: (m) =>
      `Ya existe una variable \`${m[1]}\` en este bloque. Si quieres cambiar su valor, no repitas el tipo: escribe \`${m[1]} = …;\` en lugar de \`int ${m[1]} = …;\`.`,
  },
  {
    test: /^missing return statement/,
    title: 'Falta un return',
    explain: () =>
      'El método promete devolver un valor, pero hay algún camino que llega al final sin `return`. Revisa que todos los casos (también el `else`) devuelvan algo.',
  },
  {
    test: /^not a statement/,
    title: 'Esa línea no hace nada',
    explain: () =>
      'Ese código es un valor suelto: Java no sabe qué hacer con él. ¿Falta guardarlo en una variable, imprimirlo o un operador como `++`?',
  },
  {
    test: /^'else' without 'if'/,
    title: 'Un else sin su if',
    explain: () =>
      'Hay un `else` que no va justo detrás de un `if`. Suele pasar por un `;` después de `if (…)` o por llaves mal colocadas.',
  },
  {
    test: /^non-static (method|variable) (.+) cannot be referenced from a static context/,
    title: 'Desde main solo se ve lo static',
    explain: (m) =>
      `\`main\` es \`static\` y \`${m[2]}\` no lo es. O lo declaras \`static\`, o creas un objeto con \`new\` y lo usas a través de él: \`objeto.${m[1] === 'method' ? 'metodo()' : 'atributo'}\`.`,
  },
  {
    test: /^cannot assign a value to final variable (\w+)/,
    title: 'Es una constante',
    explain: (m) => `\`${m[1]}\` es \`final\`: su valor no puede cambiar. Quita \`final\` si necesitas modificarla.`,
  },
  {
    test: /^bad operand types? for (?:binary|unary) operator '(.+)'/,
    title: 'Operador con tipos que no valen',
    explain: (m) =>
      `El operador \`${m[1]}\` no funciona con esos tipos. Por ejemplo, \`&&\` y \`||\` necesitan dos \`boolean\`, y \`-\`, \`*\` o \`/\` no sirven para textos.`,
  },
  {
    test: /^incomparable types: (.+) and (.+)/,
    title: 'No se pueden comparar',
    explain: (m) => `No se puede comparar un \`${m[1]}\` con un \`${m[2]}\`: son tipos distintos.`,
  },
  {
    test: /^unreachable statement/,
    title: 'Código que nunca se ejecuta',
    explain: () => 'Esta línea va después de un `return`, `break` o `continue`, así que nunca llegará a ejecutarse.',
  },
  {
    test: /^method (\w+) in class (\w+) cannot be applied to given types/,
    title: 'Argumentos que no encajan',
    explain: (m, e) => {
      const required = detail(e.details, 'required');
      const found = detail(e.details, 'found');
      return `Llamas a \`${m[1]}\` con datos distintos de los que espera.${required ? ` Espera: \`${required}\`.` : ''}${found ? ` Le pasas: \`${found}\`.` : ''}`;
    },
  },
  {
    test: /^constructor (\w+) in class (\w+) cannot be applied to given types/,
    title: 'El constructor espera otros datos',
    explain: (m, e) => {
      const required = detail(e.details, 'required');
      return `Creas un \`${m[2]}\` con datos distintos de los que pide su constructor.${required ? ` Espera: \`${required}\`.` : ''}`;
    },
  },
  {
    test: /^(\w+) is not abstract and does not override abstract method (\w+)/,
    title: 'Falta implementar un método',
    explain: (m) => `La clase \`${m[1]}\` tiene que implementar el método \`${m[2]}\`, porque se lo exige su interfaz o su clase padre.`,
  },
  {
    test: /^(\w+) has private access in (\w+)/,
    title: 'Es privado',
    explain: (m) =>
      `\`${m[1]}\` es \`private\`: solo se puede usar dentro de la clase \`${m[2]}\`. Accede a través de un método público (un getter).`,
  },
  {
    test: /^(\w+) cannot be dereferenced/,
    title: 'Un primitivo no tiene métodos',
    explain: (m) =>
      `\`${m[1]}\` es un tipo primitivo: no tiene métodos ni atributos, así que no puedes poner un punto detrás. Por ejemplo, \`n.length()\` no existe si \`n\` es un \`int\`.`,
  },
  {
    test: /^array required, but (.+) found/,
    title: 'Eso no es un array',
    explain: (m) => `Usas corchetes \`[ ]\` sobre un \`${m[1]}\`, pero los corchetes solo valen para arrays.`,
  },
  {
    test: /^unreported exception (.+); must be caught or declared to be thrown/,
    title: 'Excepción sin gestionar',
    explain: (m) =>
      `Este código puede lanzar \`${m[1]}\`. Java te obliga a decidir qué hacer: rodéalo con \`try { … } catch (${m[1]} e) { … }\` o añade \`throws ${m[1]}\` a la cabecera del método.`,
  },
  {
    test: /^invalid method declaration; return type required/,
    title: 'Falta el tipo de retorno',
    explain: () =>
      'A este método le falta el tipo que devuelve (`void` si no devuelve nada). Si querías un constructor, debe llamarse exactamente igual que la clase.',
  },
  {
    test: /^<identifier> expected/,
    title: 'Código fuera de sitio',
    explain: () =>
      'Java esperaba un nombre en ese punto. Suele pasar cuando hay instrucciones sueltas fuera de un método: deben ir dentro de `main` o de otro método.',
  },
  {
    test: /^illegal start of (expression|type)/,
    title: 'Algo está fuera de sitio',
    explain: () =>
      'Java no esperaba eso aquí. Lo más habitual: una llave `}` que sobra o falta antes de esta línea, o un método escrito dentro de otro método.',
  },
  {
    test: /^integer number too large/,
    title: 'Número demasiado grande',
    explain: () =>
      'Ese número no cabe en un `int` (el máximo es 2147483647). Usa `long` y añade una `L` al final: `5000000000L`.',
  },
  {
    test: /^(?:break outside switch or loop|continue outside of loop)/,
    title: 'break o continue fuera de un bucle',
    explain: () => '`break` y `continue` solo tienen sentido dentro de un bucle (o `break` dentro de un `switch`).',
  },
  {
    test: /^missing method body, or declare abstract/,
    title: 'Método sin cuerpo',
    explain: () => 'Sobra un `;` justo después de la cabecera del método. El cuerpo va entre llaves: `void saludar() { … }`.',
  },
  {
    test: /^variable declaration not allowed here/,
    title: 'Declaración fuera de sitio',
    explain: () => 'No puedes declarar una variable como única instrucción de un `if` o un bucle sin llaves. Añade llaves `{ }`.',
  },
  {
    test: /^class (\w+) is public, should be declared in a file named/,
    title: 'Nombre de clase',
    explain: () => 'En este editor la clase pública que contiene `main` debe llamarse `Main`.',
  },
  {
    test: /^duplicate class: (\w+)/,
    title: 'Clase repetida',
    explain: (m) => `Has declarado dos veces la clase \`${m[1]}\`. Cada clase debe tener un nombre distinto.`,
  },
  {
    test: /^method (\w+)\(.*\) is already defined in class (\w+)/,
    title: 'Método repetido',
    explain: (m) =>
      `Ya existe un método \`${m[1]}\` con esos mismos parámetros en \`${m[2]}\`. Cámbiale el nombre o los parámetros.`,
  },
  {
    test: /^package (\w+) does not exist/,
    title: 'Java no reconoce un nombre',
    explain: (m) => {
      const fix = CASE_FIXES[m[1]] ?? (/^s[yi]s?te?m$/i.test(m[1]) ? 'System' : null);
      return fix
        ? `Java no conoce \`${m[1]}\`. ¿Querías decir \`${fix}\`? Java distingue mayúsculas de minúsculas.`
        : `Java no conoce \`${m[1]}\` y cree que es un paquete. Revisa cómo está escrito lo que va antes del punto.`;
    },
  },
  {
    test: /^package ([\w.]+) does not exist/,
    title: 'Ese paquete no existe',
    explain: (m) =>
      `El \`import\` de \`${m[1]}\` apunta a un paquete que Java no encuentra. Revisa que esté bien escrito, por ejemplo \`import java.util.Scanner;\`.`,
  },
  {
    test: /^'\)' or ',' expected/,
    title: 'Falta cerrar el paréntesis',
    explain: () =>
      `Java esperaba un \`)\` que cierre la llamada o una \`,\` antes del siguiente dato. Si juntas textos, comprueba que no falte un \`+\`.`,
  },
  {
    test: /^'\}' expected|^'\[' expected/,
    title: 'Falta una llave o un corchete',
    explain: () =>
      `Revisa que cada \`{\` y cada \`[\` tengan su pareja. Un array se crea con \`new int[5]\` o con \`{1, 2, 3}\`.`,
  },
  {
    test: /^incompatible types: missing return value/,
    title: 'Falta el valor del return',
    explain: () =>
      `Este método promete devolver algo, así que \`return;\` a secas no vale: escribe el valor detrás.`,
  },
  {
    test: /^class (\w+) is already defined/,
    title: 'Clase repetida',
    explain: (m) =>
      `Ya hay una clase \`${m[1]}\`. Cada clase debe tener un nombre distinto.`,
  },
  {
    test: /^array dimension missing/,
    title: 'Falta el tamaño del array',
    explain: () =>
      `Al crear un array hay que decir cuántas casillas tiene: \`new int[5]\`. O dale los valores directamente: \`{1, 2, 3}\`.`,
  },
  {
    test: /^illegal initializer for (\w+)/,
    title: 'Eso no es un array',
    explain: (m) =>
      `Las llaves \`{ … }\` crean un array, pero la variable es un simple \`${m[1]}\`. Declárala como \`${m[1]}[]\`.`,
  },
  {
    test: /^call to (super|this) must be first statement/,
    title: 'super va primero',
    explain: (m) =>
      `La llamada a \`${m[1]}(…)\` tiene que ser la primera línea del constructor: antes de nada se prepara la parte del padre.`,
  },
  {
    test: /^no suitable method found for (\w+)\((.*)\)/,
    title: 'Argumentos que no encajan',
    explain: (m) =>
      `Existe el método \`${m[1]}\`, pero ninguna de sus versiones acepta \`(${m[2]})\`. Revisa cuántos datos le pasas y de qué tipo.`,
  },
  {
    test: /^no suitable constructor found for (\w+)\((.*)\)/,
    title: 'El constructor espera otros datos',
    explain: (m) =>
      `Ningún constructor de \`${m[1]}\` acepta \`(${m[2] === 'no arguments' ? '' : m[2]})\`. Revisa cuántos datos pides en la clase y cuántos pasas con \`new\`.`,
  },
  {
    test: /^(\w+) is abstract; cannot be instantiated/,
    title: 'No se puede crear con new',
    explain: (m) =>
      `\`${m[1]}\` es una interfaz o una clase abstracta: solo describe. Crea un objeto de una clase que la implemente o la extienda.`,
  },
  {
    test: /^(.+) in (\w+) cannot (?:implement|override) (.+) in (\w+)/,
    title: 'El método no encaja con el original',
    explain: (m) =>
      `\`${m[1]}\` de \`${m[2]}\` no cumple lo que pide \`${m[4]}\`. Lo más habitual: falta \`public\` delante (los métodos de una interfaz son públicos) o devuelve otro tipo.`,
  },
  {
    test: /^duplicate case label/,
    title: 'Un case repetido',
    explain: () =>
      `Dos \`case\` del \`switch\` tienen el mismo valor. Cada uno debe ser distinto.`,
  },
  {
    test: /^'void' type not allowed here/,
    title: 'Ese método no devuelve nada',
    explain: () =>
      `Estás usando el resultado de un método \`void\`, que no devuelve nada. Llámalo en su propia línea o haz que devuelva un valor con \`return\`.`,
  },
  {
    test: /^cannot inherit from final (\w+)/,
    title: 'Esa clase no se puede heredar',
    explain: (m) =>
      `\`${m[1]}\` es \`final\`, y las clases finales no admiten hijas. Quita \`final\` si la clase es tuya.`,
  },
  {
    test: /^method does not override or implement/,
    title: '@Override sin nada que sobrescribir',
    explain: () =>
      `Con \`@Override\` dices que el método ya existe en el padre o en la interfaz, y no es así. Revisa el nombre y los parámetros: deben ser idénticos.`,
  },
  {
    test: /^exception (\w+) is never thrown/,
    title: 'Un catch que sobra',
    explain: (m) =>
      `Nada dentro del \`try\` puede lanzar \`${m[1]}\`, así que ese \`catch\` sobra. Quítalo o captura la excepción correcta.`,
  },
  {
    test: /^'(?:catch|finally)' without 'try'/,
    title: 'Un catch sin su try',
    explain: () =>
      `Hay un \`catch\` o \`finally\` que no va justo después de un bloque \`try { … }\`. Revisa las llaves.`,
  },
  {
    test: /^'try' without/,
    title: 'Un try incompleto',
    explain: () =>
      `Un \`try\` necesita al menos un \`catch\` o un \`finally\` detrás de su bloque.`,
  },
  {
    test: /^(?:exception (\w+) has already been caught)/,
    title: 'Catch en mal orden',
    explain: (m) =>
      `\`${m[1]}\` ya la captura un \`catch\` anterior más general. Pon primero las excepciones concretas y al final las generales.`,
  },
  {
    test: /^local variables referenced from (?:a lambda expression|an inner class) must be final/,
    title: 'La lambda no puede usar esa variable',
    explain: () =>
      `Dentro de una lambda solo puedes usar variables que no cambian nunca. Copia el valor en una variable nueva y usa esa.`,
  },
  {
    test: /^modifier (\w+) not allowed here/,
    title: 'Modificador fuera de sitio',
    explain: (m) =>
      `\`${m[1]}\` no se puede poner ahí. Las variables de dentro de un método no llevan \`private\`, \`public\` ni \`static\`.`,
  },
  {
    test: /^malformed floating-point literal/,
    title: 'Número mal escrito',
    explain: () =>
      `Ese número decimal no está bien escrito. Los decimales llevan punto: \`3.14\`.`,
  },
  {
    test: /^unclosed comment/,
    title: 'Comentario sin cerrar',
    explain: () =>
      `Has abierto un comentario con \`/*\` y no lo has cerrado con \`*/\`.`,
  },
  {
    test: /^orphaned (\w+)/,
    title: 'Un case fuera del switch',
    explain: (m) =>
      `Ese \`${m[1]}\` está fuera de un \`switch\`. Seguramente se cerró una llave antes de tiempo.`,
  },
  {
    test: /^unexpected type/,
    title: 'Java esperaba otra cosa',
    explain: () =>
      `Ahí va una variable o una clase, y has puesto otra cosa. Pasa al escribir \`5 = x\` en vez de \`x = 5\`, o \`List<int>\` en vez de \`List<Integer>\`.`,
  },
];

export function explainCompileError(output: string): Explanation {
  const err = parseCompileError(output);
  if (!err) {
    return {
      mood: 'pensando',
      title: 'No compila',
      html: md('El compilador ha encontrado un problema. Lee el mensaje de la consola: el símbolo `^` marca dónde se dio cuenta.'),
      line: null,
    };
  }
  for (const rule of COMPILE_RULES) {
    const m = rule.test.exec(err.message);
    if (m) {
      return { mood: 'pensando', title: rule.title, html: md(rule.explain(m, err)), line: err.line };
    }
  }
  return {
    mood: 'pensando',
    title: 'No compila',
    html: md(
      `El compilador dice: «${err.message}». Fíjate en la línea que señala y en el símbolo \`^\` de la consola, que marca el punto exacto.`,
    ),
    line: err.line,
  };
}

const RUNTIME_RULES: { test: RegExp; title: string; explain: (m: RegExpExecArray) => string }[] = [
  {
    test: /ArithmeticException: \/ by zero/,
    title: 'División entre cero',
    explain: () => 'Has dividido un número entero entre `0`. Comprueba el divisor antes de dividir: `if (divisor != 0) { … }`.',
  },
  {
    test: /ArrayIndexOutOfBoundsException: Index (-?\d+) out of bounds for length (\d+)/,
    title: 'Te sales del array',
    explain: (m) =>
      Number(m[2]) === 0
        ? 'El array está vacío (longitud 0), así que no tiene ninguna posición válida.'
        : `Accedes a la posición ${m[1]} de un array de ${m[2]} elementos, pero las posiciones van de 0 a ${Number(m[2]) - 1}. En los bucles, usa \`i < array.length\`, no \`<=\`.`,
  },
  {
    test: /StringIndexOutOfBoundsException(?::\s*(.*))?/,
    title: 'Te sales del texto',
    explain: (m) => {
      const len = /length (\d+)/.exec(m[1] ?? '');
      return len
        ? `Pides un carácter o un trozo fuera del texto. Las posiciones de un texto de ${len[1]} caracteres van de 0 a ${Number(len[1]) - 1}.`
        : 'Pides un carácter o un trozo fuera del texto. Las posiciones van de 0 a `length() - 1`.';
    },
  },
  {
    test: /IndexOutOfBoundsException: Index (-?\d+) out of bounds for length (\d+)/,
    title: 'Te sales de la lista',
    explain: (m) =>
      `Pides la posición ${m[1]} de una lista con ${m[2]} elementos. Las posiciones válidas van de 0 a \`size() - 1\`.`,
  },
  {
    test: /NullPointerException(?::\s*(.+))?/,
    title: 'Algo vale null',
    explain: (m) =>
      `Usas una variable que vale \`null\`: no apunta a ningún objeto. Créala con \`new\` o dale un valor antes de usarla.${m[1] ? ` Java añade: «${m[1]}».` : ''}`,
  },
  {
    test: /NumberFormatException: For input string: "(.*)"/,
    title: 'Eso no es un número',
    explain: (m) => `Intentas convertir «${m[1]}» en un número, pero no lo es. Comprueba el texto antes de convertirlo.`,
  },
  {
    test: /InputMismatchException/,
    title: 'Dato de entrada inesperado',
    explain: () => 'El programa esperaba leer un número y ha recibido otra cosa. Revisa la entrada o el método del Scanner que usas.',
  },
  {
    test: /NoSuchElementException/,
    title: 'No hay más datos que leer',
    explain: () =>
      'El programa intenta leer datos de entrada que no existen. Si usas `Scanner`, escribe la entrada en la caja «Entrada» antes de ejecutar.',
  },
  {
    test: /ClassCastException: (?:class )?([\w.$]+) cannot be cast to (?:class )?([\w.$]+)/,
    title: 'Conversión de clase imposible',
    explain: (m) =>
      `Intentas tratar un \`${m[1].split('.').pop()}\` como si fuera un \`${m[2].split('.').pop()}\`. Comprueba antes con \`instanceof\`.`,
  },
  {
    test: /StackOverflowError/,
    title: 'Recursión sin fin',
    explain: () =>
      'Un método se llama a sí mismo una y otra vez sin parar. Revisa el caso base: la condición que hace que deje de llamarse.',
  },
  {
    test: /OutOfMemoryError/,
    title: 'Sin memoria',
    explain: () => 'El programa ha llenado la memoria. ¿Hay una lista o un texto que crece dentro de un bucle infinito?',
  },
  {
    test: /ConcurrentModificationException/,
    title: 'Modificas mientras recorres',
    explain: () =>
      'Estás añadiendo o quitando elementos de una colección mientras la recorres con un for-each. Usa un `Iterator` con `remove()` o `removeIf`.',
  },
  {
    test: /UnsupportedOperationException/,
    title: 'Colección que no se puede modificar',
    explain: () => 'Esa colección es de solo lectura (por ejemplo, las creadas con `List.of(…)`). Cópiala en un `new ArrayList<>(…)` para modificarla.',
  },
  {
    test: /(?:FileNotFoundException|NoSuchFileException)(?::\s*(.+))?/,
    title: 'El fichero no existe',
    explain: (m) => `No se encuentra el fichero${m[1] ? ` «${m[1]}»` : ''}. Revisa el nombre y la ruta.`,
  },
  {
    test: /(IllegalArgumentException|IllegalStateException)(?::\s*(.+))?/,
    title: 'Valor no permitido',
    explain: (m) => `Se ha lanzado \`${m[1]}\`${m[2] ? `: «${m[2]}»` : ''}. Un método ha recibido un dato que no acepta.`,
  },
];

export function explainRuntimeError(stderr: string): Explanation {
  const lineMatch = /\.java:(\d+)\)/.exec(stderr);
  const line = lineMatch ? Number(lineMatch[1]) : null;
  const where = line ? ` (línea ${line})` : '';
  for (const rule of RUNTIME_RULES) {
    const m = rule.test.exec(stderr);
    if (m) return { mood: 'preocupada', title: rule.title + where, html: md(rule.explain(m)), line };
  }
  const exc = /Exception in thread "main" ([\w.$]+)(?::\s*(.+))?/.exec(stderr);
  if (exc) {
    const name = exc[1].split('.').pop();
    return {
      mood: 'preocupada',
      title: `El programa se ha detenido${where}`,
      html: md(`Compila bien, pero al ejecutarse ha lanzado \`${name}\`${exc[2] ? `: «${exc[2]}»` : ''}.`),
      line,
    };
  }
  return {
    mood: 'preocupada',
    title: 'El programa ha terminado con error',
    html: md('Compila, pero algo ha fallado al ejecutarse. Mira la consola para ver el detalle.'),
    line,
  };
}

export function explainTimeout(): Explanation {
  return {
    mood: 'preocupada',
    title: 'Ha tardado demasiado',
    html: md(
      'Tu programa no ha terminado a tiempo. Casi siempre es un bucle infinito: comprueba que la condición del bucle llega a ser falsa (¿falta un `i++`?).',
    ),
    line: null,
  };
}

export function explainUnavailable(): Explanation {
  return {
    mood: 'preocupada',
    title: 'No he podido ejecutar el código',
    html: md(
      'No hay conexión con los servicios que compilan Java. Comprueba tu conexión a internet y vuelve a intentarlo en unos segundos.',
    ),
    line: null,
  };
}
