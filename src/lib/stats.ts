import type { Day, LanguageStat, Persona, Streaks } from "./types";

const DAY_MS = 86_400_000;

function dayIndex(date: string): number {
  return Math.round(Date.parse(date + "T00:00:00Z") / DAY_MS);
}

/** Rachas sobre días ordenados. `today` (YYYY-MM-DD) limita la racha actual. */
export function computeStreaks(days: Day[], today: string): Streaks {
  const active = days
    .filter((d) => d.total > 0 && d.date <= today)
    .map((d) => d.date)
    .sort();

  let longest = 0;
  let longestStart: string | null = null;
  let longestEnd: string | null = null;
  let runStart = 0;

  for (let i = 0; i < active.length; i++) {
    if (i > 0 && dayIndex(active[i]) - dayIndex(active[i - 1]) !== 1) {
      runStart = i;
    }
    const len = i - runStart + 1;
    if (len > longest) {
      longest = len;
      longestStart = active[runStart];
      longestEnd = active[i];
    }
  }

  // Racha actual: termina hoy o ayer (hoy puede no tener commits todavía).
  let current = 0;
  if (active.length > 0) {
    const last = active[active.length - 1];
    const gap = dayIndex(today) - dayIndex(last);
    if (gap <= 1) {
      current = 1;
      for (let i = active.length - 1; i > 0; i--) {
        if (dayIndex(active[i]) - dayIndex(active[i - 1]) === 1) current++;
        else break;
      }
    }
  }

  return { longest, longestStart, longestEnd, current };
}

export function busiestDay(days: Day[]): { date: string; count: number } | null {
  let best: Day | null = null;
  for (const d of days) if (!best || d.total > best.total) best = d;
  return best && best.total > 0 ? { date: best.date, count: best.total } : null;
}

export function monthTotals(days: Day[]): number[] {
  const out = new Array(12).fill(0);
  for (const d of days) out[Number(d.date.slice(5, 7)) - 1] += d.total;
  return out;
}

/** Totales por día de la semana, índice 0 = lunes. */
export function weekdayTotals(days: Day[]): number[] {
  const out = new Array(7).fill(0);
  for (const d of days) {
    const js = new Date(d.date + "T00:00:00Z").getUTCDay(); // 0 = domingo
    out[(js + 6) % 7] += d.total;
  }
  return out;
}

/** Hora local (0-23) de cada fecha ISO, en la zona horaria dada. */
export function hourHistogram(isoDates: string[], timeZone: string): number[] {
  const fmt = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    hourCycle: "h23",
    timeZone,
  });
  const out = new Array(24).fill(0);
  for (const iso of isoDates) {
    const h = Number(fmt.format(new Date(iso)));
    if (h >= 0 && h < 24) out[h]++;
  }
  return out;
}

export function persona(hours: number[] | null, weekdays: number[]): Persona {
  const week = weekdays.reduce((a, b) => a + b, 0);
  const weekend = weekdays[5] + weekdays[6];
  if (week > 0 && weekend / week > 0.35) return "finde";
  if (!hours || hours.every((h) => h === 0)) return "diurno";

  const bucket = (from: number, to: number) => {
    let s = 0;
    for (let h = from; h !== to; h = (h + 1) % 24) s += hours[h];
    return s;
  };
  const buckets: [Persona, number][] = [
    ["madrugador", bucket(5, 11)],
    ["diurno", bucket(11, 17)],
    ["vespertino", bucket(17, 22)],
    ["buho", bucket(22, 5)],
  ];
  buckets.sort((a, b) => b[1] - a[1]);
  return buckets[0][0];
}

export interface RepoLanguages {
  commits: number;
  languages: { name: string; color: string | null; size: number }[];
}

/** Lenguajes ponderados por commits: cada repo reparte sus commits según los bytes de cada lenguaje. */
export function weightedLanguages(repos: RepoLanguages[], top = 6): LanguageStat[] {
  const score = new Map<string, { color: string; value: number }>();
  for (const r of repos) {
    const bytes = r.languages.reduce((a, l) => a + l.size, 0);
    if (bytes === 0 || r.commits === 0) continue;
    for (const l of r.languages) {
      const prev = score.get(l.name) ?? { color: l.color ?? "#8892a6", value: 0 };
      prev.value += (r.commits * l.size) / bytes;
      score.set(l.name, prev);
    }
  }
  const total = [...score.values()].reduce((a, s) => a + s.value, 0);
  if (total === 0) return [];
  return [...score.entries()]
    .map(([name, s]) => ({ name, color: s.color, share: s.value / total }))
    .sort((a, b) => b.share - a.share)
    .slice(0, top);
}

export interface ScannedCommit {
  authoredDate: string;
  messageHeadline: string;
}

/**
 * Fechas de commits únicos. Un mismo commit aparece en varias ramas, y tras un rebase o un
 * cherry-pick cambia de SHA pero conserva fecha de autor y título: esa pareja es la clave.
 */
export function uniqueCommitDates(commits: ScannedCommit[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of commits) {
    const key = `${c.authoredDate}\u0000${c.messageHeadline}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c.authoredDate);
  }
  return out;
}
