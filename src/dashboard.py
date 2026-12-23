"""Shared calculations for the API and the GitHub Pages snapshot."""
import json
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd
from statsmodels.tsa.arima.model import ARIMA
from statsmodels.tsa.holtwinters import ExponentialSmoothing
from statsmodels.tsa.seasonal import MSTL
from xgboost import XGBRegressor

from .metrics import evaluate_forecast, make_fourier_terms, seasonal_naive_drift_forecast

ROOT = Path(__file__).resolve().parents[1]
FILES = {"cal": "cal_hourly_2021_2026", "pak": "pak_hourly_fy2025"}
LAGS = [1, 2, 3, 24, 25, 48, 72, 168, 336]
TABLES = ["stationarity_tests", "granger_causality_results", "mstl_seasonal_strength",
          "cal_forecast_benchmark", "pak_forecast_validation", "cross_grid_comparison",
          "cal_ljung_box", "pak_ljung_box"]


@lru_cache
def frame(grid):
    df = pd.read_parquet(ROOT / "Data" / "processed" / (FILES[grid] + ".parquet"))
    cal = grid == "cal"
    clock = df["UTC_time" if cal else "Timestamp"]
    if not clock.diff().iloc[1:].eq(pd.Timedelta(hours=1)).all():
        raise ValueError(f"{grid} must have a continuous hourly clock")
    return df.rename(columns={"Local_time" if cal else "Timestamp": "time",
                              "Gas_MW" if cal else "RLNG_MW": "thermal"}).reset_index(drop=True)


def origins(grid):
    df = frame(grid)
    cutoff = "2026-01-01" if grid == "cal" else "2025-04-01"
    first = int(np.flatnonzero(df.time >= cutoff)[0])
    return np.linspace(first, len(df) - 169, 20 if grid == "cal" else 15, dtype=int).tolist()


@lru_cache
def summary():
    tables = {}
    for name in TABLES:
        data = pd.read_csv(ROOT / "results" / (name + ".csv")).rename(columns={"Unnamed: 0": "Lag"})
        tables[name] = json.loads(data.to_json(orient="records"))
    grids = {}
    for grid in FILES:
        df = frame(grid)
        profile = df.groupby(df.time.dt.hour).Demand_MW.mean()
        starts = origins(grid)
        # Match the original simulator's midpoint for each forecast horizon.
        defaults = {str(h): starts[0] + (len(df) - h - 1 - starts[0]) // 2
                    for h in (24, 168)}
        grids[grid] = dict(profile=(profile / profile.mean() * 100).round(4).tolist(),
                           origins=starts, defaultOrigins=defaults, count=len(df))
    return dict(grids=grids, tables=tables)


@lru_cache
def telemetry(grid):
    df = frame(grid)
    values = df[["Demand_MW", "Solar_MW", "thermal", "Net_Thermal_Load_MW"]]
    if not np.isfinite(values).all().all():
        raise ValueError("Missing or nonfinite dispatch values")
    return dict(times=df.time.dt.strftime("%Y-%m-%d %H:%M").tolist(),
                values=values.round(4).to_numpy().tolist())


@lru_cache
def decomposition(grid):
    # Fit continuous data before slicing a display window. Never join disjoint seasons.
    fit = MSTL(frame(grid).Demand_MW.to_numpy(), periods=[24, 168], iterate=2).fit()
    return np.column_stack((fit.trend, fit.seasonal, fit.resid)).round(3).tolist()


def calendar(df):
    columns = []
    for index, period in [(df.time.dt.hour, 24), (df.DayOfWeek, 7), (df.Month, 12)]:
        angle = 2 * np.pi * index.to_numpy() / period
        columns.extend([np.sin(angle), np.cos(angle)])
    return np.column_stack(columns)


@lru_cache
def trained(grid):
    train = frame(grid).iloc[:origins(grid)[0]]
    y = train.Demand_MW
    past = y.shift(1)
    features = np.column_stack([*(y.shift(i) for i in LAGS), past.rolling(24).mean(),
                                past.rolling(24).std(), past.rolling(168).mean(), calendar(train)])
    model = XGBRegressor(n_estimators=400, max_depth=6, learning_rate=0.05, subsample=0.8,
                         colsample_bytree=0.8, random_state=42, n_jobs=1)
    return model.fit(features[max(LAGS):], y.iloc[max(LAGS):])


def recursive(model, history, future_calendar):
    buf = list(history[-max(LAGS):])
    for cyclical in future_calendar:
        row = [*(buf[-i] for i in LAGS), np.mean(buf[-24:]), np.std(buf[-24:], ddof=1),
               np.mean(buf[-168:]), *cyclical]
        buf.append(float(model.predict(np.array([row]))[0]))
    return np.array(buf[max(LAGS):])


@lru_cache(maxsize=64)
def forecast(grid, origin):
    """Fit once per origin and score both horizons on the same prediction path."""
    df = frame(grid)
    if not origins(grid)[0] <= origin <= len(df) - 24:
        raise ValueError("Forecast origin outside test period")
    hist = df.Demand_MW.iloc[:origin].to_numpy()
    future = df.iloc[origin:origin + 168]
    n = len(future)
    cal = grid == "cal"
    hw_window, window = (1440, 2160) if cal else (1080, 1440)
    spec = [(24, 3), (168, 2)] + ([(8760, 3)] if cal else [])
    terms = make_fourier_terms(window + n, spec, origin - window).to_numpy()
    ar = ARIMA(hist[-window:], exog=terms[:window], order=(2, 1, 1),
               enforce_stationarity=False, enforce_invertibility=False).fit()
    hw = ExponentialSmoothing(hist[-hw_window:], trend="add", seasonal="add",
                              seasonal_periods=24).fit(optimized=True)
    preds = {
        "XGBoost_Causal": recursive(trained(grid), hist, calendar(future)),
        "Seasonal_Naive_24h": np.resize(hist[-24:], n),
        "Fourier_ARIMA": ar.forecast(steps=n, exog=terms[window:]),
        "Seasonal_Naive_Drift_24h": seasonal_naive_drift_forecast(hist, n, 24, 168),
        "Seasonal_Naive_168h": hist[-168:][:n],
        "Holt_Winters_24h": hw.forecast(n),
    }
    if cal:
        preds["EIA_Operator_Forecast"] = future.Forecast_EIA_MW.to_numpy()
    warnings = []
    if not hw.mle_retvals.success:
        warnings.append("Holt-Winters")
    if not ar.mle_retvals["converged"]:
        warnings.append("Fourier-ARIMA")
    return dict(warnings=warnings, predictions={key: vals.round(4).tolist() for key, vals in preds.items()},
                scores={h: [evaluate_forecast(future.Demand_MW.iloc[:h], vals[:h], name)
                            for name, vals in preds.items()] for h in (24, 168) if h <= n})


def export(directory):
    def write(name, data):
        path = directory / (name + ".json")
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_text(json.dumps(data, separators=(",", ":"), allow_nan=False), encoding="utf-8")
        print(name, flush=True)

    write("summary", summary())
    for grid in FILES:
        write(grid, telemetry(grid))
        write(grid + "/mstl", decomposition(grid))
        meta = summary()["grids"][grid]
        for origin in sorted(set(meta["origins"]).union(meta["defaultOrigins"].values())):
            write(f"{grid}/{origin}", forecast(grid, origin))


if __name__ == "__main__":
    export(ROOT / "frontend" / "public" / "data")
