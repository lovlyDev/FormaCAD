import { useState } from "react";
import { useWorkspace } from "../../../stores/workspace";
import { t, number } from "../../../i18n";
import { bodyMatches, type Rows } from "./bodyMatchesLogic";
export function BodyMatches({
  rows,
  onBody,
}: {
  rows: Rows;
  onBody: () => void;
}) {
  const active = useWorkspace((s) => s.selected);
  const [topology, set] = useState(false);
  const [limit, edit] = useState("0.01");
  if (!active || !rows.some((r) => r.id === active && r.selectable))
    return null;
  const ids = bodyMatches(
    rows,
    active,
    topology,
    topology ? 0 : limit ? Number(limit) : NaN,
  );
  return (
    <details>
      <summary>{t("Find similar bodies")}</summary>
      <strong>{active}</strong>
      <label>
        <input
          type="checkbox"
          checked={topology}
          onChange={(e) => set(e.target.checked)}
        />
        {t("Match CAD face and edge counts")}
      </label>
      {!topology && (
        <label>
          {t("XYZ size tolerance (mm)")}
          <input
            type="number"
            step="any"
            min="0"
            value={limit}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
      )}
      <p role="status">
        {number(ids.length, 0)} · {ids.join(", ")}
      </p>
      <button
        disabled={ids.length < 2}
        onClick={() => {
          onBody();
          useWorkspace.getState().setBodySelection(ids, active);
        }}
      >
        {t("Select listed bodies")}
      </button>
    </details>
  );
}
