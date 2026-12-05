"use client";

import { useState } from "react";
import { Heatmap } from "@/components/Heatmap";
import { Story } from "@/components/Story";
import { demoWrapped } from "@/lib/demo";
import type { Wrapped } from "@/lib/types";

const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => THIS_YEAR - i);

type State =
  | { kind: "idle" }
  | { kind: "loading"; year: number }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: Wrapped };

// Calendario de muestra para la portada: ondas en vez de datos reales.
const DEMO_DAYS = Array.from({ length: 365 }, (_, i) => {
  const date = new Date(Date.UTC(THIS_YEAR, 0, 1 + i)).toISOString().slice(0, 10);
  const wave = Math.sin(i / 9) + Math.sin(i / 23);
  const total = Math.max(0, Math.round((wave + 1.2) * 4));
  return { date, total, privateCommits: i % 3 === 0 ? total : 0 };
});

export default function Home() {
  const [year, setYear] = useState(THIS_YEAR);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function load(refresh = false) {
    // `?demo=1` usa siempre el año inventado (capturas del README, pruebas sin token).
    if (new URLSearchParams(window.location.search).has("demo")) return showDemo();
    setState({ kind: "loading", year });
    try {
      const res = await fetch(`/api/wrapped?year=${year}${refresh ? "&refresh=1" : ""}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `Error ${res.status}`);
      setState({ kind: "ready", data: json as Wrapped });
    } catch (e) {
      setState({ kind: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }

  function showDemo() {
    setState({ kind: "ready", data: demoWrapped(year) });
  }

  if (state.kind === "ready") {
    return <Story data={state.data} onExit={() => setState({ kind: "idle" })} />;
  }

  const loading = state.kind === "loading";

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-3xl flex-col justify-center gap-10 px-6 py-16">
      <p className="label flex items-center gap-2 text-green">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-green" />
        </span>
        Local · con tu token · nada sale de esta máquina
      </p>

      <Heatmap days={DEMO_DAYS} className={`w-full ${loading ? "animate-pulse" : ""}`} />

      <div className="flex flex-col gap-5">
        <h1 className="display text-6xl sm:text-8xl">
          Tu año
          <br />
          en código.
        </h1>
        <p className="max-w-[40ch] text-xl leading-snug text-paper/75">
          GitHub solo cuenta lo que ve todo el mundo. Esto recorre también tus{" "}
          <span className="text-lime">repos privados</span>.
        </p>
      </div>

      <form
        className="flex flex-wrap items-center gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
      >
        <label className="label flex items-center gap-3 text-paper/70">
          Año
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-full border-[1.5px] border-paper bg-ink px-4 py-2.5 text-base text-paper"
          >
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={loading}
          className="rounded-full bg-lime px-7 py-3 text-lg text-ink disabled:opacity-60"
        >
          {loading ? "Leyendo tus repos…" : "Ver mi año →"}
        </button>
        <button
          type="button"
          onClick={() => load(true)}
          disabled={loading}
          className="label px-2 py-3 text-paper/60 underline disabled:opacity-60"
        >
          Volver a leer desde GitHub
        </button>
        <button
          type="button"
          onClick={showDemo}
          disabled={loading}
          className="label px-2 py-3 text-paper/60 underline disabled:opacity-60"
        >
          Ver una demo
        </button>
      </form>

      {loading && (
        <p className="label text-paper/70" role="status">
          La primera lectura de un año recorre cada repo y tarda cerca de un minuto. Después sale de la caché local.
        </p>
      )}
      {state.kind === "error" && (
        <p className="rounded-[16px] border-[1.5px] border-pink p-4 text-pink" role="alert">
          {state.message}
        </p>
      )}
    </main>
  );
}
