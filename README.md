# Aprende Java

Curso gratuito de Java en castellano, de básico a avanzado: lecciones cortas con ejemplos que se ejecutan en el navegador, retos corregidos al momento y un examen al final de cada bloque.

## Desarrollo

```sh
npm install
npm run dev      # http://localhost:4321/aprende-java/
npm run build    # genera dist/
npm run preview  # sirve dist/
```

## Ejecución de Java

El código se compila y ejecuta con servicios externos (Judge0 CE y, como respaldo, Wandbox). Todo pasa por `src/lib/runner/`, así que cambiar de motor solo afecta a esa carpeta. Variables opcionales al construir:

- `PUBLIC_JAVA_BACKENDS`: orden de motores (por defecto `judge0,wandbox`).
- `PUBLIC_PISTON_URL`: URL de una instancia propia de Piston.

## Código personal (opcional)

Con un código como `MOKA-7F3K-92QX-M4TD-H8WP`, el alumno guarda su progreso en un servidor y lo recupera en otro dispositivo, sin cuenta. El servidor está en `servidor/`: un Worker de Cloudflare con base de datos D1. La web solo lo muestra si al construir existe `PUBLIC_SYNC_URL` con su dirección.

```sh
cd servidor && npm install && npm run dev   # servidor en http://localhost:8787
npm run dev:codigo                          # en otra terminal, la web conectada a él
cd servidor && npm test                     # pruebas del servidor
```

## Publicación

El workflow `.github/workflows/deploy.yml` publica en GitHub Pages en cada push a `main`. En el repositorio: *Settings → Pages → Source: GitHub Actions*.
