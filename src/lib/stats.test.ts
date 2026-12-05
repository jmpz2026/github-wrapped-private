import { describe, expect, it } from "vitest";
import {
  busiestDay,
  computeStreaks,
  hourHistogram,
  monthTotals,
  persona,
  uniqueCommitDates,
  weekdayTotals,
  weightedLanguages,
} from "./stats";
import type { Day } from "./types";

const d = (date: string, total: number): Day => ({ date, total, privateCommits: 0 });

describe("computeStreaks", () => {
  it("encuentra la racha más larga y sus fechas", () => {
    const days = [
      d("2026-01-01", 1),
      d("2026-01-02", 3),
      d("2026-01-03", 0),
      d("2026-01-04", 2),
      d("2026-01-05", 1),
      d("2026-01-06", 5),
    ];
    const s = computeStreaks(days, "2026-12-31");
    expect(s.longest).toBe(3);
    expect(s.longestStart).toBe("2026-01-04");
    expect(s.longestEnd).toBe("2026-01-06");
    expect(s.current).toBe(0);
  });

  it("cuenta la racha actual si termina hoy o ayer", () => {
    const days = [d("2026-03-01", 1), d("2026-03-02", 1), d("2026-03-03", 0)];
    expect(computeStreaks(days, "2026-03-03").current).toBe(2);
    expect(computeStreaks(days, "2026-03-02").current).toBe(2);
    expect(computeStreaks(days, "2026-03-04").current).toBe(0);
  });

  it("cruza el cambio de mes", () => {
    const days = [d("2026-01-31", 1), d("2026-02-01", 1)];
    expect(computeStreaks(days, "2026-02-01").longest).toBe(2);
  });

  it("ignora días futuros", () => {
    const days = [d("2026-05-01", 1), d("2026-05-02", 1)];
    expect(computeStreaks(days, "2026-05-01").longest).toBe(1);
  });

  it("sin actividad", () => {
    expect(computeStreaks([d("2026-01-01", 0)], "2026-01-01")).toEqual({
      longest: 0,
      longestStart: null,
      longestEnd: null,
      current: 0,
    });
  });
});

describe("totales", () => {
  it("mes y día de semana", () => {
    const days = [d("2026-01-05", 2), d("2026-02-07", 3), d("2026-02-08", 1)];
    const m = monthTotals(days);
    expect(m[0]).toBe(2);
    expect(m[1]).toBe(4);
    const w = weekdayTotals(days);
    expect(w[0]).toBe(2); // 2026-01-05 es lunes
    expect(w[5]).toBe(3); // sábado
    expect(w[6]).toBe(1); // domingo
  });

  it("día más activo", () => {
    expect(busiestDay([d("2026-01-01", 1), d("2026-01-02", 9)])).toEqual({
      date: "2026-01-02",
      count: 9,
    });
    expect(busiestDay([d("2026-01-01", 0)])).toBeNull();
  });
});

describe("hourHistogram", () => {
  it("convierte a la zona horaria", () => {
    const h = hourHistogram(["2026-06-01T03:30:00Z"], "America/Santiago");
    expect(h[23]).toBe(1); // UTC-4
  });
});

describe("persona", () => {
  const weekdays = [10, 10, 10, 10, 10, 1, 1];
  it("búho nocturno", () => {
    const hours = new Array(24).fill(0);
    hours[1] = 20;
    hours[14] = 5;
    expect(persona(hours, weekdays)).toBe("buho");
  });
  it("finde gana si más de 35% es sábado y domingo", () => {
    expect(persona(null, [1, 1, 1, 1, 1, 5, 5])).toBe("finde");
  });
});

describe("weightedLanguages", () => {
  it("pondera por commits y bytes", () => {
    const langs = weightedLanguages([
      { commits: 90, languages: [{ name: "Java", color: "#b07219", size: 100 }] },
      {
        commits: 10,
        languages: [
          { name: "TypeScript", color: "#3178c6", size: 50 },
          { name: "Java", color: "#b07219", size: 50 },
        ],
      },
    ]);
    expect(langs[0].name).toBe("Java");
    expect(langs[0].share).toBeCloseTo(0.95);
    expect(langs[1].share).toBeCloseTo(0.05);
  });
});

describe("uniqueCommitDates", () => {
  it("quita el mismo commit visto en varias ramas o reescrito por un rebase", () => {
    const a = { authoredDate: "2026-03-01T10:00:00Z", messageHeadline: "feat: a" };
    const b = { authoredDate: "2026-03-01T11:00:00Z", messageHeadline: "fix: b" };
    expect(uniqueCommitDates([a, b, { ...a }, b])).toEqual([a.authoredDate, b.authoredDate]);
  });

  it("mantiene commits distintos con la misma fecha", () => {
    const d = "2026-03-01T10:00:00Z";
    expect(
      uniqueCommitDates([
        { authoredDate: d, messageHeadline: "uno" },
        { authoredDate: d, messageHeadline: "dos" },
      ]),
    ).toEqual([d, d]);
  });
});
