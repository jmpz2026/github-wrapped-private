import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildWrapped } from "@/lib/github";

const CACHE_DIR = path.join(process.cwd(), ".cache");
const CACHE_TTL_MS = 60 * 60 * 1000;

// Solo se responde a localhost. La respuesta lleva datos de repos privados: el chequeo del Host
// corta el DNS rebinding (una web externa que apunta su dominio a 127.0.0.1 para leer esta API).
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export async function GET(request: Request) {
  const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "");
  if (!LOCAL_HOSTS.has(host)) {
    return Response.json({ error: "Solo disponible desde localhost." }, { status: 403 });
  }

  const url = new URL(request.url);
  const now = new Date().getFullYear();
  const year = Number(url.searchParams.get("year") ?? now);
  const refresh = url.searchParams.get("refresh") === "1";

  if (!Number.isInteger(year) || year < 2008 || year > now) {
    return Response.json({ error: `Año inválido. Usa uno entre 2008 y ${now}.` }, { status: 400 });
  }

  const file = path.join(CACHE_DIR, `wrapped-v2-${year}.json`);
  if (!refresh) {
    try {
      const s = await stat(file);
      // Años cerrados no cambian; el año en curso se refresca cada hora.
      if (year < now || Date.now() - s.mtimeMs < CACHE_TTL_MS) {
        return new Response(await readFile(file, "utf8"), {
          headers: { "Content-Type": "application/json" },
        });
      }
    } catch {
      // sin caché
    }
  }

  try {
    const wrapped = await buildWrapped(year);
    const body = JSON.stringify(wrapped);
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(file, body);
    return new Response(body, { headers: { "Content-Type": "application/json" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message }, { status: 502 });
  }
}
