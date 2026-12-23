import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregate, hours } from "../app/data.ts";

const times = ["2025-01-01", "2025-07-01", "2025-12-01"].flatMap((date) =>
  hours.map((h) => date + " " + h),
);
const data = { times, values: times.map((_, i) => [i, 2 * i, 3 * i, 4 * i]) };
test("end dates include all local hours", () => {
  const stats = aggregate(data, "2025-07-01", "2025-07-01", 0);
  assert.equal(stats.count, 24);
  assert.equal(stats.mean, 35.5);
  assert.deepEqual(stats.peak, [47, 94, 141]);
});
test("winter excludes summer but leaves a gap in dispatch", () => {
  const stats = aggregate(data, "2025-01-01", "2025-12-01", 2);
  assert.equal(stats.count, 48);
  assert.equal(stats.series[0][35], null);
  assert.equal(stats.profile[0][0], 24);
});
test("no complete day returns an empty state", () => {
  assert.equal(aggregate(data, "2025-07-01", "2025-07-01", 2), null);
  assert.equal(
    aggregate(
      { times: times.slice(0, 12), values: data.values.slice(0, 12) },
      "2025-01-01",
      "2025-01-01",
      0,
    ),
    null,
  );
});
