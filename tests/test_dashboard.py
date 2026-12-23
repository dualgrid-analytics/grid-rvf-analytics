import json
import unittest

import numpy as np

from src import dashboard as d


class DashboardTests(unittest.TestCase):
    def test_data_contract(self):
        summary = d.summary()
        json.dumps(summary, allow_nan=False)
        for grid, size, first in [("cal", 51529, "2026-01-01"), ("pak", 8760, "2025-04-01")]:
            with self.subTest(grid=grid):
                data = d.telemetry(grid)
                self.assertEqual(len(data["times"]), size)
                self.assertEqual(np.shape(data["values"]), (size, 4))
                meta = summary["grids"][grid]
                self.assertAlmostEqual(np.mean(meta["profile"]), 100, places=3)
                self.assertTrue(data["times"][meta["origins"][0]].startswith(first))
                self.assertTrue(all(o + 168 <= size for o in meta["origins"]))
                self.assertEqual(len(meta["origins"]), 20 if grid == "cal" else 15)
                expected = ({"24": 47664, "168": 47592} if grid == "cal"
                            else {"24": 7655, "168": 7583})
                self.assertEqual(meta["defaultOrigins"], expected)

    def test_out_of_sample_bounds(self):
        for grid in d.FILES:
            with self.assertRaises(ValueError):
                d.forecast(grid, d.origins(grid)[0] - 1)
            with self.assertRaises(ValueError):
                d.forecast(grid, len(d.frame(grid)) - 23)

    def test_recursive_predictions_use_only_history_and_calendar(self):
        class LagOne:
            def predict(self, features):
                return features[:, 0] + 1
        y = np.arange(336)
        pred = d.recursive(LagOne(), y, np.zeros((24, 6)))
        np.testing.assert_array_equal(pred, np.arange(336, 360))

    def test_both_horizons(self):
        origin = d.origins("pak")[0]
        forecast = d.forecast("pak", origin)
        json.dumps(forecast, allow_nan=False)
        actual = d.frame("pak").Demand_MW.to_numpy()
        for horizon in (24, 168):
            self.assertEqual(len(forecast["scores"][horizon]), 6)
            baseline = np.resize(actual[origin - 24:origin], horizon)
            np.testing.assert_allclose(forecast["predictions"]["Seasonal_Naive_24h"][:horizon],
                                       baseline, atol=0.0001)
        self.assertNotIn("EIA_Operator_Forecast", forecast["predictions"])

    def test_decomposition_reconstructs_demand(self):
        parts = np.asarray(d.decomposition("pak"))
        np.testing.assert_allclose(parts.sum(axis=1), d.frame("pak").Demand_MW, atol=0.0021)


if __name__ == "__main__":
    unittest.main()
