import { useState, useMemo } from "react";
import { number, t, getLocale } from "../../i18n";
import type { Project } from "../../types";
import { revisionLinks } from "./links";
import { revisionHistoryLabel } from "../project-history/revisionHistoryLabel";
export function HistoryTimeline({ project }: { project: Project }) {
  const items = project.revisions;
  const [cursor, move] = useState<string | null>(null);
  const index = items.findIndex(
    (r) => r.id === (cursor ?? project.currentRevision),
  );
  const links = useMemo(() => revisionLinks(items, index), [items, index]);
  if (!items.length) return null;
  if (!links) return <p>{t("Revision link unavailable")}</p>;
  const item = items[index];
  return (
    <section
      style={{
        padding: 8,
        background: "var(--panel2)",
        color: "var(--text)",
        overflowWrap: "anywhere",
      }}
    >
      <label>
        {t("Revision timeline")} {number(index + 1, 0)} /{" "}
        {number(items.length, 0)}
        <input
          type="range"
          style={{ width: "100%" }}
          min={1}
          max={items.length}
          value={index + 1}
          onChange={(e) => move(items[e.target.valueAsNumber - 1].id)}
        />
      </label>
      <p>{revisionHistoryLabel(item.prompt) ?? item.prompt}</p>
      <small>{new Date(item.createdAt).toLocaleString(getLocale())}</small>
      <div>
        {links.parent === -1 ? (
          <span>{t("Revision link unavailable")}</span>
        ) : (
          links.parent !== null && (
            <button onClick={() => move(items[links.parent!].id)}>
              {t("Parent revision")} {number(links.parent + 1, 0)}
            </button>
          )
        )}
        {links.children.map((i) => (
          <button key={items[i].id} onClick={() => move(items[i].id)}>
            {t("Child revision")} {number(i + 1, 0)}
          </button>
        ))}
      </div>
      <button onClick={() => move(null)}>{t("Current")}</button>
      <button
        onClick={() =>
          document
            .getElementById("revision-" + item.id)
            ?.scrollIntoView({ block: "center" })
        }
      >
        {t("Show revision actions")}
      </button>
    </section>
  );
}
