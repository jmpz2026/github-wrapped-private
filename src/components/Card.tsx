"use client";

import { motion, useReducedMotion } from "framer-motion";
import { toBlob } from "html-to-image";
import { useEffect, useMemo, useRef, useState } from "react";
import { C, PERSONAS, WEEKDAYS, fgOn, monthName, num, repoLabel } from "@/lib/format";
import type { Wrapped } from "@/lib/types";
import { Heatmap } from "./Heatmap";

/** Fondos planos. `pub` y `priv` pintan el calendario; `empty` es un tono del propio fondo. */
export const THEMES = {
  verde: { name: "Verde", bg: C.green, pub: C.ink, priv: C.paper, empty: "#2fae45" },
  lima: { name: "Lima", bg: C.lime, pub: C.ink, priv: C.cobalt, empty: "#bfe636" },
  rosa: { name: "Rosa", bg: C.pink, pub: C.ink, priv: C.paper, empty: "#e6479e" },
  lila: { name: "Lila", bg: C.lilac, pub: C.ink, priv: C.cobalt, empty: "#b5a1e6" },
  mandarina: { name: "Mandarina", bg: C.tangerine, pub: C.ink, priv: C.paper, empty: "#e65f1c" },
  tinta: { name: "Tinta", bg: C.ink, pub: C.green, priv: C.lime, empty: "#1d1d1b" },
} as const;
export type ThemeId = keyof typeof THEMES;
const LAYOUTS = ["poster", "bento"] as const;
type Layout = (typeof LAYOUTS)[number];
const LAYOUT_NAME: Record<Layout, string> = { poster: "Póster", bento: "Bento" };

interface Props {
  data: Wrapped;
  hidePrivate: boolean;
  onHidePrivate: (v: boolean) => void;
  onRestart: () => void;
  onExit: () => void;
}

export function CardStudio({ data, hidePrivate, onHidePrivate, onRestart, onExit }: Props) {
  const [themeId, setThemeId] = useState<ThemeId>("verde");
  const [layoutIdx, setLayoutIdx] = useState(0);
  const [status, setStatus] = useState<"idle" | "busy" | "done" | "error">("idle");
  const ref = useRef<HTMLDivElement>(null);
  const layout = LAYOUTS[layoutIdx];
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const fileName = `wrapped-${data.user.login}-${data.year}.png`;

  async function render(): Promise<Blob | null> {
    if (!ref.current) return null;
    return toBlob(ref.current, { pixelRatio: 2, cacheBust: true });
  }

  async function save() {
    setStatus("busy");
    try {
      const blob = await render();
      if (!blob) throw new Error("sin imagen");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  async function share() {
    setStatus("busy");
    try {
      const blob = await render();
      if (!blob) throw new Error("sin imagen");
      const file = new File([blob], fileName, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else await navigator.share({ text: `Mi ${data.year} en código` });
      setStatus("idle");
    } catch (e) {
      // Cancelar el diálogo de compartir no es un error.
      setStatus(e instanceof DOMException && e.name === "AbortError" ? "idle" : "error");
    }
  }

  const step = (d: number) => setLayoutIdx((i) => (i + d + LAYOUTS.length) % LAYOUTS.length);

  return (
    // Debajo de la cabecera y con scroll propio: el contenido nunca pasa por detrás de la barra de progreso.
    <div className="absolute inset-x-0 bottom-0 top-[84px] flex flex-col gap-4 overflow-y-auto px-5 pb-6 pt-2 text-paper [&>*]:shrink-0">
      <Confetti />

      <div className="label relative flex justify-between opacity-70">
        <span>Tu tarjeta</span>
        <span>Desliza para cambiar el estilo</span>
      </div>

      <Carousel index={layoutIdx} onStep={step} onPick={setLayoutIdx}>
        {LAYOUTS.map((l, i) => (
          <FitWidth key={l} width={CARD_W}>
            {/* Solo la tarjeta activa se exporta. */}
            <div ref={i === layoutIdx ? ref : undefined} style={{ width: CARD_W }}>
              {l === "poster" ? (
                <Poster data={data} themeId={themeId} hidePrivate={hidePrivate} />
              ) : (
                <Bento data={data} themeId={themeId} hidePrivate={hidePrivate} />
              )}
            </div>
          </FitWidth>
        ))}
      </Carousel>

      <div className="relative flex items-center justify-center gap-3">
        <button type="button" onClick={() => step(-1)} aria-label="Estilo anterior" className="label px-2">
          ←
        </button>
        <span className="flex gap-1.5" aria-hidden>
          {LAYOUTS.map((l, i) => (
            <span key={l} className={`h-1.5 w-1.5 rounded-full ${i === layoutIdx ? "bg-paper" : "bg-paper/30"}`} />
          ))}
        </span>
        <span className="label w-16 text-center">{LAYOUT_NAME[layout]}</span>
        <button type="button" onClick={() => step(1)} aria-label="Estilo siguiente" className="label px-2">
          →
        </button>
      </div>

      <div className="relative flex justify-center gap-3" role="radiogroup" aria-label="Color">
        {(Object.keys(THEMES) as ThemeId[]).map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={themeId === id}
            aria-label={THEMES[id].name}
            title={THEMES[id].name}
            onClick={() => setThemeId(id)}
            className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-ink ${
              themeId === id ? "ring-2 ring-paper" : "ring-1 ring-paper/25"
            }`}
            style={{ background: THEMES[id].bg }}
          />
        ))}
      </div>

      <label className="label relative flex items-center justify-center gap-3 opacity-80">
        <input
          type="checkbox"
          checked={hidePrivate}
          onChange={(e) => onHidePrivate(e.target.checked)}
          className="h-4 w-4 accent-lime"
        />
        Ocultar nombres de repos privados
      </label>

      <div className="relative flex gap-3">
        <button
          type="button"
          onClick={save}
          disabled={status === "busy"}
          className="flex-1 rounded-full bg-lime px-5 py-3 text-ink disabled:opacity-60"
        >
          {status === "busy" ? "Generando…" : "Guardar imagen"}
        </button>
        {canShare && (
          <button
            type="button"
            onClick={share}
            disabled={status === "busy"}
            className="flex-1 rounded-full border-[1.5px] border-paper px-5 py-3 disabled:opacity-60"
          >
            Compartir
          </button>
        )}
      </div>
      {status === "done" && <p className="label relative text-center text-green">Imagen guardada</p>}
      {status === "error" && (
        <p className="label relative text-center text-pink">No se pudo generar la imagen. Recarga y prueba otra vez.</p>
      )}

      <div className="label relative flex justify-between pt-1">
        <button type="button" onClick={onRestart}>↺ Repetir</button>
        <button type="button" onClick={onExit} className="text-lime">Otro año →</button>
      </div>
    </div>
  );
}

const CARD_W = 340;
/** Parte del ancho que ocupa la tarjeta activa; el resto deja asomar a las vecinas. */
const SLOT = 0.8;
const SLOT_GAP = 12;

/**
 * Pista horizontal con la tarjeta activa centrada y las vecinas asomando por los lados, más pequeñas
 * y apagadas. Deslizar o tocar una vecina cambia de tarjeta.
 */
function Carousel({
  index,
  onStep,
  onPick,
  children,
}: {
  index: number;
  onStep: (d: number) => void;
  onPick: (i: number) => void;
  children: React.ReactNode[];
}) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setW(el.clientWidth);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);

  const slot = Math.min(CARD_W, w * SLOT);
  const x = (w - slot) / 2 - index * (slot + SLOT_GAP);
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 380, damping: 38 };

  return (
    // Sale del relleno lateral del panel para que las vecinas lleguen al borde del marco.
    <div ref={box} className="relative -mx-5 overflow-hidden py-2">
      <motion.div
        className="flex cursor-grab items-center active:cursor-grabbing"
        style={{ gap: SLOT_GAP, visibility: w ? "visible" : "hidden" }}
        initial={false}
        animate={{ x }}
        transition={spring}
        drag="x"
        dragConstraints={{ left: x, right: x }}
        dragElastic={0.25}
        onDragEnd={(_, info) => {
          if (Math.abs(info.offset.x) > 48) onStep(info.offset.x < 0 ? 1 : -1);
        }}
      >
        {children.map((child, i) => {
          const active = i === index;
          return (
            <motion.div
              key={i}
              className="shrink-0"
              style={{ width: slot }}
              initial={false}
              animate={{ scale: active ? 1 : 0.9, opacity: active ? 1 : 0.45 }}
              transition={spring}
              onClick={active ? undefined : () => onPick(i)}
              aria-hidden={!active}
            >
              {child}
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}

/**
 * Reduce la vista previa si el marco es más estrecho que la tarjeta. La escala va en un envoltorio,
 * así el PNG sale siempre a tamaño real.
 */
function FitWidth({ width, children }: { width: number; children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ s: 1, h: 0 });
  useEffect(() => {
    const o = outer.current?.parentElement;
    const i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const s = Math.min(1, o.clientWidth / width);
      setBox({ s, h: i.offsetHeight * s });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    ro.observe(i);
    measure();
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={outer} style={{ width: width * box.s, height: box.h || undefined }}>
      <div ref={inner} style={{ width, transform: `scale(${box.s})`, transformOrigin: "top left" }}>
        {children}
      </div>
    </div>
  );
}

/** Cuadritos de colores detrás de la tarjeta. Posiciones fijas para que no salten en cada render. */
function Confetti() {
  const bits = useMemo(() => {
    const colors = [C.green, C.lime, C.pink, C.cobalt, C.tangerine, C.lilac];
    return Array.from({ length: 16 }, (_, i) => ({
      left: (i * 37 + 11) % 100,
      top: 8 + ((i * 53 + 7) % 100) * 0.9, // por debajo de la fila "Desliza para cambiar el estilo"
      size: 6 + ((i * 7) % 9),
      rot: (i * 29) % 90,
      color: colors[i % colors.length],
    }));
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {bits.map((b, i) => (
        <span
          key={i}
          className="absolute rounded-[2px] opacity-60"
          style={{ left: `${b.left}%`, top: `${b.top}%`, width: b.size, height: b.size, rotate: `${b.rot}deg`, background: b.color }}
        />
      ))}
    </div>
  );
}

function Avatar({ src, fg }: { src: string; fg: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      crossOrigin="anonymous"
      className="h-14 w-14 rounded-[12px] object-cover"
      style={{ rotate: "-8deg", border: `2.5px solid ${fg}`, boxShadow: `4px 4px 0 ${fg}` }}
    />
  );
}

function Poster({ data, themeId, hidePrivate }: { data: Wrapped; themeId: ThemeId; hidePrivate: boolean }) {
  const th = THEMES[themeId];
  const fg = fgOn(th.bg);
  const t = data.totals;
  const bestMonth = data.months.indexOf(Math.max(...data.months));
  const bestDay = data.weekdays.indexOf(Math.max(...data.weekdays));
  const privShare = t.contributions > 0 ? Math.round((t.privateContributions / t.contributions) * 100) : 0;
  const line = { borderColor: `color-mix(in srgb, ${fg} 25%, transparent)` };
  const top = data.repos[0];

  return (
    <div className="flex flex-col gap-3 rounded-[28px] p-5" style={{ background: th.bg, color: fg }}>
      <div className="flex items-center gap-4">
        <Avatar src={data.user.avatarUrl} fg={fg} />
        <div className="min-w-0 flex-1">
          <p className="display text-[34px]">Mi {data.year}</p>
          <p className="label mt-1 truncate opacity-75">@{data.user.login}</p>
        </div>
        <span className="label shrink-0 rounded-full border-[1.5px] px-2.5 py-1" style={{ borderColor: fg }}>
          {privShare}% privado
        </span>
      </div>

      <Heatmap days={data.days} publicColor={th.pub} privateColor={th.priv} emptyColor={th.empty} className="w-full" />

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="label mb-1.5 opacity-70">Lenguajes</p>
          <ol className="text-[15px] leading-snug">
            {data.languages.slice(0, 5).map((l, i) => (
              <li key={l.name} className="truncate">
                <span className="tabular mr-2 opacity-60">{i + 1}</span>
                {l.name}
              </li>
            ))}
          </ol>
        </div>
        <div>
          <p className="label mb-1.5 opacity-70">Momentos</p>
          <p className="text-[15px] capitalize leading-tight">{monthName(bestMonth)}</p>
          <p className="label mb-2 opacity-60">Mejor mes</p>
          <p className="text-[15px] capitalize leading-tight">{WEEKDAYS[bestDay]}</p>
          <p className="label mb-2 opacity-60">Mejor día</p>
          {top && (
            <>
              <p className="truncate text-[15px] leading-tight">
                {repoLabel(top.name, top.isPrivate, hidePrivate, 0)}
              </p>
              <p className="label opacity-60">Repo top</p>
            </>
          )}
        </div>
      </div>

      <div>
        {(
          [
            ["Contribuciones", t.contributions],
            ["Commits", t.commits],
            ["Días de racha", data.streaks.longest],
            ["Días activos", data.activeDays],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="flex items-baseline justify-between border-t py-1.5" style={line}>
            <span className="label">{label}</span>
            <span className="display tabular text-[32px]">{num(n)}</span>
          </div>
        ))}
      </div>

      <div className="label flex justify-between opacity-60">
        <span>Git Wrapped propio</span>
        <span>{PERSONAS[data.persona].title}</span>
      </div>
    </div>
  );
}

function Bento({ data, themeId, hidePrivate }: { data: Wrapped; themeId: ThemeId; hidePrivate: boolean }) {
  const th = THEMES[themeId];
  const fg = fgOn(th.bg);
  const t = data.totals;
  const top = data.repos.slice(0, 3);
  let privIndex = 0;
  const tile = { background: `color-mix(in srgb, ${fg} 9%, ${th.bg})` };

  return (
    <div className="flex flex-col gap-2 rounded-[28px] p-4" style={{ background: th.bg, color: fg }}>
      <div className="flex items-center gap-3 px-1 pb-2 pt-1">
        <Avatar src={data.user.avatarUrl} fg={fg} />
        <div className="min-w-0 leading-tight">
          <p className="display truncate text-[26px]">{data.user.name ?? data.user.login}</p>
          <p className="label mt-1 opacity-70">@{data.user.login} · {data.year}</p>
        </div>
      </div>

      <div className="rounded-[16px] p-4" style={tile}>
        <p className="label opacity-70">Contribuciones</p>
        <p className="display tabular mt-1 text-[64px]">{num(t.contributions)}</p>
        <p className="label mt-2 opacity-80">
          {num(t.publicContributions)} públicas · {num(t.privateContributions)} privadas
        </p>
      </div>

      <div className="rounded-[16px] p-3" style={tile}>
        <Heatmap days={data.days} publicColor={th.pub} privateColor={th.priv} emptyColor={th.empty} className="w-full" />
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(
          [
            [num(data.streaks.longest), "Racha"],
            [num(data.activeDays), "Días"],
            [num(t.commits), "Commits"],
          ] as const
        ).map(([v, l]) => (
          <div key={l} className="rounded-[16px] p-3" style={tile}>
            <p className="display tabular truncate text-[24px]">{v}</p>
            <p className="label mt-1 opacity-70">{l}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[16px] p-3" style={tile}>
          <p className="label mb-1.5 opacity-70">Repos</p>
          {top.map((r) => (
            <p key={r.name} className="truncate text-sm">
              {repoLabel(r.name, r.isPrivate, hidePrivate, r.isPrivate ? privIndex++ : 0)}
            </p>
          ))}
        </div>
        <div className="rounded-[16px] p-3" style={tile}>
          <p className="label mb-1.5 opacity-70">Lenguajes</p>
          {data.languages.slice(0, 3).map((l) => (
            <p key={l.name} className="flex justify-between gap-2 text-sm">
              <span className="truncate">{l.name}</span>
              <span className="tabular opacity-70">{Math.round(l.share * 100)}%</span>
            </p>
          ))}
        </div>
      </div>

      <p className="label px-1 pt-1 opacity-60">{PERSONAS[data.persona].title} · incluye repos privados</p>
    </div>
  );
}
