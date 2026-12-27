import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDismissableSurfaceKey,
  hasDismissableSurface,
  releaseDismissableSurface,
  resetDismissableSurfacesForTest,
  setDismissableSurface,
} from "./dismissableSurface";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn().mockResolvedValue(undefined),
}));

describe("dismissableSurface", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetDismissableSurfacesForTest();
  });

  afterEach(() => {
    (window as any).__TAURI_INTERNALS__ = undefined;
    resetDismissableSurfacesForTest();
  });

  it("tracks active surface keys and emits IPC only on 0 <-> >0 transitions in Tauri", async () => {
    (window as any).__TAURI_INTERNALS__ = {};
    const { invoke } = await import("@tauri-apps/api/core");

    setDismissableSurface("settings", true);
    expect(hasDismissableSurface()).toBe(true);
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenNthCalledWith(1, "set_macos_escape_intercept", {
      active: true,
    });

    // Adding a second active surface should NOT trigger redundant IPC
    setDismissableSurface("context-menu", true);
    expect(hasDismissableSurface()).toBe(true);
    expect(invoke).toHaveBeenCalledTimes(1);

    // Closing one surface while another stays open must keep intercept active
    releaseDismissableSurface("settings");
    expect(hasDismissableSurface()).toBe(true);
    expect(invoke).toHaveBeenCalledTimes(1);

    // Closing the final surface resets intercept to false
    releaseDismissableSurface("context-menu");
    expect(hasDismissableSurface()).toBe(false);
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(invoke).toHaveBeenNthCalledWith(2, "set_macos_escape_intercept", {
      active: false,
    });
  });

  it("skips IPC cleanly outside the Tauri runtime", async () => {
    const { invoke } = await import("@tauri-apps/api/core");

    setDismissableSurface("help", true);
    expect(hasDismissableSurface()).toBe(true);
    releaseDismissableSurface("help");
    expect(hasDismissableSurface()).toBe(false);
    expect(invoke).not.toHaveBeenCalled();
  });

  it("generates unique per-instance keys for shared overlay components", () => {
    const k1 = createDismissableSurfaceKey("tree-edit");
    const k2 = createDismissableSurfaceKey("tree-edit");
    expect(k1).not.toBe(k2);
  });
});
