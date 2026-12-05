# github-wrapped-private

GitHub Wrapped local que cuenta también los repos privados. Next.js 16 (App Router, Turbopack), React 19, Tailwind 4, Framer Motion, Vitest. Interfaz y textos en español.

@AGENTS.md

## Comandos

- `npm run dev`: servidor en http://localhost:3187, solo en 127.0.0.1.
- `npm test`, `npm run typecheck`, `npm run lint`: los tres deben quedar limpios antes de un commit.
- No uses `next dev --webpack`: Tailwind solo está configurado para Turbopack (`next.config.ts`) y la página sale sin estilos.

## Mapa

- `src/lib/github.ts`: lee GitHub (GraphQL y REST) con el token del servidor. Los repos públicos usan las cifras de GitHub. Los privados se cuentan escaneando el historial (`history(author:)`) de la rama por defecto y de las demás ramas vivas sin PR mergeado, porque GitHub a menudo no los cuenta como contribuciones. Los duplicados entre ramas se quitan con `uniqueCommitDates` (fecha de autor + título) y se resta lo privado que GitHub ya contó.
- `src/lib/stats.ts`: funciones puras (rachas, meses, días, horas, perfil, lenguajes). Tienen tests en `stats.test.ts`; añade uno por cada cambio aquí.
- `src/app/api/wrapped/route.ts`: `GET /api/wrapped?year=&refresh=1`. Caché en disco en `.cache/`. Rechaza hosts que no sean localhost.
- `src/lib/demo.ts`: año inventado con semilla fija para `?demo=1` y el botón "Ver una demo" (capturas del README, pruebas sin token). Si añades un campo a `Wrapped`, rellénalo también aquí.
- `src/lib/types.ts`: forma del JSON `Wrapped` que comparten servidor y cliente.
- `src/lib/format.ts`: textos (meses, días, perfiles), paleta `C` y `fgOn` (texto claro u oscuro según el fondo).
- `src/components/Story.tsx`: marco, temporizador pausable, toques y gestos, transición entre slides y cabecera.
- `src/components/Slides.tsx`: `buildSlides()` devuelve la lista de slides (`id`, `bg`, `duration`, `node`) y las piezas `Frame`, `Up`, `Roll`, `Count`, `Big` y `Squares`.
- `src/components/Card.tsx`: tarjeta final (Póster y Bento, 6 colores) y exportación a PNG con `html-to-image`.
- `src/components/Heatmap.tsx`: calendario SVG, coloreado por lo que dominó cada día (público o privado).
- `src/components/useMusic.ts`: música de fondo en bucle, apagada por defecto.

## Reglas

- El token nunca llega al navegador: todo acceso a GitHub va en `src/lib/github.ts` (`import "server-only"`).
- Nada de datos personales en el repo: `.cache/` y `.env*` están en `.gitignore`.
- Colores de las slides en hex desde `C` (framer-motion no interpola `var(--…)`).
- Cada slide tiene un fondo plano distinto del de la anterior. El texto se colorea solo con `fgOn`.
- Respeta `prefers-reduced-motion` (`useReducedMotion`) en cualquier animación nueva.
- Todo recurso de terceros (música, fuentes, imágenes) debe tener licencia libre y anotarse en `CREDITS.md`.

## Añadir una slide

1. Calcula el dato en `stats.ts` (con test) y añádelo a `Wrapped` en `types.ts` y a `buildWrapped()`.
2. En `buildSlides()`, haz `slides.push({ id, bg: C.<color>, duration, node: <Frame label=…>…</Frame> })` en el punto de la historia que toque.
3. Comprueba en 390x844 y en escritorio que el número gigante (`Big`) no se corta y que la ficha de la esquina inferior derecha no tapa nada.
