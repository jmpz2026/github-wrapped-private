import "server-only";
import { execFileSync } from "node:child_process";
import {
  busiestDay,
  computeStreaks,
  hourHistogram,
  monthTotals,
  persona,
  weekdayTotals,
  uniqueCommitDates,
  weightedLanguages,
  type RepoLanguages,
  type ScannedCommit,
} from "./stats";
import type { Day, RepoStat, Wrapped } from "./types";

const API = "https://api.github.com";
const HISTORY_BATCH = 10; // repos por consulta de historial
const MAX_PAGES_PER_REPO = 50; // 5000 commits por repo y año como tope
const MAX_BRANCHES = 50; // ramas por repo, las de commit más reciente

let cachedToken: string | null = null;

/** GITHUB_TOKEN de .env.local o, si no hay, el token de `gh auth token`. */
export function getToken(): string {
  if (cachedToken) return cachedToken;
  const env = process.env.GITHUB_TOKEN?.trim();
  if (env) return (cachedToken = env);
  try {
    const out = execFileSync("gh", ["auth", "token"], { encoding: "utf8" }).trim();
    if (out) return (cachedToken = out);
  } catch {
    // se informa abajo
  }
  throw new Error(
    "No hay token de GitHub. Ejecuta `gh auth login` o pon GITHUB_TOKEN en .env.local (scope repo).",
  );
}

export function timeZone(): string {
  return process.env.WRAPPED_TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
}

async function gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(`${API}/graphql`, {
    method: "POST",
    headers: {
      Authorization: `bearer ${getToken()}`,
      "Content-Type": "application/json",
      "User-Agent": "git-wrapped-local",
    },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok || json.errors) {
    const msg = json.errors?.map((e: { message: string }) => e.message).join("; ") ?? res.statusText;
    throw new Error(`GitHub GraphQL ${res.status}: ${msg}`);
  }
  return json.data as T;
}

function localDate(iso: string, tz: string): string {
  // en-CA formatea como YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso));
}

// ---------------------------------------------------------------------------
// 1. Lo que GitHub ya cuenta como contribución (calendario, PRs, repos públicos)
// ---------------------------------------------------------------------------

const YEAR_QUERY = `
query($from: DateTime!, $to: DateTime!) {
  viewer {
    id login name avatarUrl
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      totalRepositoryContributions
      restrictedContributionsCount
      contributionCalendar {
        weeks { contributionDays { date contributionCount } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, orderBy: { field: STARGAZERS, direction: DESC }) {
      nodes {
        stargazerCount
        stargazers(last: 100, orderBy: { field: STARRED_AT, direction: ASC }) { edges { starredAt } }
      }
    }
  }
}`;

interface YearData {
  viewer: {
    id: string;
    login: string;
    name: string | null;
    avatarUrl: string;
    contributionsCollection: {
      totalCommitContributions: number;
      totalPullRequestContributions: number;
      totalIssueContributions: number;
      totalPullRequestReviewContributions: number;
      totalRepositoryContributions: number;
      restrictedContributionsCount: number;
      contributionCalendar: {
        weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
      };
    };
    repositories: {
      nodes: { stargazerCount: number; stargazers: { edges: { starredAt: string }[] } }[];
    };
  };
}

const MONTH_QUERY = `
query($from: DateTime!, $to: DateTime!) {
  viewer {
    contributionsCollection(from: $from, to: $to) {
      commitContributionsByRepository(maxRepositories: 100) {
        repository { nameWithOwner isPrivate }
        contributions(first: 100) { nodes { occurredAt commitCount } }
      }
    }
  }
}`;

interface MonthData {
  viewer: {
    contributionsCollection: {
      commitContributionsByRepository: {
        repository: { nameWithOwner: string; isPrivate: boolean };
        contributions: { nodes: { occurredAt: string; commitCount: number }[] };
      }[];
    };
  };
}

/**
 * Commits que GitHub cuenta, por repo, y los privados por día.
 * Se consulta mes a mes porque cada mes cabe en una página de 100 días por repo.
 */
async function githubCommitCounts(year: number, until: Date, tz: string) {
  const ranges: { from: string; to: string }[] = [];
  for (let m = 0; m < 12; m++) {
    const from = new Date(Date.UTC(year, m, 1));
    if (from > until) break;
    const end = new Date(Date.UTC(year, m + 1, 1) - 1000);
    ranges.push({ from: from.toISOString(), to: (end > until ? until : end).toISOString() });
  }
  const months = await Promise.all(ranges.map((r) => gql<MonthData>(MONTH_QUERY, r)));
  const privateByDay = new Map<string, number>();
  const publicByRepo = new Map<string, number>();
  let privateTotal = 0;
  for (const m of months) {
    for (const repo of m.viewer.contributionsCollection.commitContributionsByRepository) {
      const name = repo.repository.nameWithOwner;
      for (const c of repo.contributions.nodes) {
        if (repo.repository.isPrivate) {
          const date = localDate(c.occurredAt, tz);
          privateByDay.set(date, (privateByDay.get(date) ?? 0) + c.commitCount);
          privateTotal += c.commitCount;
        } else {
          publicByRepo.set(name, (publicByRepo.get(name) ?? 0) + c.commitCount);
        }
      }
    }
  }
  return { privateByDay, privateTotal, publicByRepo };
}

// ---------------------------------------------------------------------------
// 2. Escaneo propio: historial de cada repo accesible, commits del usuario
// ---------------------------------------------------------------------------

interface RepoMeta {
  id: string;
  nameWithOwner: string;
  isPrivate: boolean;
  pushedAt: string | null;
  stargazerCount: number;
  url: string;
  primaryLanguage: { name: string; color: string | null } | null;
  languages: { edges: { size: number; node: { name: string; color: string | null } }[] };
}

const REPOS_QUERY = `
query($after: String) {
  viewer {
    repositories(
      first: 100, after: $after,
      affiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER],
      ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER],
      orderBy: { field: PUSHED_AT, direction: DESC }
    ) {
      pageInfo { hasNextPage endCursor }
      nodes {
        id nameWithOwner isPrivate pushedAt stargazerCount url
        primaryLanguage { name color }
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name color } }
        }
      }
    }
  }
}`;

/** Repos accesibles con push desde el inicio del año (orden por último push). */
async function reposPushedSince(start: string): Promise<RepoMeta[]> {
  const out: RepoMeta[] = [];
  let after: string | null = null;
  for (;;) {
    const data: {
      viewer: { repositories: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: RepoMeta[] } };
    } = await gql(REPOS_QUERY, { after });
    const page = data.viewer.repositories;
    let reachedOld = false;
    for (const r of page.nodes) {
      if (!r.pushedAt || r.pushedAt < start) {
        reachedOld = true;
        break;
      }
      out.push(r);
    }
    if (reachedOld || !page.pageInfo.hasNextPage) return out;
    after = page.pageInfo.endCursor;
  }
}

interface HistoryPage {
  totalCount: number;
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
  nodes: ScannedCommit[];
}

type HistoryTarget = { target: { history?: HistoryPage } } | null;
type HistoryNode = { defaultBranchRef?: HistoryTarget; target?: { history?: HistoryPage } } | null;

/** Lo que se escanea: la rama por defecto de un repo o una rama concreta (`Ref`). */
interface ScanTarget {
  repo: string; // nameWithOwner, para agrupar
  id: string;
  kind: "repo" | "ref";
}

function historyFragment(alias: string, t: ScanTarget, after: string | null): string {
  const cursor = after ? `, after: ${JSON.stringify(after)}` : "";
  const history = `target { ... on Commit {
      history(first: 100, since: $since, until: $until, author: { id: $author }${cursor}) {
        totalCount pageInfo { hasNextPage endCursor } nodes { authoredDate messageHeadline }
      }
    } }`;
  const body = t.kind === "repo" ? `... on Repository { defaultBranchRef { ${history} } }` : `... on Ref { ${history} }`;
  return `${alias}: node(id: ${JSON.stringify(t.id)}) { ${body} }`;
}

async function historyBatch(
  items: { target: ScanTarget; after: string | null }[],
  vars: { since: string; until: string; author: string },
): Promise<(HistoryPage | null)[]> {
  const body = items.map((it, i) => historyFragment(`r${i}`, it.target, it.after)).join("\n");
  const query = `query($since: GitTimestamp!, $until: GitTimestamp!, $author: ID!) {\n${body}\n}`;
  const data = await gql<Record<string, HistoryNode>>(query, vars);
  return items.map((it, i) => {
    const node = data[`r${i}`];
    const target = it.target.kind === "repo" ? node?.defaultBranchRef?.target : node?.target;
    return target?.history ?? null;
  });
}

/** Commits del usuario en cada objetivo, agrupados por repo (pueden repetirse entre ramas). */
async function scanCommits(
  targets: ScanTarget[],
  vars: { since: string; until: string; author: string },
): Promise<Map<string, ScannedCommit[]>> {
  const commits = new Map<string, ScannedCommit[]>();
  const pending: { target: ScanTarget; after: string | null; pages: number }[] = targets.map((target) => ({
    target,
    after: null,
    pages: 0,
  }));

  while (pending.length > 0) {
    const batch = pending.splice(0, HISTORY_BATCH);
    const pages = await historyBatch(batch, vars);
    batch.forEach((b, i) => {
      const page = pages[i];
      if (!page) return; // repo vacío o rama borrada
      const list = commits.get(b.target.repo) ?? [];
      list.push(...page.nodes);
      commits.set(b.target.repo, list);
      b.pages++;
      if (page.pageInfo.hasNextPage && b.pages < MAX_PAGES_PER_REPO) {
        pending.push({ ...b, after: page.pageInfo.endCursor });
      }
    });
  }
  return commits;
}

interface BranchNode {
  defaultBranchRef: { name: string } | null;
  refs: {
    nodes: {
      id: string;
      name: string;
      target: { committedDate?: string } | null;
      associatedPullRequests: { totalCount: number };
    }[];
  } | null;
}

/**
 * Ramas que no son la por defecto, con commits desde `since` y sin PR mergeado. Las mergeadas se
 * saltan: si fue squash o rebase sus commits ya están en la rama por defecto con otro SHA.
 */
async function extraBranches(repos: RepoMeta[], since: string): Promise<ScanTarget[]> {
  const out: ScanTarget[] = [];
  for (let i = 0; i < repos.length; i += HISTORY_BATCH) {
    const batch = repos.slice(i, i + HISTORY_BATCH);
    const body = batch
      .map(
        (r, j) => `r${j}: node(id: ${JSON.stringify(r.id)}) { ... on Repository {
      defaultBranchRef { name }
      refs(refPrefix: "refs/heads/", first: ${MAX_BRANCHES}, orderBy: { field: TAG_COMMIT_DATE, direction: DESC }) {
        nodes { id name target { ... on Commit { committedDate } } associatedPullRequests(states: MERGED) { totalCount } }
      }
    } }`,
      )
      .join("\n");
    const data = await gql<Record<string, BranchNode | null>>(`query {\n${body}\n}`);
    batch.forEach((r, j) => {
      const node = data[`r${j}`];
      for (const ref of node?.refs?.nodes ?? []) {
        if (ref.name === node?.defaultBranchRef?.name) continue;
        if (!ref.target?.committedDate || ref.target.committedDate < since) continue;
        if (ref.associatedPullRequests.totalCount > 0) continue;
        out.push({ repo: r.nameWithOwner, id: ref.id, kind: "ref" });
      }
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// 3. Unir todo
// ---------------------------------------------------------------------------

export async function buildWrapped(year: number): Promise<Wrapped> {
  const tz = timeZone();
  const now = new Date();
  const yearEnd = new Date(Date.UTC(year, 11, 31, 23, 59, 59));
  const until = now < yearEnd ? now : yearEnd;
  const since = new Date(Date.UTC(year, 0, 1)).toISOString();

  const data = await gql<YearData>(YEAR_QUERY, { from: since, to: until.toISOString() });
  const v = data.viewer;
  const cc = v.contributionsCollection;

  const [gh, repoMetas] = await Promise.all([
    githubCommitCounts(year, until, tz),
    reposPushedSince(since),
  ]);
  // Privados: rama por defecto y el resto de ramas vivas. Públicos: solo la por defecto, porque
  // ahí manda la cifra de GitHub, que tampoco cuenta otras ramas.
  const branches = await extraBranches(
    repoMetas.filter((r) => r.isPrivate),
    since,
  );
  const scanned = await scanCommits(
    [...repoMetas.map((r): ScanTarget => ({ repo: r.nameWithOwner, id: r.id, kind: "repo" })), ...branches],
    { since, until: until.toISOString(), author: v.id },
  );

  // Commits privados escaneados, por día local.
  const scanPrivateByDay = new Map<string, number>();
  const allDates: string[] = [];
  const repos: RepoStat[] = [];
  const langInput: RepoLanguages[] = [];

  for (const meta of repoMetas) {
    const list = uniqueCommitDates(scanned.get(meta.nameWithOwner) ?? []).filter((d) =>
      localDate(d, tz).startsWith(String(year)),
    );
    allDates.push(...list);
    // Público: manda el número de GitHub; si GitHub no lo contó, el escaneo.
    const commits = meta.isPrivate ? list.length : (gh.publicByRepo.get(meta.nameWithOwner) ?? list.length);
    if (meta.isPrivate) {
      for (const d of list) {
        const day = localDate(d, tz);
        scanPrivateByDay.set(day, (scanPrivateByDay.get(day) ?? 0) + 1);
      }
    }
    if (commits === 0) continue;
    repos.push({
      name: meta.nameWithOwner,
      isPrivate: meta.isPrivate,
      commits,
      stars: meta.stargazerCount,
      url: meta.url,
      language: meta.primaryLanguage?.name ?? null,
      languageColor: meta.primaryLanguage?.color ?? null,
    });
    langInput.push({
      commits,
      languages: meta.languages.edges.map((e) => ({ name: e.node.name, color: e.node.color, size: e.size })),
    });
  }

  // Repos públicos ajenos donde GitHub contó commits pero que no salen en el listado.
  const listed = new Set(repoMetas.map((r) => r.nameWithOwner));
  for (const [name, commits] of gh.publicByRepo) {
    if (listed.has(name)) continue;
    repos.push({
      name,
      isPrivate: false,
      commits,
      stars: 0,
      url: `https://github.com/${name}`,
      language: null,
      languageColor: null,
    });
  }
  repos.sort((a, b) => b.commits - a.commits);

  // Calendario: lo de GitHub, sin los privados que GitHub contó, más los privados escaneados.
  const days: Day[] = cc.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .filter((d) => d.date.startsWith(String(year)))
    .map((d) => {
      const priv = scanPrivateByDay.get(d.date) ?? 0;
      const base = Math.max(d.contributionCount - (gh.privateByDay.get(d.date) ?? 0), 0);
      return { date: d.date, total: base + priv, privateCommits: priv };
    });

  const privateCommits = days.reduce((a, d) => a + d.privateCommits, 0);
  const contributions = days.reduce((a, d) => a + d.total, 0);
  const commits = Math.max(cc.totalCommitContributions - gh.privateTotal, 0) + privateCommits;

  const hours = allDates.length > 0 ? hourHistogram(allDates, tz) : null;
  const weekdays = weekdayTotals(days);

  let starsTotal = 0;
  let starsNew = 0;
  for (const r of v.repositories.nodes) {
    starsTotal += r.stargazerCount;
    starsNew += r.stargazers.edges.filter((e) => e.starredAt.startsWith(String(year))).length;
  }

  const today = localDate(now.toISOString(), tz);

  return {
    year,
    generatedAt: now.toISOString(),
    user: { login: v.login, name: v.name, avatarUrl: v.avatarUrl },
    totals: {
      contributions: contributions + cc.restrictedContributionsCount,
      privateContributions: privateCommits + cc.restrictedContributionsCount,
      publicContributions: contributions - privateCommits,
      commits,
      privateCommits,
      pullRequests: cc.totalPullRequestContributions,
      reviews: cc.totalPullRequestReviewContributions,
      issues: cc.totalIssueContributions,
      newRepos: cc.totalRepositoryContributions,
      restricted: cc.restrictedContributionsCount,
    },
    days,
    activeDays: days.filter((d) => d.total > 0).length,
    streaks: computeStreaks(days, today),
    busiestDay: busiestDay(days),
    months: monthTotals(days),
    weekdays,
    hours,
    persona: persona(hours, weekdays),
    repos,
    languages: weightedLanguages(langInput),
    stars: { total: starsTotal, newThisYear: starsNew },
  };
}
