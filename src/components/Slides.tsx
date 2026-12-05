"use client";

import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState, type ReactNode } from "react";
import {
  C,
  MONTHS_SHORT,
  PERSONAS,
  WEEKDAYS,
  longDate,
  monthName,
  num,
  repoLabel,
  weekdayPlural,
} from "@/lib/format";
import type { Wrapped } from "@/lib/types";
import { Heatmap } from "./Heatmap";

export interface Slide {
  id: string;
  bg: string;
  /** Milisegundos antes de pasar sola a la siguiente. */
  duration: number;
  node: ReactNode;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const LINE_MS = 1800;

/** Props de framer-motion para una fila de lista que sube y aparece. */
const rise = (delay: number) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.48, ease: EASE_OUT, delay },
});

/* ---------- piezas ---------- */

function Lock({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 14" className={`inline-block h-[0.8em] w-[0.7em] ${className}`} aria-label="privado">
      <path
        d="M3 6V4a3 3 0 0 1 6 0v2h1a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h1Zm1.5 0h3V4a1.5 1.5 0 0 0-3 0v2Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Margen de 24 px, contenido centrado en vertical y pie en mono. */
function Frame({ children, foot, label }: { children: ReactNode; foot?: ReactNode; label?: string }) {
  return (
    <div className="fit-box relative flex h-full flex-col px-6 pb-10 pt-24">
      {label && <Up i={0}><p className="label opacity-80">{label}</p></Up>}
      <div className="flex flex-1 flex-col justify-center gap-5">{children}</div>
      {foot && <div className="label max-w-[70%] opacity-70">{foot}</div>}
    </div>
  );
}

/** Entrada escalonada: sube 40 px y aparece. */
function Up({ children, i = 0, delay = 0 }: { children: ReactNode; i?: number; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.48, ease: EASE_OUT, delay: delay + i * 0.06 }}
    >
      {children}
    </motion.div>
  );
}

/** Frases que ruedan una tras otra; al final se queda el contenido. */
function Roll({ lines, children }: { lines: string[]; children: ReactNode }) {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(reduce ? lines.length : 0);
  useEffect(() => {
    if (step >= lines.length) return;
    const t = setTimeout(() => setStep((s) => s + 1), LINE_MS);
    return () => clearTimeout(t);
  }, [step, lines.length]);

  return (
    <AnimatePresence mode="wait">
      {step < lines.length ? (
        <motion.p
          key={step}
          className="text-[32px] leading-[1.05]"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -40 }}
          transition={{ duration: 0.48, ease: EASE_OUT }}
        >
          {lines[step]}
        </motion.p>
      ) : (
        <motion.div key="final" className="flex flex-col gap-4">
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Número que cuenta desde 0 con ease-out. */
function Count({ to, delay = 0.2 }: { to: number; delay?: number }) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce) return;
    const c = animate(0, to, { duration: 1.6, delay, ease: EASE_OUT, onUpdate: (x) => setV(Math.round(x)) });
    return () => c.stop();
  }, [to, delay, reduce]);
  return <>{num(v)}</>;
}

/** Texto gigante que llena el ancho según su número de caracteres. */
function Big({
  text,
  children,
  color,
  max = 11,
  k = 0.82,
  className = "",
}: {
  text: string;
  children?: ReactNode;
  color?: string;
  max?: number;
  /** Ancho de un carácter en em; más bajo = más grande (el año se recorta a propósito). */
  k?: number;
  className?: string;
}) {
  const size = `min(${(100 / (Math.max(text.length, 1) * k)).toFixed(1)}cqw, ${max}rem)`;
  return (
    <p className={`display tabular whitespace-nowrap ${className}`} style={{ fontSize: size, color }}>
      {children ?? text}
    </p>
  );
}

/** Fila de cuadritos que se encienden uno tras otro. */
/** Fila de píldoras con borde del color del texto. Los `null` se omiten. */
function Pills({ items }: { items: (string | null)[] }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex flex-wrap gap-2">
      {items.filter((t): t is string => t !== null).map((t, i) => (
        <motion.span
          key={t}
          className="label rounded-full border-[1.5px] border-current px-3 py-1.5"
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: EASE_OUT, delay: 0.9 + i * 0.08 }}
        >
          {t}
        </motion.span>
      ))}
    </div>
  );
}

function Squares({ n, color, size = 22 }: { n: number; color: string; size?: number }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex flex-wrap gap-1.5" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <motion.span
          key={i}
          className="inline-block rounded-[4px]"
          style={{ width: size, height: size, background: color }}
          initial={reduce ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 520, damping: 30, delay: 0.3 + i * 0.05 }}
        />
      ))}
    </div>
  );
}

/* ---------- historia ---------- */

const ROLL_MS = 10_000;
const STILL_MS = 8_000;

export function buildSlides(w: Wrapped, hidePrivate: boolean): Slide[] {
  const t = w.totals;
  const privateRepos = w.repos.filter((r) => r.isPrivate).length;
  const firstName = (w.user.name ?? w.user.login).split(" ")[0];
  const yy = String(w.year);
  const slides: Slide[] = [];

  // 1. Año
  slides.push({
    id: "year",
    bg: C.lime,
    duration: 4000,
    node: (
      <div className="fit-box flex h-full flex-col justify-between overflow-hidden pb-8 pt-20">
        <div className="-mx-3">
          <Up i={0}><Big text={yy.slice(0, 2)} max={30} k={0.62} className="text-ink" /></Up>
          <Up i={1}><Big text={yy.slice(2)} max={30} k={0.62} className="-mt-[4cqw] text-right text-ink" /></Up>
        </div>
        <div className="flex flex-col gap-4 px-6">
          <Squares n={12} color={C.ink} size={16} />
          <Up i={3}>
            <p className="text-[28px] leading-[1.05]">Tu año en código ya está listo.</p>
          </Up>
          <p className="label">Toca para empezar →</p>
        </div>
      </div>
    ),
  });

  // 2. Hola
  slides.push({
    id: "intro",
    bg: C.green,
    duration: 5500,
    node: (
      <Frame
        foot={
          <span className="flex gap-6">
            <span>@{w.user.login}</span>
            <span>Edición {w.year}</span>
          </span>
        }
      >
        <Up i={0}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={w.user.avatarUrl} alt="" className="chip h-24 w-24 border-[3px] border-ink object-cover" />
        </Up>
        <Up i={1}>
          <h1 className="display text-[62px]">
            Hola,
            <br />
            {firstName}.
          </h1>
        </Up>
        <Up i={2}>
          <p className="text-[30px] leading-[1.05]">Escribiste más de lo que tu perfil enseña.</p>
        </Up>
        <Up i={3} delay={0.6}>
          <p className="text-[30px] leading-[1.05] opacity-70">Vamos a rebobinar.</p>
        </Up>
      </Frame>
    ),
  });

  // 3. Racha
  if (w.streaks.longest > 0) {
    const s = w.streaks;
    slides.push({
      id: "streak",
      bg: C.cobalt,
      duration: ROLL_MS,
      node: (
        <Frame
          label="Racha más larga"
          foot={
            s.longestStart && s.longestEnd
              ? <>{longDate(s.longestStart)} → {longDate(s.longestEnd)}<br />Tu mejor racha de {w.year}</>
              : `Tu mejor racha de ${w.year}`
          }
        >
          <Roll lines={["Hay días que cuesta abrir el editor.", "Tú lo abriste igual."]}>
            <p className="text-[28px] leading-[1.05]">Sin saltarte un solo día durante</p>
            <Big text={num(s.longest)} color={C.lime} max={12}>
              <Count to={s.longest} />
            </Big>
            <p className="text-[28px] leading-[1.05]">días seguidos.</p>
            <Squares n={Math.min(s.longest, 14)} color={C.lime} size={18} />
            <Pills
              items={[
                s.current > 0 ? `Racha actual · ${num(s.current)} ${s.current === 1 ? "día" : "días"}` : null,
                `${num(w.activeDays)} ${w.activeDays === 1 ? "día activo" : "días activos"}`,
              ]}
            />
          </Roll>
        </Frame>
      ),
    });
  }

  // 4. Commits
  const perDay = w.days.length > 0 ? t.commits / w.days.length : 0;
  slides.push({
    id: "commits",
    bg: C.pink,
    duration: ROLL_MS,
    node: (
      <div className="relative h-full overflow-hidden">
        <div
          className="display outline-text pointer-events-none absolute -inset-x-20 top-[18%] flex -rotate-[8deg] flex-col text-[64px] opacity-25"
          aria-hidden
        >
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className={i % 2 ? "pl-16" : ""}>git commit git commit</span>
          ))}
        </div>
        <Frame label="Commits" foot={`${num(t.privateCommits)} de ellos en repos privados`}>
          <Roll lines={["Guardar, probar, volver a guardar.", "Y así todo el año."]}>
            <Big text={num(t.commits)} max={12}>
              <Count to={t.commits} />
            </Big>
            <p className="text-[28px] leading-[1.05]">
              Teclear, romper, arreglar. Unos {perDay.toLocaleString("es", { maximumFractionDigits: 1 })} commits por día.
            </p>
          </Roll>
        </Frame>
      </div>
    ),
  });

  // 5. Lo que GitHub no cuenta
  const pubShare = t.contributions > 0 ? t.publicContributions / t.contributions : 1;
  slides.push({
    id: "real",
    bg: C.ink,
    duration: ROLL_MS,
    node: (
      <Frame label="Lo que tu perfil no cuenta" foot="Commits, pull requests, issues, reviews y repos nuevos">
        <Up i={1}>
          <p className="text-[24px] leading-[1.05] opacity-85">Tu perfil de GitHub dice</p>
          <Big text={num(t.publicContributions)} max={5} className="outline-text mt-2" />
        </Up>
        <Up i={2} delay={1.2}>
          <p className="text-[28px] leading-[1.05]">En realidad fueron</p>
          <Big text={num(t.contributions)} color={C.lime} max={12} className="mt-2">
            <Count to={t.contributions} delay={1.4} />
          </Big>
          <div className="mt-5 flex h-4 gap-1" aria-hidden>
            <div className="rounded-[4px] bg-green" style={{ width: `${pubShare * 100}%` }} />
            <motion.div
              className="rounded-[4px] bg-lime"
              initial={{ width: 0 }}
              animate={{ width: `${(1 - pubShare) * 100}%` }}
              transition={{ delay: 2, duration: 0.9, ease: EASE_OUT }}
            />
          </div>
          <p className="label mt-3 flex justify-between">
            <span className="text-green">Público</span>
            <span className="text-lime">{num(t.privateContributions)} privadas</span>
          </p>
        </Up>
      </Frame>
    ),
  });

  // 6. Mejor mes
  const bestMonth = w.months.indexOf(Math.max(...w.months));
  const maxMonth = Math.max(...w.months, 1);
  const daysInBest = new Date(Date.UTC(w.year, bestMonth + 1, 0)).getUTCDate();
  const name = monthName(bestMonth);
  slides.push({
    id: "month",
    bg: C.tangerine,
    duration: STILL_MS,
    node: (
      <Frame label="Mejor mes">
        <Up i={1}>
          <p className="text-[28px] leading-[1.05]">Todos tienen un mes en que todo sale. El tuyo fue</p>
        </Up>
        <Up i={2}>
          <Big text={name} max={7} className="capitalize" />
        </Up>
        <Up i={3}>
          <p className="text-[24px] leading-[1.05]">
            {num(w.months[bestMonth])} contribuciones en {daysInBest} días.
          </p>
        </Up>
        <div className="mt-2 flex items-end justify-between" aria-hidden>
          {w.months.map((m, i) => {
            const n = Math.max(m > 0 ? 1 : 0, Math.round((m / maxMonth) * 8));
            return (
              <div key={i} className="flex flex-col items-center gap-1">
                <div className="flex flex-col-reverse gap-[3px]">
                  {Array.from({ length: n }, (_, k) => (
                    <motion.span
                      key={k}
                      className="block h-[18px] w-[18px] rounded-[3px] bg-ink"
                      style={{ opacity: i === bestMonth ? 1 : 0.28 }}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 520, damping: 30, delay: 0.5 + i * 0.04 + k * 0.03 }}
                    />
                  ))}
                </div>
                <span className="label">{MONTHS_SHORT[i]}</span>
              </div>
            );
          })}
        </div>
      </Frame>
    ),
  });

  // 7. Día de la semana
  const ranked = w.weekdays
    .map((n, i) => ({ n, i }))
    .sort((a, b) => b.n - a.n);
  const best = ranked[0];
  slides.push({
    id: "day",
    bg: C.lilac,
    duration: STILL_MS,
    node: (
      <Frame label="Tu día" foot={`${num(best.n)} contribuciones los ${weekdayPlural(best.i)}`}>
        <Up i={1}>
          <p className="text-[26px] leading-[1.05]">Miramos tu semana. Un día le ganó a los demás.</p>
        </Up>
        <ol className="flex flex-col">
          {ranked.map((d, k) => (
            <motion.li
              key={d.i}
              className={`display text-[46px] capitalize leading-[0.95] ${k === 0 ? "" : "outline-text"}`}
              style={{ opacity: k === 0 ? 1 : Math.max(0.2, 0.75 - k * 0.1) }}
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: k === 0 ? 1 : Math.max(0.2, 0.75 - k * 0.1), x: 0 }}
              transition={{ duration: 0.48, ease: EASE_OUT, delay: 0.3 + k * 0.07 }}
            >
              {WEEKDAYS[d.i]}
            </motion.li>
          ))}
        </ol>
      </Frame>
    ),
  });

  // 8. Estrellas
  if (w.stars.total > 0) {
    slides.push({
      id: "stars",
      bg: C.ink,
      duration: STILL_MS,
      node: (
        <Frame label="Estrellas, de siempre">
          <Big text={num(w.stars.total)} color={C.lime} max={14}>
            <Count to={w.stars.total} />
          </Big>
          <Up i={2}>
            <p className="text-[28px] leading-[1.05]">
              {w.stars.newThisYear > 0
                ? `${num(w.stars.newThisYear)} llegaron este año.`
                : "Nadie las pidió. Llegaron solas."}
            </p>
          </Up>
        </Frame>
      ),
    });
  }

  // 9. Lenguajes
  if (w.languages.length > 0) {
    const [lead, ...rest] = w.languages.slice(0, 5);
    slides.push({
      id: "languages",
      bg: C.paper,
      duration: STILL_MS,
      node: (
        <Frame label="Lenguajes">
          <Up i={1}>
            <p className="text-[30px] leading-[1.05]">Estos cinco te respondieron.</p>
          </Up>
          <Up i={2}>
            <div className="chip-lg -rotate-3 bg-ink p-5 text-paper">
              <div className="flex items-start justify-between">
                <span className="display text-[64px] text-lime">1</span>
                <span className="label text-lime">{Math.round(lead.share * 100)}% de tu código</span>
              </div>
              <p className="display mt-2 truncate text-[44px]">{lead.name}</p>
            </div>
          </Up>
          <ul className="mt-2">
            {rest.map((l, k) => (
              <motion.li
                key={l.name}
                className="flex items-baseline gap-4 border-t border-ink/15 py-2"
                {...rise(0.5 + k * 0.06)}
              >
                <span className="display w-8 text-[32px]">{k + 2}</span>
                <span className="flex-1 truncate text-[22px]">{l.name}</span>
                <span className="label">{Math.round(l.share * 100)}%</span>
              </motion.li>
            ))}
          </ul>
        </Frame>
      ),
    });
  }

  // 10. Calendario (lo propio: público contra privado)
  slides.push({
    id: "calendar",
    bg: C.green,
    duration: STILL_MS,
    node: (
      <Frame
        label="Calendario"
        foot={
          <span className="flex gap-5">
            <span className="whitespace-nowrap"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-[2px] bg-ink" />Más público</span>
            <span className="whitespace-nowrap"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-[2px] bg-paper" />Más privado</span>
          </span>
        }
      >
        <Up i={1}>
          <Big text={num(w.activeDays)} max={10} />
        </Up>
        <Up i={2}>
          <p className="text-[28px] leading-[1.05]">
            días con código, de {num(w.days.length)}. Primero lo que ve todo el mundo; después, lo demás.
          </p>
        </Up>
        <Heatmap
          days={w.days}
          reveal
          split
          publicColor={C.ink}
          privateColor={C.paper}
          emptyColor="#2fae45"
          className="w-full"
        />
      </Frame>
    ),
  });

  // 11. Repos
  const top = w.repos.slice(0, 5);
  if (top.length > 0) {
    let privIndex = 0;
    slides.push({
      id: "repos",
      bg: C.cobalt,
      duration: STILL_MS,
      node: (
        <Frame
          label="Donde más escribiste"
          foot={`${num(w.repos.length)} repos este año, ${num(privateRepos)} privados`}
        >
          <ol className="flex flex-col">
            {top.map((r, i) => {
              const label = repoLabel(r.name, r.isPrivate, hidePrivate, r.isPrivate ? privIndex++ : 0);
              return (
                <motion.li
                  key={r.name}
                  className="flex items-baseline gap-4 border-t border-paper/20 py-3"
                  {...rise(0.2 + i * 0.08)}
                >
                  <span className={`display w-8 text-[36px] ${i === 0 ? "text-lime" : ""}`}>{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-[22px]">
                    {r.isPrivate && <Lock className="mr-2 text-lime" />}
                    {label}
                  </span>
                  <span className="label tabular">{num(r.commits)}</span>
                </motion.li>
              );
            })}
          </ol>
          <p className="label text-lime">
            <Lock className="mr-1" /> privado
          </p>
        </Frame>
      ),
    });
  }

  // 12. Lo que entregaste
  const rows: [string, number][] = (
    [
      ["Commits", t.commits],
      ["Pull requests", t.pullRequests],
      ["Reviews", t.reviews],
      ["Issues", t.issues],
      ["Repos nuevos", t.newRepos],
    ] as [string, number][]
  ).filter(([, n]) => n > 0);
  slides.push({
    id: "work",
    bg: C.pink,
    duration: STILL_MS,
    node: (
      <Frame label="Lo que entregaste">
        <ul>
          {rows.map(([label, n], i) => (
            <motion.li
              key={label}
              className="flex items-baseline justify-between border-t border-ink/20 py-3"
              {...rise(0.2 + i * 0.08)}
            >
              <span className="label">{label}</span>
              <span className="display tabular text-[48px]">
                <Count to={n} delay={0.3 + i * 0.08} />
              </span>
            </motion.li>
          ))}
        </ul>
      </Frame>
    ),
  });

  // 13. Ritmo
  const p = PERSONAS[w.persona];
  const hours = w.hours;
  const maxHour = hours ? Math.max(...hours, 1) : 1;
  const peakHour = hours ? hours.indexOf(Math.max(...hours)) : null;
  slides.push({
    id: "rhythm",
    bg: C.lilac,
    duration: STILL_MS,
    node: (
      <Frame
        label="Tu ritmo"
        foot={
          w.busiestDay
            ? `Día más intenso: ${longDate(w.busiestDay.date)}, ${num(w.busiestDay.count)} contribuciones`
            : undefined
        }
      >
        <Up i={1}>
          <h2 className="display text-[54px]">{p.title}</h2>
        </Up>
        <Up i={2}>
          <p className="text-[24px] leading-[1.05]">{p.line}</p>
        </Up>
        {hours && (
          <div>
            <div className="flex h-28 items-end gap-[3px]" aria-hidden>
              {hours.map((h, i) => (
                <motion.div
                  key={i}
                  className="flex-1 rounded-[3px] bg-ink"
                  style={{ opacity: i === peakHour ? 1 : 0.3 }}
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(4, (h / maxHour) * 100)}%` }}
                  transition={{ delay: 0.4 + i * 0.02, duration: 0.5, ease: EASE_OUT }}
                />
              ))}
            </div>
            <div className="label mt-1 flex justify-between">
              <span>0 h</span>
              <span>6 h</span>
              <span>12 h</span>
              <span>18 h</span>
              <span>23 h</span>
            </div>
            {peakHour !== null && <p className="mt-3 text-[22px]">Hora pico: {peakHour}:00.</p>}
          </div>
        )}
      </Frame>
    ),
  });

  return slides;
}
