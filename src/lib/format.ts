import type { Persona } from "./types";

const nf = new Intl.NumberFormat("es");
export const num = (n: number) => nf.format(n);

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
export const WEEKDAYS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
export const WEEKDAYS_SHORT = ["L", "M", "X", "J", "V", "S", "D"];
export const MONTHS_SHORT = ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

export const monthName = (i: number) => MONTHS[i];

export function longDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} de ${MONTHS[m - 1]}`;
}

export const PERSONAS: Record<Persona, { title: string; line: string }> = {
  madrugador: { title: "Madrugador", line: "Tus commits llegan antes de que el resto abra el correo." },
  diurno: { title: "Horario de oficina", line: "Programas cuando hay luz. La mayor parte de tu código nace a mediodía." },
  vespertino: { title: "De tarde", line: "Tu mejor código sale cuando el día ya va de bajada." },
  buho: { title: "Búho nocturno", line: "La mayoría de tus commits tienen fecha de madrugada." },
  finde: { title: "Guerrero de fin de semana", line: "Sábado y domingo pesan más en tu año que en el de casi todos." },
};

/** Nombre de repo para mostrar; los privados se pueden ocultar. */
export function repoLabel(name: string, isPrivate: boolean, hidePrivate: boolean, index: number): string {
  if (isPrivate && hidePrivate) return `Repo privado ${index + 1}`;
  return name.split("/")[1] ?? name;
}

/** Paleta de las slides (hex: framer-motion solo interpola colores concretos). */
export const C = {
  ink: "#0B0B0B",
  paper: "#F6F4EE",
  green: "#39D353",
  lime: "#D4FF3F",
  pink: "#FF4FB0",
  cobalt: "#2E3BFF",
  tangerine: "#FF6A1F",
  lilac: "#C9B3FF",
} as const;

/** Texto ink sobre fondos claros y paper sobre oscuros (luminancia percibida, umbral 140). */
export function fgOn(bg: string): string {
  const h = bg.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 140 ? C.ink : C.paper;
}

/** Nombre del día en plural para "los martes", "los sábados". */
export const weekdayPlural = (i: number) => (i >= 5 ? `${WEEKDAYS[i]}s` : WEEKDAYS[i]);
