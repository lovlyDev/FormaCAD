import { Button } from "../../components/ui";
import { t } from "../../i18n";
import { useWorkspace } from "../../stores/workspace";
import type { RunTarget } from "./pluginUi";

interface Pin { id: string; version: string; pluginId: string; contributionId: string }

export function upgrades(program: string | undefined, target: RunTarget): Pin[] {
  if (!program || target.plugin.manifest.api !== "1.0") return [];
  try {
    const pins: unknown = JSON.parse(program)?.pluginFeatures;
    return Array.isArray(pins) ? pins.filter(p => p?.pluginId === target.plugin.manifest.id &&
      p.contributionId === target.contributionId && typeof p.id === "string" &&
      typeof p.version === "string" && p.version !== target.plugin.active) : [];
  } catch {
    return [];
  }
}

export function UpgradeActions({target, disabled, onUpgrade}: {
  target: RunTarget; disabled: boolean; onUpgrade: (upgrade: NonNullable<RunTarget["upgrade"]>) => void;
}) {
  const project = useWorkspace(s => s.project);
  const program = project?.revisions.find(r => r.id === project.currentRevision)?.program;
  const options = upgrades(program, target);
  if (!options.length) return null;
  return <section>
    <p>{t("Upgrade from saved parameters. The previous revision remains in history.")}</p>
    {options.map(pin => <Button key={pin.id} disabled={disabled}
      onClick={() => onUpgrade({operationId: pin.id, targetVersion: target.plugin.active})}>
      {t("Upgrade {{value0}} to {{value1}}", {value0: pin.id + " (" + pin.version + ")", value1: target.plugin.active})}
    </Button>)}
  </section>;
}
