"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import type { Day } from "@/lib/types";

const CELL = 11;
const GAP = 3;
/** Separación entre los dos semestres con `split`. */
const BLOCK_GAP = 10;

function level(n: number, max: number): number {
  if (n <= 0) return 0;
  const r = n / max;
  if (r < 0.08) return 0.35;
  if (r < 0.25) return 0.55;
  if (r < 0.5) return 0.78;
  return 1;
}

interface Props {
  days: Day[];
  publicColor?: string;
  privateColor?: string;
  emptyColor?: string;
  /** Muestra primero solo lo público y después enciende lo privado. */
  reveal?: boolean;
  /** Parte el año en dos bloques apilados: celdas el doble de grandes en un marco estrecho. */
  split?: boolean;
  className?: string;
}

/**
 * Calendario del año. Cada día se pinta con el color de lo que dominó:
 * público (lo que GitHub ya muestra) o privado (lo que solo ves aquí).
 */
export function Heatmap({
  days,
  // Hex y no var(--…): framer-motion solo interpola colores concretos.
  publicColor = "#39D353",
  privateColor = "#D4FF3F",
  emptyColor = "#1d1d1b",
  reveal = false,
  split = false,
  className,
}: Props) {
  const reduce = useReducedMotion();
  const [lit, setLit] = useState(!reveal || !!reduce);

  useEffect(() => {
    if (!reveal || reduce) return;
    const t = setTimeout(() => setLit(true), 1300);
    return () => clearTimeout(t);
  }, [reveal, reduce]);

  if (days.length === 0) return null;
  const year = Number(days[0].date.slice(0, 4));
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const offset = (jan1.getUTCDay() + 6) % 7; // lunes = 0
  const max = Math.max(...days.map((d) => d.total), 1);
  // Año completo: los días que aún no pasan salen vacíos para que la grilla llene el ancho.
  const yearLength = Math.round((Date.UTC(year + 1, 0, 1) - jan1.getTime()) / 86_400_000);
  const byDate = new Map(days.map((d) => [d.date, d]));
  const full: Day[] = Array.from({ length: yearLength }, (_, i) => {
    const date = new Date(jan1.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    return byDate.get(date) ?? { date, total: 0, privateCommits: 0 };
  });
  const weeks = Math.ceil((offset + yearLength) / 7);
  const cols = split ? Math.ceil(weeks / 2) : weeks;
  const blockH = 7 * (CELL + GAP) - GAP;
  const blocks = split ? 2 : 1;

  return (
    <svg
      viewBox={`0 0 ${cols * (CELL + GAP) - GAP} ${blocks * blockH + (blocks - 1) * BLOCK_GAP}`}
      className={className}
      role="img"
      aria-label={`Calendario de ${year}: cada día lleva el color de lo que dominó, público o privado`}
    >
      {full.map((d) => {
        const idx =
          offset + Math.round((Date.parse(d.date + "T00:00:00Z") - jan1.getTime()) / 86_400_000);
        const week = Math.floor(idx / 7);
        const dow = idx % 7;
        const block = Math.floor(week / cols);
        const pub = d.total - d.privateCommits;
        const privateWins = d.privateCommits > pub;
        // Antes de encender: solo se ve lo público.
        const shown = lit ? d.total : pub;
        const fill = shown === 0 ? emptyColor : lit && privateWins ? privateColor : publicColor;
        const opacity = shown === 0 ? 1 : level(shown, max);
        return (
          <motion.rect
            key={d.date}
            x={(week % cols) * (CELL + GAP)}
            y={block * (blockH + BLOCK_GAP) + dow * (CELL + GAP)}
            width={CELL}
            height={CELL}
            rx={2}
            initial={false}
            animate={{ fill, opacity }}
            transition={{ duration: reduce ? 0 : 0.45, delay: reduce || !reveal ? 0 : week * 0.018 }}
          >
            <title>{`${d.date}: ${d.total} (${d.privateCommits} privados)`}</title>
          </motion.rect>
        );
      })}
    </svg>
  );
}
