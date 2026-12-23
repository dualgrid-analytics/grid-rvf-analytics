# Time-series review

Grid RVF is a strong exploratory and forecasting study. The rolling holdouts, seasonal baselines and strictly lagged demand features make the comparison useful. The short Pakistan test period, unstable long-range models and unknown operator issue times limit its use for dispatch decisions.

## Validation results

The table reports mean absolute percentage error (MAPE). Lower is better. Each origin contributes an equal number of observations at a given horizon. The archive comes from the [California](results/cal_forecast_benchmark.csv) and [Pakistan](results/pak_forecast_validation.csv) tables. The rerun uses the dashboard export with Python 3.13, XGBoost 3.5.0 and the modeling dependencies in [requirements.txt](requirements.txt).

| Grid | Horizon | Previous day repeated | XGBoost archive | XGBoost rerun | Lowest rerun MAPE |
| --- | --- | ---: | ---: | ---: | --- |
| California | 24 h | 5.25% | 4.35% | 4.03% | XGBoost |
| California | 168 h | 9.25% | 6.32% | 6.36% | XGBoost |
| Pakistan | 24 h | 8.38% | 6.82% | 7.27% | XGBoost |
| Pakistan | 168 h | 10.43% | 12.13% | 12.55% | Previous day repeated |

The first 168 predictions from the new XGBoost implementation matched the original script exactly for the first origin of each grid when run in the same environment. Every other model’s pooled MAPE reproduced to the archived precision. The historical XGBoost scores could not be reproduced exactly. The original environment was not pinned, and the cause of the discrepancy is unconfirmed. Keep the archived values separate from reruns when citing results.

## What the data supports

- The California series has 51,529 consecutive UTC hours from January 2021 to November 2026. Six repeated local timestamps correspond to clock changes. The Pakistan series has 8,760 consecutive hours from July 2024 through June 2025. Neither processed series has missing demand. The raw workbooks were unavailable for independent source verification.
- California uses 20 forecast starts in 2026. Pakistan uses 15 starts in April–June 2025. The earliest Pakistan holdout follows only nine months of training. Its weekly windows overlap, so some hours contribute more than once to pooled scores. Collect additional seasons and report non-overlapping windows and uncertainty by origin before choosing an operational model.
- The EIA forecast column has no issuance timestamp. A week of that column may include forecasts issued after the simulated origin. Treat it as context until vintage alignment is verified.
- Holt-Winters has weekly MAPE above 60% for both grids. The Pakistan fit at June 5, 2025, 23:00 failed to converge in the rerun. Inspect damped trend variants and retain convergence status per origin. The [California](results/cal_ljung_box.csv) and [Pakistan](results/pak_ljung_box.csv) Ljung–Box results also show autocorrelation in the last Fourier-ARIMA fit. Test residuals across all origins.
- KPSS rejects level stationarity of raw demand on both grids. California’s ADF test also rejects a unit root. The differenced series pass the chosen joint screen, which alone cannot establish a unique integration order. Granger results after differencing and Fourier adjustment indicate incremental predictive information. They cannot establish physical causation or fully rule out common weather or demand drivers.
- The two definitions of net thermal load differ. Both subtract renewable and nuclear generation, and Pakistan also subtracts coal. Compare normalized demand profiles across grids and interpret fuel dispatch within each grid.

## Dashboard choices

The overview aggregates by local hour. Calendar filters leave breaks in the dispatch history. MSTL uses a complete, continuous series and slices the result for display. This is a retrospective, two-sided decomposition and is never used as a forecast input. The saved California strength estimate additionally uses an annual cycle. The simulator aligns model windows and training cutoffs with the benchmark scripts and reports failures to converge alongside the affected forecasts.
