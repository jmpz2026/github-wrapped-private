"use client";

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { C, fgOn } from "@/lib/format";
import type { Wrapped } from "@/lib/types";
import { CardStudio } from "./Card";
import { buildSlides, type Slide } from "./Slides";
import { useMusic } from "./useMusic";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const HOLD_MS = 220;
const SWIPE_PX = 48;

export function Story({ data, onExit }: { data: Wrapped; onExit: () => void }) {
  const [hidePrivate, setHidePrivate] = useState(false);
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const slides = useMemo<Slide[]>(() => {
    const list = buildSlides(data, hidePrivate);
    list.push({
      id: "card",
      bg: C.ink,
      duration: Infinity,
      node: (
        <CardStudio
          data={data}
          hidePrivate={hidePrivate}
          onHidePrivate={setHidePrivate}
          onRestart={() => {
            setDir(-1);
            setIndex(0);
          }}
          onExit={onExit}
        />
      ),
    });
    return list;
  }, [data, hidePrivate, onExit]);

  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const reduce = useReducedMotion();
  const music = useMusic();
  const last = slides.length - 1;
  const slide = slides[index];
  const next = slides[index + 1];
  const fg = fgOn(slide.bg);
  const onCard = index === last;

  const go = useCallback(
    (delta: number) => {
      setDir(delta);
      setIndex((i) => Math.min(Math.max(i + delta, 0), last));
    },
    [last],
  );

  // Temporizador por slide que se puede pausar sin perder lo avanzado.
  const progress = useMotionValue(0);
  const elapsed = useRef(0);
  useEffect(() => {
    elapsed.current = 0;
    progress.set(0);
  }, [index, progress]);
  const stopped = paused || held || onCard;
  useEffect(() => {
    if (stopped) return;
    const start = performance.now() - elapsed.current;
    let raf = 0;
    const tick = (now: number) => {
      elapsed.current = now - start;
      const p = elapsed.current / slide.duration;
      progress.set(Math.min(p, 1));
      if (p >= 1) go(1);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stopped, slide.duration, go, progress, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "Escape") onExit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onExit]);

  // Toque: 30 % izquierdo vuelve, el resto avanza. Deslizar cambia de slide. Mantener pausa.
  const press = useRef<{ x: number; y: number; t: number; timer: number } | null>(null);
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const timer = window.setTimeout(() => setHeld(true), HOLD_MS);
    press.current = { x: e.clientX, y: e.clientY, t: performance.now(), timer };
  }
  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const p = press.current;
    press.current = null;
    if (!p) return;
    clearTimeout(p.timer);
    const wasHeld = performance.now() - p.t >= HOLD_MS;
    setHeld(false);
    const dx = e.clientX - p.x;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - p.y)) {
      go(dx < 0 ? 1 : -1);
      return;
    }
    if (wasHeld) return;
    const box = e.currentTarget.getBoundingClientRect();
    go(e.clientX - box.left < box.width * 0.3 ? -1 : 1);
  }
  function onPointerCancel() {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    setHeld(false);
  }

  return (
    <div className="flex h-[100dvh] items-center justify-center bg-ink">
      {/* Flechas fuera del marco, solo en pantallas anchas. */}
      <ArrowButton side="left" disabled={index === 0} onClick={() => go(-1)} />

      <motion.div
        className="relative h-[100dvh] w-full overflow-hidden sm:aspect-[390/844] sm:h-[94dvh] sm:w-auto sm:rounded-[28px] sm:ring-1 sm:ring-paper/15"
        animate={{ scale: held && !reduce ? 0.98 : 1 }}
        transition={{ duration: 0.16 }}
        style={{ color: fg }}
      >
        <AnimatePresence initial={false} custom={dir}>
          <motion.section
            key={slide.id}
            custom={dir}
            className="absolute inset-0"
            style={{ background: slide.bg, zIndex: 1 }}
            variants={reduce ? fadeVariants : growVariants}
            initial="enter"
            animate="center"
            exit="exit"
            aria-live="polite"
          >
            {slide.node}
          </motion.section>
        </AnimatePresence>

        {/* Ficha con el color de la siguiente slide: desde aquí crece la transición. */}
        {next && !onCard && (
          <motion.div
            key={`chip-${index}`}
            aria-hidden
            className="chip pointer-events-none absolute -bottom-[18px] -right-[22px] z-[2] h-[96px] w-[96px]"
            style={{ background: next.bg, boxShadow: `5px 5px 0 ${fg === C.ink ? C.ink : "#00000066"}` }}
            initial={reduce ? false : { scale: 0, rotate: 30 }}
            animate={{ scale: 1, rotate: -8 }}
            transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.5 }}
          />
        )}

        <header className="absolute inset-x-0 top-0 z-30 px-4 pt-4" style={{ color: fg }}>
          <div className="flex gap-1" aria-hidden>
            {slides.map((s, i) => (
              <Segment key={s.id} state={i < index ? "done" : i === index ? "now" : "todo"} progress={progress} />
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="label flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-[3px]" style={{ background: "currentColor" }} />
              Git Wrapped
            </span>
            <span className="flex gap-2">
              <button
                type="button"
                onClick={music.toggle}
                aria-pressed={music.on}
                className="label flex items-center gap-1.5 rounded-full border-[1.5px] border-current px-3 py-1"
              >
                <Bars on={music.on} />
                Música {music.on ? "on" : "off"}
              </button>
              {!onCard && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="label rounded-full border-[1.5px] border-current px-3 py-1"
                >
                  {paused ? "▶ Seguir" : "❚❚ Pausa"}
                </button>
              )}
              <button
                type="button"
                onClick={onExit}
                aria-label="Cambiar año"
                className="label rounded-full border-[1.5px] border-current px-3 py-1"
              >
                ✕
              </button>
            </span>
          </div>
        </header>

        {!onCard && (
          <div
            className="absolute inset-x-0 bottom-0 top-20 z-20 cursor-pointer touch-pan-y select-none"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            onPointerLeave={onPointerCancel}
            aria-hidden
          />
        )}
      </motion.div>

      <ArrowButton side="right" disabled={onCard} onClick={() => go(1)} />
    </div>
  );
}

// Hacia delante, la slide nueva crece desde la ficha de abajo a la derecha. Hacia atrás, se encoge hacia ella.
const CHIP = "inset(91% 0% 0% 81% round 16px)";
const FULL = "inset(0% 0% 0% 0% round 0px)";
const growVariants = {
  enter: (d: number) => (d > 0 ? { clipPath: CHIP, zIndex: 2 } : { opacity: 0, zIndex: 0 }),
  center: { clipPath: FULL, opacity: 1, zIndex: 1, transition: { duration: 0.46, ease: EASE_OUT } },
  exit: (d: number) =>
    d > 0
      ? { zIndex: 0, transition: { duration: 0.46 } }
      : { clipPath: CHIP, zIndex: 2, transition: { duration: 0.5, ease: EASE_OUT } },
};
const fadeVariants = {
  enter: { opacity: 0 },
  center: { opacity: 1, transition: { duration: 0.22 } },
  exit: { opacity: 0, transition: { duration: 0.22 } },
};

function Segment({ state, progress }: { state: "done" | "now" | "todo"; progress: MotionValue<number> }) {
  const width = useTransform(progress, (p) => `${p * 100}%`);
  return (
    <div
      className="h-[3px] flex-1 overflow-hidden rounded-full"
      style={{ background: "color-mix(in srgb, currentColor 25%, transparent)" }}
    >
      {state === "done" && <div className="h-full w-full bg-current" />}
      {state === "now" && <motion.div className="h-full bg-current" style={{ width }} />}
    </div>
  );
}

function ArrowButton({ side, disabled, onClick }: { side: "left" | "right"; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={side === "left" ? "Anterior" : "Siguiente"}
      className="mx-11 hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-paper text-paper transition-opacity disabled:opacity-25 sm:flex"
    >
      {side === "left" ? "←" : "→"}
    </button>
  );
}

/** Ecualizador de tres barras; se mueve solo con la música puesta. */
function Bars({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  return (
    <span className="flex h-3 items-end gap-[2px]" aria-hidden>
      {[0.5, 1, 0.7].map((h, i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-[1px] bg-current"
          style={{ height: `${h * 100}%` }}
          animate={on && !reduce ? { scaleY: [1, 0.35, 1] } : { scaleY: 0.35 }}
          transition={on && !reduce ? { duration: 0.6 + i * 0.15, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }}
        />
      ))}
    </span>
  );
}
