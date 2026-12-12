import { resolveNativePermission } from "../../lib/api";

export type ScopedPermissionAction = string | Readonly<{ name: string; assertCurrent: () => void }>;

/** A request that became stale must be denied, never granted to the new opening. */
export async function recheckPendingPermission(id: string | undefined, assertCurrent?: () => void) {
  try { assertCurrent?.(); }
  catch (cause) {
    if (id) await resolveNativePermission(id, false);
    throw cause;
  }
}

export async function decideScopedPermission(id: string | undefined, allow: boolean, assertCurrent?: () => void) {
  if (allow) {
    try { assertCurrent?.(); }
    catch (cause) {
      if (id) await resolveNativePermission(id, false);
      throw cause;
    }
  }
  if (id) await resolveNativePermission(id, allow);
  if (allow) assertCurrent?.();
}
