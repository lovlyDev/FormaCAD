import { createContext, useContext } from "react";
import type { Group } from "three";
import { t, number } from "../../i18n";
import { useSourcePreference } from "../project-sources/useSourcePreference";
import { bodyMeshes, finishFor, type Finishes, type Finish } from "./pbr";
const empty: Finishes = {};
export function useFinishes(
  ...[key, binding]: [string, Parameters<typeof useSourcePreference>[2]]
) {
  return useSourcePreference(key, empty, binding);
}
export const Appearance = createContext<ReturnType<typeof useFinishes>>([
  empty,
  () => {},
]);
export function AppearanceEditor({
  object,
  id,
}: {
  object: Group;
  id: string;
}) {
  const [values, save] = useContext(Appearance);
  const mesh = bodyMeshes(object).get(id);
  if (!mesh)
    return <p>{t("PBR requires a unique body with standard materials.")}</p>;
  const active = finishFor(values, id);
  const f = active ?? { color: "#b8c2cc", metalness: 0, roughness: 0.5 };
  function update(patch: Partial<Finish>) {
    save({ ...values, [id]: { ...f, ...patch } });
  }
  return (
    <fieldset style={{ minWidth: 0, border: "1px solid var(--line)" }}>
      <legend>{t("Appearance (PBR)")}</legend>
      <label>
        {t("Base color")}{" "}
        <input
          type="color"
          value={f.color}
          onChange={(e) => update({ color: e.target.value })}
        />
      </label>
      {(["metalness", "roughness"] as const).map((key) => (
        <label key={key} style={{ display: "block" }}>
          {key === "metalness" ? t("Metalness") : t("Roughness")}{" "}
          {number(f[key], 2)}
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={f[key]}
            onChange={(e) => update({ [key]: e.target.valueAsNumber })}
          />
        </label>
      ))}
      <button
        disabled={!active}
        onClick={() => {
          const next = { ...values };
          delete next[id];
          save(next);
        }}
      >
        {t("Restore original material")}
      </button>
      <p>
        {t(
          "Changing a control applies all three values to this revision and GLB export.",
        )}
      </p>
    </fieldset>
  );
}
