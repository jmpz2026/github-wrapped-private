# github-wrapped-private

Tu año en GitHub contado como una historia, **con tus repos privados incluidos**.

El perfil de GitHub solo cuenta lo que ve todo el mundo. Esta app corre en tu máquina, lee también el historial de tus repos privados con tu propio token y te enseña el año completo: racha, commits, mejor mes, día favorito, lenguajes, repos y una tarjeta para compartir en PNG. También cuenta los commits de ramas que aún no están en la principal.

Nada sale de tu ordenador: el token se queda en el servidor local y los datos se guardan en `.cache/`.

<p align="center"><img src="docs/capturas/02-racha.png" width="180" alt="Racha más larga"> <img src="docs/capturas/03-publico-privado.png" width="180" alt="Lo público contra el total con privados"> <img src="docs/capturas/04-calendario.png" width="180" alt="Calendario del año"> <img src="docs/capturas/05-tarjeta.png" width="180" alt="Tarjeta para compartir"></p>

<p align="center"><sub>Capturas con la demo (datos inventados).</sub></p>

## Requisitos

- Node.js 20.9 o superior
- Un token de GitHub, de una de estas dos formas:
  - [GitHub CLI](https://cli.github.com) con sesión iniciada (`gh auth login`). La app usa `gh auth token` sola.
  - O un archivo `.env.local` con `GITHUB_TOKEN=...` (token clásico con el scope `repo`).

## Uso

```bash
git clone https://github.com/jmpz2026/github-wrapped-private.git
cd github-wrapped-private
npm install
npm run dev
```

Abre http://localhost:3187, elige el año y pulsa **Ver mi año**. Para verla sin token, pulsa **Ver una demo** (datos inventados).

La primera lectura de un año recorre cada repo y tarda alrededor de un minuto. Después sale de la caché (el año en curso se refresca cada hora; "Volver a leer desde GitHub" fuerza la lectura).

### Controles

- Toca la derecha o pulsa `→` para avanzar, la izquierda o `←` para volver.
- Mantén pulsado o pulsa `Espacio` para pausar.
- `Esc` vuelve a elegir año.
- "Música" activa la pista de fondo.

## Opciones

| Variable | Para qué |
|---|---|
| `GITHUB_TOKEN` | Token si no usas `gh`. |
| `WRAPPED_TZ` | Zona horaria para las horas de tus commits (por defecto, la del sistema). Ej.: `America/Mexico_City`. |

## Privacidad

- El servidor solo escucha en `127.0.0.1` y la API rechaza peticiones que no vengan de localhost.
- La tarjeta tiene "Ocultar nombres de repos privados" antes de compartirla.
- Borra `.cache/` para eliminar los datos guardados.

## Licencia

Código bajo [MIT](LICENSE). Música y fuentes: ver [CREDITS.md](CREDITS.md).
