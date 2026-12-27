import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveFileAtomic } from "./fileSave";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

describe("saveFileAtomic", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("delegates writes to the Rust save_file_atomic command", async () => {
    const { invoke } = await import("@tauri-apps/api/core");
    (invoke as any).mockResolvedValueOnce(undefined);

    await saveFileAtomic("/workspace/lesson.md", "# धर्मः\n\nkṛṣṇaḥ");

    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith("save_file_atomic", {
      path: "/workspace/lesson.md",
      content: "# धर्मः\n\nkṛṣṇaḥ",
    });
  });

  it("propagates backend validation and I/O errors", async () => {
    const { invoke } = await import("@tauri-apps/api/core");
    (invoke as any).mockRejectedValueOnce(
      "Cannot write file to protected path",
    );

    await expect(saveFileAtomic("/etc/hosts", "test")).rejects.toBe(
      "Cannot write file to protected path",
    );
  });
});
