import { useState, type RefObject } from "react";
import { t } from "../../i18n";
import { useSourcePreference } from "../project-sources/useSourcePreference";
import { useWorkspace } from "../../stores/workspace";
import { validPose, type NamedView, type Pose } from "./cameraViews";
const empty: NamedView[] = [];
export function useViews(key: string) {
  const binding = useWorkspace((s) => s.sourceBinding);
  return useSourcePreference(key + ".savedViews", empty, binding);
}
export function SavedViews({
  state,
  live,
  restore,
}: {
  state: ReturnType<typeof useViews>;
  live: RefObject<Pose | null>;
  restore: (pose: Pose) => void;
}) {
  const [name, edit] = useState("");
  const [stored, save] = state;
  const views = Array.isArray(stored)
    ? stored.filter((v) => typeof v?.name === "string" && validPose(v.pose))
    : [];
  const label = name.trim();
  const duplicate = views.some((v) => v.name === label);
  return (
    <section>
      <strong>{t("Saved views")}</strong>
      <label>
        {t("View name")}
        <input
          style={{ width: "100%" }}
          maxLength={80}
          value={name}
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      <button
        disabled={!label || duplicate}
        onClick={() => {
          const pose = live.current;
          if (pose && validPose(pose)) {
            save([...views, { name: label, pose }]);
            edit("");
          }
        }}
      >
        {t("Save camera")}
      </button>
      {duplicate && <p>{t("Choose a different view name")}</p>}
      {views.map((v) => (
        <div key={v.name}>
          <button
            style={{ overflowWrap: "anywhere" }}
            onClick={() => restore(v.pose)}
          >
            {v.name}
          </button>
          <button onClick={() => save(views.filter((x) => x !== v))}>
            {t("Remove view")}
          </button>
        </div>
      ))}
    </section>
  );
}
