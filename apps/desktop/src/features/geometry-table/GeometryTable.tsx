import {BodyMatches} from "../selection/smart-select/BodyMatches";
import { useState, useMemo } from "react";
import type { Group } from "three";
import { t, number } from "../../i18n";
import { useWorkspace } from "../../stores/workspace";
import {useContext} from "react";
import {Pickable} from "./pickable";
import { geometryRows } from "./rows";
import "./geometryTable.css";
export function GeometryTable({
  object,
  onBody,
}: {
  object: Group;
  onBody: () => void;
}) {
  const [query, filter] = useState("");
  const [largest, toggle] = useState(false);
  const allowed=useContext(Pickable);
  const rows = useMemo(() => geometryRows(object,allowed), [object,allowed]);
  const selected = useWorkspace((s) => s.selectedBodies);
  const visible = rows
    .filter((r) => r.id.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) =>
      largest ? b.triangles - a.triangles : a.id.localeCompare(b.id),
    );
  return (
    <div className="geometry-table">
      <label>
        {t("Filter bodies")}{" "}
        <input
          type="search"
          value={query}
          onChange={(e) => filter(e.target.value)}
        />
      </label>
      <BodyMatches rows={visible} onBody={onBody}/><table>
        <caption>{t("Mesh bounds in world coordinates (mm)")}</caption>
        <thead>
          <tr>
            <th>{t("Body")}</th>
            <th>{t("X × Y × Z")}</th>
            <th>
              <button aria-pressed={largest} onClick={() => toggle(!largest)}>
                {t("Triangles")}
                {largest ? " ↓" : ""}
              </button>
            </th>
            <th>{t("CAD faces")}</th>
            <th>{t("CAD edges")}</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((row) => (
            <tr key={row.key}>
              <td>
                <button
                  disabled={!row.selectable}
                  aria-pressed={row.selectable && selected.includes(row.id)}
                  onClick={() => {
                    if (
                      !geometryRows(object).some(
                        (r) =>
                          r.key === row.key && r.id === row.id && r.selectable,
                      )
                    )
                      return;
                    onBody();
                    useWorkspace.getState().setSelected(row.id);
                  }}
                >
                  {row.id || "—"}
                </button>
              </td>
              <td>{row.size.map((x) => number(x, 3)).join(" × ")}</td>
              {[row.triangles, row.faces, row.edges].map((x, i) => (
                <td key={i}>{x === undefined ? "—" : number(x, 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!visible.length && <p>{t("No matching bodies")}</p>}
      <p>
        {t(
          "Hidden, unnamed and duplicate bodies cannot be picked here. A dash means unavailable data.",
        )}
      </p>
    </div>
  );
}
