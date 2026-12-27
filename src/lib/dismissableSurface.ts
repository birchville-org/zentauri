import { invoke } from "@tauri-apps/api/core";

const activeSurfaces = new Set<string>();
let nextSurfaceKeyId = 0;

/**
 * Generates a collision-free dismissable-surface key per mounted component instance.
 */
export function createDismissableSurfaceKey(prefix: string): string {
  return `${prefix}:${++nextSurfaceKeyId}`;
}

function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    "__TAURI_INTERNALS__" in window &&
    (window as unknown as { __TAURI_INTERNALS__?: unknown })
      .__TAURI_INTERNALS__ != null
  );
}

function syncInterceptState(active: boolean): void {
  if (!isTauriRuntime()) return;
  void invoke("set_macos_escape_intercept", { active }).catch(() => {
    // Ignore errors when IPC mock or desktop bridge is unavailable.
  });
}

/**
 * Registers or releases a named dismissable UI surface for the macOS native
 * fullscreen Escape guard, invoking IPC only on empty/non-empty transitions.
 */
export function setDismissableSurface(key: string, active: boolean): void {
  if (!key) return;
  const wasActive = activeSurfaces.size > 0;

  if (active) {
    activeSurfaces.add(key);
  } else {
    activeSurfaces.delete(key);
  }

  const isNowActive = activeSurfaces.size > 0;
  if (wasActive !== isNowActive) {
    syncInterceptState(isNowActive);
  }
}

/** Convenience wrapper releasing a dismissable surface key on unmount/close. */
export function releaseDismissableSurface(key: string): void {
  setDismissableSurface(key, false);
}

/** Returns true when at least one dismissable surface is currently active. */
export function hasDismissableSurface(): boolean {
  return activeSurfaces.size > 0;
}

/** Clears tracked surface keys without triggering runtime IPC (for unit tests). */
export function resetDismissableSurfacesForTest(): void {
  activeSurfaces.clear();
}
