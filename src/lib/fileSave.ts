import { invoke } from "@tauri-apps/api/core";

/**
 * Atomically writes UTF-8 text content to disk via the Rust backend
 * (`save_file_atomic`), enforcing path boundary validation and temp-file rename.
 */
export async function saveFileAtomic(
  path: string,
  content: string,
): Promise<void> {
  await invoke("save_file_atomic", { path, content });
}
