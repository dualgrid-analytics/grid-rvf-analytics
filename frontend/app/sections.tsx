import { useState } from "react";
import {
  api,
  Data,
  day,
  dateLabel,
  Grid,
  names,
  Prediction,
  RecordRow,
  Summary,
  useData,
} from "./data";
import Plot, { colors, Trace } from "./plot";
type Props = { grid: Grid; data: Data; summary: Summary };
const models: Record<string, string> = {
  XGBoost_Causal: "XGBoost",
  Seasonal_Naive_24h: "Naïve · 24h",
  Seasonal_Naive_168h: "Naïve · 168h",
  Seasonal_Naive_Drift_24h: "Naïve + drift",
  Holt_Winters_24h: "Holt-Winters",
  Fourier_ARIMA: "Fourier-ARIMA",
  EIA_Operator_Forecast: "EIA forecast",
};
const columns: Record<string, string> = {
  MAE_MW: "MAE · MW",
  RMSE_MW: "RMSE · MW",
  MAPE_pct: "MAPE %",
  NRMSE_pct: "NRMSE %",
  sMAPE_pct: "sMAPE %",
  Daily_Strength_s24: "Daily · 24h",
  Weekly_Strength_s168: "Weekly · 168h",
  Annual_Strength_s8760: "Annual · 8,760h",
  ADF_Stat: "ADF statistic",
  ADF_pvalue: "ADF p",
  KPSS_Stat: "KPSS statistic",
  KPSS_pvalue: "KPSS p",
  F_Stat: "F statistic",
  p_value: "p value",
  Significant_5pct: "Significant at 5%",
  Lag_Hours: "Lag · h",
  lb_stat: "Ljung–Box statistic",
  lb_pvalue: "p value",
  MAPE_pct_CAL: "California MAPE %",
  MAPE_pct_PAK: "Pakistan MAPE %",
  NRMSE_pct_CAL: "California NRMSE %",
  NRMSE_pct_PAK: "Pakistan NRMSE %",
};
function display(key: string, value: RecordRow[string]) {
  if (value === null) return "—";
  if (key === "Model") return models[value] || value;
  if (key === "KPSS_pvalue" && value === 0.1) return "≥ 0.10";
  if (key === "KPSS_pvalue" && value === 0.01) return "≤ 0.01";
  if (key.includes("p") && key.includes("value") && value === 0)
    return "< 0.0001";
  if (typeof value === "number")
    return value.toLocaleString("en-US", {
      maximumFractionDigits: 5,
      minimumFractionDigits: key.includes("_pct") ? 2 : 0,
    });
  return value;
}
function Table({ rows, label }: { rows: RecordRow[]; label: string }) {
  if (!rows.length) return <p>No models selected.</p>;
  const keys = Object.keys(rows[0]);
  return (
    <div className="table" tabIndex={0} role="region" aria-label={label}>
      <table>
        <thead>
          <tr>
            {keys.map((k) => (
              <th scope="col" key={k}>
                {columns[k] || k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {keys.map((k) => (
                <td key={k}>{display(k, r[k])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Pending({ error }: { error?: boolean }) {
  return (
    <div role="status" className="card message">
      {error ? (
        <>
          {api
            ? "Unable to reach the Python API or compute this result."
            : "Dashboard data could not be loaded."}{" "}
          <button className="primary" onClick={() => location.reload()}>
            Retry
          </button>
        </>
      ) : (
        <>Loading analysis…</>
      )}
    </div>
  );
}
export function Seasonality({ data, summary, grid }: Props) {
  const { data: fit, error } = useData<number[][]>(grid + "/mstl");
  const [days, set] = useState(60);
  const [end, until] = useState(day(data.times.at(-1)!));
  const stop = data.times.findLastIndex((t) => day(t) <= end) + 1;
  const first = Math.max(0, stop - days * 24);
  const x = data.times.slice(first, stop);
  return (
    <>
      <section className="card content">
        <h2>Seasonal strength</h2>
        <p>
          Higher values indicate stronger cycles, on a scale from 0 to 1. One
          year of Pakistan data is too short to estimate an annual cycle.
        </p>
        <Table
          rows={summary.tables.mstl_seasonal_strength}
          label="Seasonal strength"
        />
      </section>
      <section className="card content">
        <h2>Multiple seasonal-trend decomposition</h2>
        <p>
          The charts show a window of the continuous two-cycle MSTL fit. The
          strength table above also includes an annual cycle for California.
        </p>
        <div className="formRow">
          <label>
            Window ending
            <input
              type="date"
              min={day(data.times[0])}
              max={day(data.times.at(-1)!)}
              value={end}
              onChange={(e) => {
                if (e.target.validity.valid && e.target.value)
                  until(e.target.value);
              }}
            />
          </label>
          <label>
            Trailing days · {days}
            <input
              type="range"
              min={14}
              max={180}
              value={days}
              onChange={(e) => set(+e.target.value)}
            />
          </label>
          <span>{x.length} hours shown</span>
        </div>
      </section>
      {!fit ? (
        <Pending error={error} />
      ) : (
        [
          "Observed demand",
          "Trend",
          "Daily cycle · 24h",
          "Weekly cycle · 168h",
          "Residual",
        ].map((title, i) => (
          <Plot
            key={title}
            title={title + " (MW)"}
            x={x}
            traces={[
              {
                color: colors[i],
                name: title,
                data: x.map((_, j) =>
                  i ? fit[first + j][i - 1] : data.values[first + j][0],
                ),
              },
            ]}
            small
          />
        ))
      )}
    </>
  );
}
export function Diagnostics({ tables }: { tables: Summary["tables"] }) {
  const gc = tables.granger_causality_results;
  return (
    <>
      <Plot
        title="Granger causality test"
        subtitle="Renewable generation → thermal dispatch · F statistic by lag order in hours"
        bars
        unit="F"
        x={["1h", "2h", "3h", "4h", "5h", "6h"]}
        traces={Object.values(names).map((name, i) => ({
          color: colors[i],
          name,
          data: gc
            .filter((r) => String(r.Grid).startsWith(name))
            .map((r) => Number(r.F_Stat)),
        }))}
      />
      <section className="card content">
        <h2>Predictive relationships</h2>
        <p>
          After differencing and removing Fourier cycles, lagged renewables
          improve the fit for gas in California and RLNG in Pakistan at all six
          lag orders. These tests cannot establish physical causation. F
          statistics depend on sample size and do not measure effect size.
        </p>
        <details>
          <summary>All Granger test results</summary>
          <Table rows={gc} label="Granger results" />
        </details>
      </section>
      <section className="card content">
        <h2>Demand stationarity</h2>
        <p>
          ADF tests for a unit root. KPSS tests for level stationarity. At 5%,
          both differencing methods yield results consistent with stationarity.
          California’s raw demand gives mixed evidence.
        </p>
        <Table
          rows={tables.stationarity_tests.map(({ Assessment, ...r }) => r)}
          label="Stationarity results"
        />
      </section>
      <section className="card content">
        <h2>Fourier-ARIMA residuals</h2>
        <p>
          Ljung–Box tests for the last fitted window indicate remaining
          autocorrelation in both grids. Very small p values are shown as
          bounds.
        </p>
        <Table
          rows={(["cal", "pak"] as Grid[]).flatMap((g) =>
            tables[g + "_ljung_box"].map((row) => ({ Grid: names[g], ...row })),
          )}
          label="Residual diagnostics"
        />
      </section>
    </>
  );
}
export function Forecast({ data, summary, grid }: Props) {
  const { origins, defaultOrigins } = summary.grids[grid];
  const [h, setH] = useState(24);
  const [manualStart, setOrigin] = useState<number | null>(null);
  const midpoint = defaultOrigins[h];
  const origin = manualStart ?? midpoint;
  const starts = [...new Set([...origins, midpoint])].sort((a, b) => a - b);
  const [selected, select] = useState([
    "XGBoost_Causal",
    "Seasonal_Naive_24h",
    "Fourier_ARIMA",
  ]);
  const { data: result, error } = useData<Prediction>(grid + "/" + origin);
  const table =
    summary.tables[
      grid === "cal" ? "cal_forecast_benchmark" : "pak_forecast_validation"
    ];
  const filter = (row: RecordRow) => row.Horizon === h + "h";
  const options = table.filter(filter).map((r) => String(r.Model));
  const x = data.times.slice(origin - 48, origin + h);
  const actual = data.values.slice(origin - 48, origin + h).map((v) => v[0]);
  const traces: Trace[] = [
    {
      name: "History",
      color: "#9195ac",
      data: actual.map((v, i) => (i < 48 ? v : null)),
    },
    {
      name: "Actual",
      color: "#242342",
      data: actual.map((v, i) => (i < 47 ? null : v)),
    },
  ];
  if (result)
    Object.entries(result.predictions).forEach(([key, y], i) => {
      if (selected.includes(key))
        traces.push({
          name: models[key],
          data: [...Array(48).fill(null), ...y.slice(0, h)],
          color: colors[i],
          dash: i === 1 || i === 6,
        });
    });
  return (
    <>
      <section className="card content">
        <h2>Forecast simulator</h2>
        <p>
          Compare predictions with observed {names[grid]} demand. The vertical
          line marks the first forecast hour after 48 hours of history.
        </p>
        <div className="formRow">
          <label>
            Forecast horizon
            <select
              value={h}
              onChange={(e) => {
                const next = +e.target.value;
                setH(next);
                if (origin + next > data.times.length) setOrigin(null);
              }}
            >
              <option value={24}>Day ahead · 24h</option>
              <option value={168}>Week ahead · 168h</option>
            </select>
          </label>
          <label>
            Forecast start
            <select
              value={starts.includes(origin) ? origin : ""}
              onChange={(e) => {
                const start = +e.target.value;
                setOrigin(start === midpoint ? null : start);
              }}
            >
              <option value="" disabled>
                Custom start
              </option>
              {starts.map((o) => (
                <option value={o} key={o}>
                  {dateLabel(data.times[o])} · {data.times[o].slice(11)}
                  {o === midpoint ? " (midpoint)" : ""}
                </option>
              ))}
            </select>
          </label>
          {api && (
            <form
              key={h + "-" + origin}
              onSubmit={(e) => {
                e.preventDefault();
                const value = String(
                  new FormData(e.currentTarget).get("start"),
                );
                const i = data.times.indexOf(value.replace("T", " "));
                if (i >= origins[0] && i + h <= data.times.length) setOrigin(i);
                else
                  alert("Choose an available whole hour in the test period.");
              }}
            >
              <label>
                Custom start
                <input
                  name="start"
                  type="datetime-local"
                  step="3600"
                  defaultValue={data.times[origin].replace(" ", "T")}
                  min={data.times[origins[0]].replace(" ", "T")}
                  max={data.times.at(-h)!.replace(" ", "T")}
                  required
                />
              </label>
              <button className="primary">Run forecast</button>
            </form>
          )}
        </div>
        <div className="checks">
          {options.map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={selected.includes(key)}
                onChange={(e) =>
                  select(
                    e.target.checked
                      ? [...selected, key]
                      : selected.filter((k) => key !== k),
                  )
                }
              />
              {models[key]}
            </label>
          ))}
        </div>
      </section>
      {!result ? (
        <Pending error={error} />
      ) : (
        <>
          <Plot
            key={origin + "-" + h + "-" + selected.join()}
            title="Forecast vs. actual demand"
            subtitle={data.times[origin] + " · " + h + " hours · MW"}
            x={x}
            traces={traces}
            origin={48}
          />
          <section className="card content">
            <h2>Selected window errors</h2>
            <p>
              These errors cover only the {h} hours starting at {data.times[origin]}.
              Lower values indicate smaller errors.{" "}
              {grid === "cal" &&
                "EIA issue times are unavailable, so treat the operator series as a reference only."}
            </p>
            {result.warnings?.length > 0 && (
              <p className="warning">
                Optimization did not converge for{" "}
                {result.warnings.join(" and ")} at this start. Interpret those
                estimates with caution.
              </p>
            )}
            <Table
              rows={result.scores[h].filter((r) =>
                selected.includes(String(r.Model)),
              )}
              label="Window errors"
            />
          </section>
        </>
      )}
      <section className="card content">
        <h2>Saved rolling benchmarks</h2>
        <p>
          Original results pooled over {origins.length} starts in {names[grid]}{" "}
          at the {h}-hour horizon. Changing the forecast start leaves these
          scores unchanged.
        </p>
        <Table rows={table.filter(filter)} label="Grid benchmark" />
        <details>
          <summary>Compare shared models across grids</summary>
          <Table
            rows={summary.tables.cross_grid_comparison.filter(filter)}
            label="Cross-grid benchmark"
          />
        </details>
      </section>
    </>
  );
}
