# Grid RVF

Explore electricity demand, renewable generation and thermal dispatch in California and Pakistan. The Next.js dashboard uses React, TypeScript and Apache ECharts. Python provides the same data through FastAPI or a static export for GitHub Pages.

| View | What to explore |
| --- | --- |
| Overview | Filter hourly data by grid, local dates and season. Inspect the duck curve, compare normalized demand and zoom into dispatch history. |
| Seasonality | Move a 14–180 day display window across the trend, daily cycle, weekly cycle and residual. |
| Diagnostics | Compare ADF, KPSS, Granger and Ljung–Box results. |
| Forecasting | Compare observed demand and model predictions over 24 or 168 hours. Review the errors for one window alongside archived benchmarks. |

Select a chart legend item to hide a series. The chart controls expand a plot or download its underlying data as CSV. The comparison chart always uses the full record for each grid.

## Run locally

Use Python 3.13 and Node.js 24. From the repository root in PowerShell, start the API in one terminal.

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn app:app --port 8000
```

In a second terminal, start Next.js.

```powershell
cd frontend
npm ci
npm run dev
```

Open [the dashboard](http://localhost:3000) or [the API documentation](http://127.0.0.1:8000/docs). The first model fit can take several seconds. The API caches results in memory. Restart it after updating data. On macOS and Linux use `.venv/bin/python` in place of `.venv\Scripts\python`.

## Publish on GitHub Pages

A repository administrator can select **GitHub Actions** as the publishing source in **Settings → Pages**. Then run **Actions → Publish Grid RVF → Run workflow** on `main`. The [manual workflow](.github/workflows/pages.yml) runs tests, generates the data with Python, builds Next.js under the repository path and deploys the static site. Pushing a commit alone does not publish it. See [GitHub’s custom workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

The simulator defaults to the midpoint of the available forecast starts for each grid and horizon. The static site also offers all 20 California and 15 Pakistan benchmark starts. Selected window errors cover one forecast. Saved rolling benchmarks use only the original starts. The export is generated during deployment and is excluded from Git. Custom forecast starts require a running Python API.

To preview a static build at the root of a local server, run these commands from the repository root after installing both sets of dependencies.

```powershell
.venv\Scripts\python -m src.dashboard
.venv\Scripts\python tests/verify_export.py
npm --prefix frontend run build
.venv\Scripts\python -m http.server 8080 --directory frontend/out --bind 127.0.0.1
```

To serve a separately hosted API, set `NEXT_PUBLIC_API_URL` to its HTTPS origin before building the frontend and set `FRONTEND_ORIGINS` on the API to a comma-separated list of allowed browser origins. Omit paths and trailing slashes. Protect expensive simulation requests with rate limits before exposing the service publicly.

## Verification

```powershell
.venv\Scripts\python -m unittest discover -s tests -v
npm --prefix frontend test
npm --prefix frontend run check
```

The [export verifier](tests/verify_export.py) also reconstructs demand from the MSTL components, checks every forecast MAPE against the predictions and prints pooled scores next to the archived results. Run it after generating the export.

## Research files

- [Project review](REVIEW.md) covers forecast accuracy, reproducibility and interpretation.
- [Report](GRID%20RVF%20Report.pdf) and [slides](GRID%20RVF.pptx) document the original analysis.
- [Processed hourly data](Data/processed) and [saved result tables](results) are sufficient for the dashboard. The raw workbooks expected by [preprocessing](src/preprocessing.py) are separate and excluded from Git.
- [EDA and decomposition](src/eda_decomposition.py), [stationarity and Granger tests](MSTL/stationarity_causality.py), and the [California](Granger/forecasting_cal.py) and [Pakistan](Granger/forecasting_pak.py) validation scripts generate the research figures and tables. Run them from the repository root. They overwrite their corresponding research outputs. Run the California benchmark before the Pakistan one to rebuild the cross-grid table.
