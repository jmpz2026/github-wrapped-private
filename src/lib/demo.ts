import {
  busiestDay,
  computeStreaks,
  monthTotals,
  persona,
  weekdayTotals,
  weightedLanguages,
} from "./stats";
import type { Day, RepoStat, Wrapped } from "./types";

/**
 * Año inventado para `?demo=1`: sirve para las capturas del README y para probar la interfaz sin
 * token. Generador con semilla fija, así cada carga sale igual.
 */
export function demoWrapped(year: number): Wrapped {
  const rand = mulberry32(2026);
  const jan1 = Date.UTC(year, 0, 1);
  const length = Math.round((Date.UTC(year + 1, 0, 1) - jan1) / 86_400_000);

  const days: Day[] = Array.from({ length }, (_, i) => {
    const date = new Date(jan1 + i * 86_400_000).toISOString().slice(0, 10);
    const weekend = [0, 6].includes(new Date(jan1 + i * 86_400_000).getUTCDay());
    // Temporadas de mucho trabajo, un parón en agosto y fines de semana más tranquilos.
    const season = 1 + Math.sin(i / 30) * 0.6 + (i > 210 && i < 235 ? -1.4 : 0);
    const active = rand() < (weekend ? 0.45 : 0.86) * Math.max(season, 0.15);
    if (!active) return { date, total: 0, privateCommits: 0 };
    const total = 1 + Math.floor(rand() * 9 * Math.max(season, 0.3));
    const privateCommits = Math.round(total * (0.55 + rand() * 0.4));
    return { date, total, privateCommits };
  });

  const contributions = days.reduce((a, d) => a + d.total, 0);
  const privateCommits = days.reduce((a, d) => a + d.privateCommits, 0);

  const repos: RepoStat[] = [
    { name: "ada/api-pedidos", isPrivate: true, commits: 0, stars: 0, url: "#", language: "TypeScript", languageColor: "#3178c6" },
    { name: "ada/motor-juego", isPrivate: true, commits: 0, stars: 0, url: "#", language: "Rust", languageColor: "#dea584" },
    { name: "ada/dotfiles", isPrivate: false, commits: 0, stars: 41, url: "#", language: "Shell", languageColor: "#89e051" },
    { name: "ada/cuaderno", isPrivate: false, commits: 0, stars: 12, url: "#", language: "Python", languageColor: "#3572A5" },
    { name: "ada/tienda-web", isPrivate: true, commits: 0, stars: 0, url: "#", language: "Go", languageColor: "#00ADD8" },
    { name: "ada/charlas", isPrivate: false, commits: 0, stars: 3, url: "#", language: "CSS", languageColor: "#663399" },
  ];
  const shares = [0.38, 0.24, 0.14, 0.11, 0.09, 0.04];
  repos.forEach((r, i) => (r.commits = Math.round(contributions * 0.92 * shares[i])));

  const weekdays = weekdayTotals(days);
  // Más actividad por la tarde y la noche.
  const hours = Array.from({ length: 24 }, (_, h) =>
    Math.round(40 * Math.exp(-((h - 21) ** 2) / 18) + 25 * Math.exp(-((h - 15) ** 2) / 10)),
  );
  const lastDay = days[days.length - 1].date;

  return {
    year,
    generatedAt: new Date(Date.UTC(year, 11, 31)).toISOString(),
    user: { login: "ada-demo", name: "Ada Demo", avatarUrl: AVATAR },
    totals: {
      contributions,
      privateContributions: privateCommits,
      publicContributions: contributions - privateCommits,
      commits: Math.round(contributions * 0.92),
      privateCommits,
      pullRequests: 64,
      reviews: 38,
      issues: 21,
      newRepos: 7,
      restricted: 0,
    },
    days,
    activeDays: days.filter((d) => d.total > 0).length,
    streaks: computeStreaks(days, lastDay),
    busiestDay: busiestDay(days),
    months: monthTotals(days),
    weekdays,
    hours,
    persona: persona(hours, weekdays),
    repos,
    languages: weightedLanguages(
      repos.map((r) => ({
        commits: r.commits,
        languages: [{ name: r.language!, color: r.languageColor, size: 1 }],
      })),
    ),
    stars: { total: 56, newThisYear: 19 },
  };
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Avatar dibujado en SVG: ni datos reales ni peticiones a terceros. */
const AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#C9B3FF"/>` +
      `<circle cx="48" cy="38" r="18" fill="#0B0B0B"/><rect x="18" y="62" width="60" height="40" rx="30" fill="#0B0B0B"/></svg>`,
  );
