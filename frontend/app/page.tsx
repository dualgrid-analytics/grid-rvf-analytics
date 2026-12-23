"use client";
import { useState, useMemo, useEffect, useRef, type ReactNode } from "react";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  ScanLine,
  ChartSpline,
  BookOpen,
  ChevronDown,
  CalendarDays,
  RotateCcw,
  Sun,
  Flame,
  TrendingUp,
  Zap,
  Leaf,
  ArrowUpRight,
  Activity,
  Check,
  ArrowUp,
} from "lucide-react";
import Lenis from "lenis";
import Landscape from "./landscape";
import Plot, { colors, Modal } from "./plot";
import {
  aggregate,
  api,
  Data,
  dateLabel,
  day,
  Grid,
  hours,
  names,
  pretty,
  seasons,
  Summary,
  useData,
} from "./data";
import { Diagnostics, Seasonality, Forecast, Pending } from "./sections";

const tabs = ["Overview", "Seasonality", "Diagnostics", "Forecasting"];
const titles = [
  "Grid overview",
  "Seasonal decomposition",
  "Statistical diagnostics",
  "Demand forecasting",
];
const icons = [LayoutDashboard, ChartSpline, ScanLine, ChartNoAxesCombined];
function Flag({ grid }: { grid: Grid }) {
  return grid === "cal" ? (
    <svg viewBox="0 0 24 16" className="flag" aria-hidden>
      <rect width="24" height="16" fill="white" />
      {Array.from({ length: 7 }, (_, i) => (
        <rect key={i} y={i * 2.46} width="24" height="1.23" fill="#cf4054" />
      ))}
      <rect width="11" height="8.6" fill="#354680" />
      {Array.from({ length: 15 }, (_, i) => (
        <circle
          key={i}
          cx={1.3 + (i % 5) * 2.1}
          cy={1.6 + Math.floor(i / 5) * 2.6}
          r=".51"
          fill="white"
        />
      ))}
    </svg>
  ) : (
    <svg className="flag" viewBox="0 0 24 16" aria-hidden>
      <rect width="24" height="16" fill="#08643c" />
      <rect width="6" height="16" fill="white" />
      <circle cx="15" cy="8" r="5" fill="white" />
      <circle cx="16.5" cy="6.8" r="4.5" fill="#08643c" />
      <path fill="white" d="m17 4 1 3-3-2h4l-3 2Z" />
    </svg>
  );
}
function Picker({
  children,
  label,
  options,
  onPick,
}: {
  children: ReactNode;
  label: string;
  options?: string[];
  onPick?: (i: number) => void;
}) {
  const [open, set] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!ref.current?.contains(e.target as Node)) set(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      className="picker"
      ref={ref}
      onBlur={(e) => {
        if (e.relatedTarget && !ref.current?.contains(e.relatedTarget))
          set(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") set(false);
      }}
    >
      <button
        className="control"
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {options ? children : <CalendarDays />}
        {label}
        <ChevronDown />
      </button>
      {open && (
        <div className="menu">
          {options ? (
            options.map((s, i) => (
              <button
                key={s}
                onClick={() => {
                  onPick!(i);
                  set(false);
                }}
              >
                {options.length === 2 && <Flag grid={i ? "pak" : "cal"} />}
                {s}
                {s === label && <Check size={16} />}
              </button>
            ))
          ) : (
            <div onSubmit={() => set(false)}>{children}</div>
          )}
        </div>
      )}
    </div>
  );
}
function Dates({
  start,
  end,
  min,
  max,
  apply,
}: {
  start: string;
  end: string;
  min: string;
  max: string;
  apply: (a: string, b: string) => void;
}) {
  const [a, setA] = useState(start),
    [b, setB] = useState(end);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        apply(a, b);
      }}
    >
      <label>
        From
        <input
          type="date"
          required
          value={a}
          min={min}
          max={max}
          onChange={(e) => setA(e.target.value)}
        />
      </label>
      <label>
        Through
        <input
          type="date"
          required
          value={b}
          min={a || min}
          max={max}
          onChange={(e) => setB(e.target.value)}
        />
      </label>
      <div>
        <button
          type="button"
          onClick={() => {
            setA(min);
            setB(max);
          }}
        >
          Full range
        </button>
        <button className="primary">Apply</button>
      </div>
    </form>
  );
}
function Spark({ values, index }: { values: number[]; index: number }) {
  const low = Math.min(...values),
    span = Math.max(...values) - low || 1;
  const y = values.map((v) => 40 - (36 * (v - low)) / span);
  const path = y
    .slice(1)
    .reduce(
      (d, v, i) =>
        d + ` C${i * 5 + 2.5} ${y[i]} ${i * 5 + 2.5} ${v} ${i * 5 + 5} ${v}`,
      "M0 " + y[0],
    );
  return (
    <svg viewBox="0 0 115 49" className="spark" aria-hidden>
      <defs>
        <linearGradient id={"spark" + index} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".25" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path fill={`url(#spark${index})`} d={path + " V49H0Z"} />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
function Overview({
  data,
  summary,
  grid,
  start,
  end,
  season,
}: {
  data: Data;
  summary: Summary;
  grid: Grid;
  start: string;
  end: string;
  season: number;
}) {
  const stats = useMemo(
    () => aggregate(data, start, end, season),
    [data, start, end, season],
  );
  if (!stats)
    return (
      <p className="card message">
        Choose dates that include a full day in this season, or reset the
        filters.
      </p>
    );
  const { profile, peak, mean, count, times, series } = stats;
  const [demand, solar, thermal, net] = profile;
  const fuel = grid === "cal" ? "Natural gas" : "RLNG";
  const change = (arr: number[]) =>
    (Math.round(arr[20] - arr[12]) > 0 ? "+" : "") + pretty(arr[20] - arr[12]);
  const metrics = [
    {
      title: "Peak demand",
      value: pretty(peak[0]),
      caption: "Avg. load",
      sub: mean,
      Icon: Zap,
      values: demand,
      color: colors[0],
    },
    {
      title: "Peak solar generation",
      value: pretty(peak[1]),
      caption: "Noon avg.",
      sub: solar[12],
      Icon: Sun,
      values: solar,
      color: colors[2],
    },
    {
      title: "Evening demand ramp",
      value: change(demand),
      caption: "8 PM avg.",
      sub: demand[20],
      Icon: TrendingUp,
      values: demand.map((v, i) => v - demand[(i + 23) % 24]),
      color: colors[1],
    },
    {
      title: fuel + " ramp",
      value: change(thermal),
      caption: "Peak output",
      sub: peak[2],
      Icon: Flame,
      values: thermal,
      color: colors[3],
    },
  ];
  const both = summary.grids;
  return (
    <>
      <div className="metrics">
        {metrics.map(
          ({ title, value, caption, sub, Icon, values, color }, i) => (
            <article
              className="card metric"
              key={title}
              style={{ "--tone": color } as React.CSSProperties}
              title={
                i >= 2
                  ? "Ramp is the change in average power from noon to 8 PM."
                  : "Maximum hourly output in the selection."
              }
            >
              <div className="label">
                <span>
                  <Icon size={18} />
                </span>
                {title}
              </div>
              <strong>
                {value} <small>MW</small>
              </strong>
              <p>
                {caption} <b>{pretty(sub)} MW</b>
              </p>
              <Spark index={i} values={values} />
            </article>
          ),
        )}
      </div>
      <div className="pair">
        <Plot
          title="Intraday duck curve"
          subtitle="Average power by local hour · MW"
          note="Net thermal load subtracts renewables and baseload from demand. The gap widens as solar generation rises."
          x={hours}
          traces={[
            { name: "Demand", color: colors[0], data: demand },
            {
              name: "Net thermal load",
              color: colors[3],
              data: net,
              dash: true,
            },
            { name: "Solar", color: colors[2], data: solar, area: true },
            { name: fuel, color: colors[1], data: thermal },
          ]}
        />
        <Plot
          title="Cross-grid demand"
          subtitle="Hourly demand relative to each grid’s mean · Full record"
          note="Fixed reference using all available years for both grids. The dashed line marks 100% of each grid’s mean."
          x={hours}
          unit="%"
          traces={[
            {
              name: "California · 2021–26",
              color: colors[0],
              data: both.cal.profile,
              area: true,
            },
            {
              name: "Pakistan · FY2025",
              color: colors[1],
              data: both.pak.profile,
              area: true,
            },
          ]}
        />
      </div>
      <Plot
        title="Hourly grid dispatch"
        subtitle={
          names[grid] + " · " + pretty(count) + " hourly observations · MW"
        }
        x={times}
        zoom
        traces={[
          { name: "Demand", color: colors[0], data: series[0] },
          { name: "Solar", color: colors[2], data: series[1] },
          { name: fuel, color: colors[1], data: series[2] },
        ]}
      />
    </>
  );
}
function Notes({ close }: { close: () => void }) {
  return (
    <Modal title="Methodology" close={close}>
      <article className="notes">
        <h2>Methodology</h2>
        <h3>Two electricity grids</h3>
        <p>
          U.S. EIA-930 regional data covers California from January 2021 to
          November 2026. Pakistan’s ISMO data covers July 2024 through June
          2025. All times use the grid’s local clock. The California record ends
          at midnight on November 18.
        </p>
        <h3>Reading the overview</h3>
        <p>
          Date and season filters affect the metrics, duck curve and dispatch
          history. The comparison uses each grid’s full record. Ramps measure
          the change in mean output from noon to 8 PM. Sparklines show average
          hourly profiles and, for the demand ramp, hourly changes.
        </p>
        <p>
          Net thermal load is demand less wind, solar, hydro and nuclear
          generation. Pakistan also subtracts domestic and imported coal. The
          dispatch lines track gas in California and regasified liquefied
          natural gas (RLNG) in Pakistan.
        </p>
        <h3>Seasonality and diagnostics</h3>
        <p>
          MSTL separates demand into trend, repeating cycles and residuals. The
          statistical tests use complete records. Granger tests measure whether
          lagged renewables add predictive information about thermal output
          after differencing and seasonal adjustment.
        </p>
        <h3>Forecast validation</h3>
        <p>
          XGBoost learns from observations before January 2026 for California
          and April 2025 for Pakistan. Forecasts use available history at each
          origin. Archived EIA forecasts are shown for context because their
          issue times are unavailable.
        </p>
        <p>
          {api
            ? "Python API connected for on-demand simulations."
            : "Python forecasts are available at the midpoint for each horizon and at all original benchmark starts."}
        </p>
      </article>
    </Modal>
  );
}
export default function Page() {
  const [tab, switchTo] = useState(0),
    [grid, choose] = useState<Grid>("cal"),
    [notes, setNotes] = useState(false);
  const [season, filter] = useState(0),
    [dates, range] = useState<string[]>([]);
  const summary = useData<Summary>("summary"),
    { data, error } = useData<Data>(grid);
  const min = data ? day(data.times[0]) : "",
    max = data ? day(data.times.at(-1)!) : "";
  const [start, end] = dates.length
    ? dates
    : [grid === "cal" ? "2025-01-01" : min, max];
  function reset() {
    filter(0);
    range([]);
  }
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let scroll: Lenis | undefined;
    function setup() {
      scroll?.destroy();
      if (!motion.matches)
        scroll = new Lenis({
          autoRaf: true,
          lerp: 0.16,
          allowNestedScroll: true,
        });
    }
    setup();
    motion.addEventListener("change", setup);
    return () => {
      motion.removeEventListener("change", setup);
      scroll?.destroy();
    };
  }, []);
  return (
    <>
      <header>
        <div className="wrap bar">
          <div className="brand">
            <span className="logo">
              <Activity strokeWidth={2.6} />
            </span>
            Grid<span>RVF</span>
          </div>
          <nav aria-label="Analysis">
            {tabs.map((label, i) => {
              const Icon = icons[i];
              return (
                <button
                  aria-current={i === tab ? "page" : undefined}
                  key={label}
                  onClick={() => {
                    switchTo(i);
                    window.scrollTo({ top: 0, behavior: "instant" });
                  }}
                >
                  <Icon />
                  <span className="roll">
                    <span>{label}</span>
                    <span aria-hidden>{label}</span>
                  </span>
                </button>
              );
            })}
            <div
              className="indicator"
              style={{ transform: "translateX(" + tab * 100 + "%)" }}
            />
          </nav>
          <button className="method" onClick={() => setNotes(true)}>
            <BookOpen />
            Methodology
            <ArrowUpRight />
          </button>
        </div>
      </header>
      <main>
        <div className="sky">
          <Landscape />
        </div>
        <div className="wrap">
          <div className="hero">
            <h1 key={tab}>{titles[tab]}</h1>
            <div className="controls">
              {tab !== 2 ? (
                <Picker
                  label={names[grid]}
                  options={Object.values(names)}
                  onPick={(i) => {
                    choose(i ? "pak" : "cal");
                    reset();
                  }}
                >
                  <Flag grid={grid} />
                </Picker>
              ) : (
                <p>Full-record tests for California and Pakistan</p>
              )}
              {tab === 0 && data && (
                <>
                  <Picker label={dateLabel(start) + " – " + dateLabel(end)}>
                    <Dates
                      {...{ start, end, min, max }}
                      apply={(a, b) => range([a, b])}
                    />
                  </Picker>
                  <Picker
                    label={seasons[season]}
                    options={seasons}
                    onPick={filter}
                  >
                    <Leaf />
                  </Picker>
                  <button
                    className="control reset"
                    title="Reset filters"
                    aria-label="Reset filters"
                    onClick={reset}
                  >
                    <RotateCcw />
                  </button>
                </>
              )}
              {tab === 1 && <p>Daily and weekly demand patterns</p>}
              {tab === 3 && <p>Out-of-sample model comparison</p>}
            </div>
          </div>
          <div className="stack enter" key={tab + grid}>
            {!data || !summary.data ? (
              <Pending error={error || summary.error} />
            ) : tab === 0 ? (
              <Overview
                {...{ grid, start, end, data, season }}
                summary={summary.data}
              />
            ) : tab === 1 ? (
              <Seasonality grid={grid} data={data} summary={summary.data} />
            ) : tab === 2 ? (
              <Diagnostics tables={summary.data.tables} />
            ) : (
              <Forecast key={grid} grid={grid} data={data} summary={summary.data} />
            )}
          </div>
          <footer>
            Grid RVF <span>Time series analysis · EIA-930 & ISMO</span>
            <button
              onClick={() =>
                window.scrollTo({
                  top: 0,
                  behavior: matchMedia("(prefers-reduced-motion: reduce)")
                    .matches
                    ? "instant"
                    : "smooth",
                })
              }
            >
              Back to top <ArrowUp size={15} />
            </button>
          </footer>
        </div>
      </main>
      {notes && <Notes close={() => setNotes(false)} />}
    </>
  );
}
