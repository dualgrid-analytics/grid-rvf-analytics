"""Check each generated file and report pooled error against archived benchmarks."""
import json
from pathlib import Path
from statistics import mean


def read(folder, name):
    return json.loads((folder / f"{name}.json").read_text(encoding="utf-8"))


def verify(folder):
    info = read(folder, "summary")
    for grid, meta in info["grids"].items():
        data = read(folder, grid)
        observed = [row[0] for row in data["values"]]
        assert len(observed) == len(data["times"]) == meta["count"]
        components = read(folder, grid + "/mstl")
        assert len(components) == len(observed)
        assert all(abs(sum(parts) - actual) < 0.003 for parts, actual in zip(components, observed))
        table = info["tables"]["cal_forecast_benchmark" if grid == "cal" else "pak_forecast_validation"]
        scores = {(int(r["Horizon"][:-1]), r["Model"]): [] for r in table}
        for origin in sorted(set(meta["origins"]).union(meta["defaultOrigins"].values())):
            result = read(folder / grid, origin)
            if result["warnings"]:
                print("Convergence warning", grid, data["times"][origin], result["warnings"])
            for (h, model), errors in scores.items():
                actual = observed[origin:origin + h]
                pred = result["predictions"][model][:h]
                assert len(actual) == len(pred) == h
                mape = mean(abs(y - p) / y * 100 for y, p in zip(actual, pred))
                row = next(r for r in result["scores"][str(h)] if r["Model"] == model)
                assert abs(row["MAPE_pct"] - mape) < 0.0051, (grid, origin, h, model)
                if origin in meta["origins"]:
                    errors.append(mape)
        for row in table:
            key = (int(row["Horizon"][:-1]), row["Model"])
            print(grid, *key, "MAPE %", round(mean(scores[key]), 2), "archive", row["MAPE_pct"])


if __name__ == "__main__":
    verify(Path(__file__).resolve().parents[1] / "frontend" / "public" / "data")
