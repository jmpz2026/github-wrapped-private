export interface Day {
  date: string; // YYYY-MM-DD
  total: number; // contribuciones del calendario (público + privado)
  privateCommits: number; // commits en repos privados ese día
}

export interface RepoStat {
  name: string; // owner/name
  isPrivate: boolean;
  commits: number;
  stars: number;
  url: string;
  language: string | null;
  languageColor: string | null;
}

export interface LanguageStat {
  name: string;
  color: string;
  share: number; // 0..1
}

export interface Streaks {
  longest: number;
  longestStart: string | null;
  longestEnd: string | null;
  current: number;
}

export type Persona =
  | "madrugador"
  | "diurno"
  | "vespertino"
  | "buho"
  | "finde";

export interface Wrapped {
  year: number;
  generatedAt: string;
  user: { login: string; name: string | null; avatarUrl: string };
  totals: {
    contributions: number;
    privateContributions: number;
    publicContributions: number;
    commits: number;
    privateCommits: number;
    pullRequests: number;
    reviews: number;
    issues: number;
    newRepos: number;
    restricted: number; // contribuciones privadas a las que el token no tiene acceso
  };
  days: Day[];
  activeDays: number;
  streaks: Streaks;
  busiestDay: { date: string; count: number } | null;
  months: number[]; // 12 totales
  weekdays: number[]; // 7 totales, 0 = lunes
  hours: number[] | null; // 24 commits por hora local, null si no hay muestra
  persona: Persona;
  repos: RepoStat[];
  languages: LanguageStat[];
  stars: { total: number; newThisYear: number };
}
