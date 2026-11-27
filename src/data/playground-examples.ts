// Ejemplos del playground. Todos compilan con Java 17 (los comprueba `npm run check:java`).

export interface PlaygroundExample {
  id: string;
  title: string;
  code: string;
  stdin?: string;
}

export const PLAYGROUND_EXAMPLES: PlaygroundExample[] = [
  {
    id: 'hola',
    title: 'Hola, mundo (con Scanner)',
    stdin: 'Ada',
    code: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String nombre = sc.nextLine();
        System.out.println("¡Hola, " + nombre + "! Este es tu playground de Java.");

        for (int i = 1; i <= 3; i++) {
            System.out.println("Vuelta " + i);
        }
    }
}`,
  },
  {
    id: 'clases',
    title: 'Clases y objetos',
    code: `class CuentaBancaria {
    private final String titular;
    private double saldo;

    CuentaBancaria(String titular) {
        this.titular = titular;
    }

    void ingresar(double cantidad) {
        if (cantidad > 0) saldo += cantidad;
    }

    boolean retirar(double cantidad) {
        if (cantidad > saldo) return false;
        saldo -= cantidad;
        return true;
    }

    @Override
    public String toString() {
        return titular + ": " + saldo + " euros";
    }
}

public class Main {
    public static void main(String[] args) {
        CuentaBancaria cuenta = new CuentaBancaria("Lucía");
        cuenta.ingresar(150);
        System.out.println("¿Retira 200? " + cuenta.retirar(200));
        System.out.println("¿Retira 50? " + cuenta.retirar(50));
        System.out.println(cuenta);
    }
}`,
  },
  {
    id: 'herencia',
    title: 'Interfaces y polimorfismo',
    code: `interface Figura {
    double area();

    default String describir() {
        return getClass().getSimpleName() + " de área " + String.format("%.2f", area());
    }
}

record Circulo(double radio) implements Figura {
    public double area() {
        return Math.PI * radio * radio;
    }
}

record Rectangulo(double ancho, double alto) implements Figura {
    public double area() {
        return ancho * alto;
    }
}

public class Main {
    public static void main(String[] args) {
        Figura[] figuras = { new Circulo(1), new Rectangulo(3, 4), new Circulo(2.5) };
        for (Figura f : figuras) {
            System.out.println(f.describir());
        }
    }
}`,
  },
  {
    id: 'colecciones',
    title: 'Colecciones: contar palabras',
    code: `import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

public class Main {
    public static void main(String[] args) {
        String texto = "el café de Java es el café más famoso de Java";
        List<String> palabras = new ArrayList<>(List.of(texto.split(" ")));

        Map<String, Integer> cuenta = new TreeMap<>();
        for (String p : palabras) {
            cuenta.put(p, cuenta.getOrDefault(p, 0) + 1);
        }

        System.out.println(palabras.size() + " palabras");
        cuenta.forEach((palabra, veces) -> System.out.println(palabra + ": " + veces));
    }
}`,
  },
  {
    id: 'excepciones',
    title: 'Excepciones',
    code: `public class Main {
    static int dividir(int a, int b) {
        if (b == 0) {
            throw new IllegalArgumentException("no se puede dividir entre cero");
        }
        return a / b;
    }

    public static void main(String[] args) {
        String[] entradas = {"42", "doce", "7"};
        for (String e : entradas) {
            try {
                int n = Integer.parseInt(e);
                System.out.println(e + " es un número: " + n);
            } catch (NumberFormatException ex) {
                System.out.println("«" + e + "» no es un número");
            }
        }

        try {
            System.out.println(dividir(10, 0));
        } catch (IllegalArgumentException ex) {
            System.out.println("Error: " + ex.getMessage());
        } finally {
            System.out.println("Esto se ejecuta siempre");
        }
    }
}`,
  },
  {
    id: 'streams',
    title: 'Lambdas y streams',
    code: `import java.util.List;
import java.util.stream.Collectors;

public class Main {
    public static void main(String[] args) {
        List<Integer> notas = List.of(4, 7, 9, 5, 3, 10, 6);

        List<Integer> aprobados = notas.stream()
                .filter(n -> n >= 5)
                .sorted()
                .collect(Collectors.toList());
        double media = notas.stream().mapToInt(Integer::intValue).average().orElse(0);

        System.out.println("Aprobados: " + aprobados);
        System.out.printf("Media: %.2f%n", media);
        notas.stream().map(n -> "★".repeat(n)).limit(3).forEach(System.out::println);
    }
}`,
  },
  {
    id: 'recursividad',
    title: 'Recursividad',
    code: `public class Main {
    static long factorial(int n) {
        if (n <= 1) return 1;          // caso base
        return n * factorial(n - 1);   // se llama a sí mismo
    }

    static int fibonacci(int n) {
        return n < 2 ? n : fibonacci(n - 1) + fibonacci(n - 2);
    }

    public static void main(String[] args) {
        System.out.println("10! = " + factorial(10));
        for (int i = 0; i < 10; i++) {
            System.out.print(fibonacci(i) + " ");
        }
        System.out.println();
    }
}`,
  },
];
