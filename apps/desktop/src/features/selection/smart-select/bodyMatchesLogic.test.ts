import { it, expect } from "vitest";
import { bodyMatches, type Rows } from "./bodyMatchesLogic";
it("requires a valid seed and excludes locked bodies and unknown topology", () => {
  const rows: Rows = ["a", "b", "c"].map((id, i) => ({
    id,
    key: id,
    selectable: i !== 2,
    size: [10 + i, 5, 4],
    triangles: 2,
    faces: undefined,
    edges: undefined,
  }));
  expect(bodyMatches(rows, "a", false, 1)).toEqual(["a", "b"]);
  expect(bodyMatches(rows, "a", false, 0)).toEqual(["a"]);
  expect(bodyMatches(rows, "a", true, 0)).toEqual([]);
  expect(bodyMatches(rows, "c", false, 10)).toEqual([]);
  expect(
    bodyMatches(
      rows.map((r) => ({ ...r, faces: 6, edges: 12 })),
      "a",
      true,
      0,
    ),
  ).toEqual(["a", "b"]);
});
