import type { geometryRows } from "../../geometry-table/rows";
export type Rows = ReturnType<typeof geometryRows>;
export function bodyMatches(
  rows: Rows,
  id: string,
  topology: boolean,
  tolerance: number,
) {
  const seed = rows.find((r) => r.id === id && r.selectable);
  if (!seed || !Number.isFinite(tolerance) || tolerance < 0) return [];
  return rows
    .filter(
      (r) =>
        r.selectable &&
        (topology
          ? seed.faces !== undefined &&
            seed.edges !== undefined &&
            seed.faces === r.faces &&
            seed.edges === r.edges
          : seed.size.every((s, i) => Math.abs(s - r.size[i]) <= tolerance)),
    )
    .map((r) => r.id);
}
