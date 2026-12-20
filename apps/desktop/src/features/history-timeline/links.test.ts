import { it, expect } from "vitest";
import { revisionLinks } from "./links";
it("follows branches without guessing missing or duplicate parents", () => {
  const items = [
    { id: "a", parent: null },
    { id: "b", parent: "a" },
    { id: "c", parent: "a" },
  ];
  expect(revisionLinks(items, 0)).toEqual({ parent: null, children: [1, 2] });
  expect(revisionLinks(items.slice(1), 0)?.parent).toBe(-1);
  expect(revisionLinks([...items, items[0]], 2)?.parent).toBe(-1);
  expect(revisionLinks([...items, items[0]], 0)).toBeNull();
});
