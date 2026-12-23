import { useEffect, useState } from "react";
export type Grid = "cal" | "pak";
export type RecordRow = Record<string, number | string | null>;
export type Summary = {
  grids: Record<Grid, {
    profile: number[];
    origins: number[];
    defaultOrigins: Record<number, number>;
    count: number;
  }>;
  tables: Record<string, RecordRow[]>;
};
export type Data = { times: string[]; values: number[][] };
export type Prediction = {
  warnings: string[];
  predictions: Record<string, number[]>;
  scores: Record<number, RecordRow[]>;
};
export const api =
  process.env.NEXT_PUBLIC_API_URL ??
  (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : "");
const root = api || process.env.NEXT_PUBLIC_BASE_PATH || "";
export function useData<T>(path: string) {
  const [state, set] = useState<{ key: string; data?: T; error?: boolean }>({
    key: "",
  });
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(root + "/data/" + path + ".json", { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => set({ key: path, data }))
      .catch(() => {
        if (!ctrl.signal.aborted) set({ key: path, error: true });
      });
    return () => ctrl.abort();
  }, [path]);
  return path === state.key ? state : { data: undefined, error: false };
}
export const two = (n: number) => String(n).padStart(2, "0");
export const hours = Array.from({ length: 24 }, (_, i) => two(i) + ":00");
export const day = (date: string) => date.slice(0, 10);
export const dateLabel = (date: string) =>
  new Date(day(date) + "T00:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export const pretty = (n: number) => Math.round(n).toLocaleString("en-US");
export const seasons = [
  "All seasons",
  "Summer · Jun–Aug",
  "Winter · Dec–Feb",
  "Shoulder · Mar–May, Sep–Nov",
];
export const names = { cal: "California", pak: "Pakistan" };
export function aggregate(
  data: Data,
  start: string,
  end: string,
  season: number,
) {
  const totals = hours.map(() => [0, 0, 0, 0]);
  const counts = hours.map(() => 0);
  const peak = [-Infinity, -Infinity, -Infinity];
  let sum = 0,
    count = 0,
    first = -1,
    last = 0;
  const selected: boolean[] = [];
  data.times.forEach((stamp, i) => {
    const date = day(stamp),
      month = +date.slice(5, 7);
    if (date < start || date > end) return;
    const group =
      month >= 6 && month <= 8 ? 1 : month <= 2 || month === 12 ? 2 : 3;
    if (season && group !== season) return;
    if (first < 0) first = i;
    last = i;
    selected[i] = true;
    const hr = +stamp.slice(11, 13);
    counts[hr]++;
    const row = data.values[i];
    count++;
    sum += row[0];
    row.forEach((v, j) => {
      totals[hr][j] += v;
      if (j < 3) peak[j] = Math.max(v, peak[j]);
    });
  });
  if (!count || counts.some((c) => !c)) return null;
  const profile = [0, 1, 2, 3].map((j) =>
    totals.map((v, h) => v[j] / counts[h]),
  );
  const series = [0, 1, 2].map((j) =>
    data.values
      .slice(first, last + 1)
      .map((r, i) => (selected[first + i] ? r[j] : null)),
  );
  return {
    profile,
    peak,
    mean: sum / count,
    count,
    series,
    times: data.times.slice(first, last + 1),
  };
}
