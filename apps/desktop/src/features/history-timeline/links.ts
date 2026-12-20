import type { Revision } from "../../types";
export function revisionLinks(
  items: Pick<Revision, "id" | "parent">[],
  index: number,
) {
  const node = items[index];
  const ids = new Map<string, number>();
  items.forEach((r, i) => ids.set(r.id, ids.has(r.id) ? -1 : i));
  if (!node || ids.get(node.id) !== index) return null;
  const parent = node.parent === null ? null : (ids.get(node.parent) ?? -1);
  return {
    parent: parent !== null && parent >= index ? -1 : parent,
    children: items.flatMap((r, i) =>
      r.parent === node.id && i > index && ids.get(r.id) === i ? [i] : [],
    ),
  };
}
