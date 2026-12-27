import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import App from "./App.vue";
import ContextMenu from "./components/ContextMenu.vue";
import Editor from "./components/Editor.vue";
import FileTree from "./components/FileTree.vue";

const listeners: Record<string, (event: any) => void> = {};
const activeWrappers: Array<ReturnType<typeof mount>> = [];

afterEach(() => {
  for (const w of activeWrappers) {
    w.unmount();
  }
  activeWrappers.length = 0;
  localStorage.clear();
});

function mountApp(options?: any) {
  const w = mount(App, options);
  activeWrappers.push(w);
  return w;
}

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn().mockImplementation(async (cmd) => {
    if (cmd === "read_workspace_tree") return [];
    if (cmd === "get_app_cwd") return null;
    if (cmd === "is_directory_path") return false;
    if (cmd === "get_pending_open_files") return [];
    return [];
  }),
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi
    .fn()
    .mockImplementation((name: string, handler: (event: any) => void) => {
      listeners[name] = handler;
      return Promise.resolve(() => {});
    }),
}));

vi.mock("@tauri-apps/api/webview", () => ({
  getCurrentWebview: vi.fn().mockReturnValue({
    onDragDropEvent: vi.fn().mockResolvedValue(() => {}),
  }),
}));

vi.mock("@tauri-apps/plugin-fs", () => ({
  readDir: vi.fn().mockResolvedValue([]),
  readTextFile: vi.fn().mockResolvedValue(""),
  writeTextFile: vi.fn().mockResolvedValue(undefined),
  mkdir: vi.fn().mockResolvedValue(undefined),
  exists: vi.fn().mockResolvedValue(true),
}));

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: vi.fn().mockResolvedValue(null),
  save: vi.fn().mockResolvedValue(null),
  message: vi.fn().mockResolvedValue("Save"),
  confirm: vi.fn().mockResolvedValue(true),
}));

vi.mock("@tauri-apps/plugin-opener", () => ({
  openUrl: vi.fn().mockResolvedValue(undefined),
}));

describe("App Component Integration", () => {
  it("mounts Editor and FileTree as real components on startup", async () => {
    const wrapper = mountApp({
      global: {
        stubs: {
          Editor: true, // we verify Editor resolves as a component, not unresolvable custom element
          Preview: true,
          Cheatsheet: true,
          HelpSystem: true,
          Settings: true,
          SearchPanel: true,
          UpdateNotification: true,
          StatusBar: true,
        },
      },
    });

    // Verify FileTree component is mounted and rendered in the explorer pane
    const fileTree = wrapper.findComponent(FileTree);
    expect(fileTree.exists()).toBe(true);

    // Verify Editor component is mounted
    const editor = wrapper.findComponent(Editor);
    expect(editor.exists()).toBe(true);
  });

  it("toggles Vim mode when clicking the toolbar Vim button", async () => {
    const wrapper = mountApp({
      global: {
        stubs: {
          Editor: true,
          Preview: true,
          Cheatsheet: true,
          HelpSystem: true,
          Settings: true,
          SearchPanel: true,
          UpdateNotification: true,
          StatusBar: true,
        },
      },
    });

    const vimBtn = wrapper.find("button[aria-label*='Vim Mode']");
    expect(vimBtn.exists()).toBe(true);
    expect(vimBtn.attributes("aria-label")).toBe("Vim Mode: Inactive");

    await vimBtn.trigger("click");
    expect(vimBtn.attributes("aria-label")).toBe("Vim Mode: Active");
  });

  it("enforces maximum width constraint of 480px on sidebar container", () => {
    localStorage.setItem("zentauri-sidebar-width", "999");
    const wrapper = mountApp({
      global: {
        stubs: {
          Editor: true,
          Preview: true,
          Cheatsheet: true,
          HelpSystem: true,
          Settings: true,
          SearchPanel: true,
          UpdateNotification: true,
          StatusBar: true,
        },
      },
    });

    const fileTreeContainer =
      wrapper.findComponent(FileTree).element.parentElement;
    expect(fileTreeContainer).not.toBeNull();
    expect(fileTreeContainer?.classList.contains("max-w-[480px]")).toBe(true);
    expect(fileTreeContainer?.classList.contains("min-w-[160px]")).toBe(true);
    // Width style should be clamped to 480px even if 999 was stored in localStorage
    expect(fileTreeContainer?.getAttribute("style")).toContain("width: 480px");
    localStorage.removeItem("zentauri-sidebar-width");
  });

  describe("Scroll Synchronization in Split View", () => {
    it("synchronizes scroll from Editor to Preview in header and percentage modes", async () => {
      const editorScrollToFractionalLine = vi.fn();
      const editorScrollToRatio = vi.fn();
      const previewScrollToFractionalLine = vi.fn();
      const previewScrollToRatio = vi.fn();

      const MockEditor = {
        name: "Editor",
        template: "<div class='mock-editor'></div>",
        methods: {
          scrollToFractionalLine: editorScrollToFractionalLine,
          scrollToRatio: editorScrollToRatio,
        },
      };

      const MockPreview = {
        name: "Preview",
        template: "<div class='mock-preview'></div>",
        methods: {
          scrollToFractionalLine: previewScrollToFractionalLine,
          scrollToRatio: previewScrollToRatio,
        },
      };

      localStorage.setItem(
        "zentauri-settings",
        JSON.stringify({ syncMode: "header" }),
      );
      const wrapper = mountApp({
        global: {
          stubs: {
            Editor: MockEditor,
            Preview: MockPreview,
            Cheatsheet: true,
            HelpSystem: true,
            Settings: true,
            SearchPanel: true,
            UpdateNotification: true,
            StatusBar: true,
          },
        },
      });

      const editor = wrapper.findComponent(MockEditor);
      const preview = wrapper.findComponent(MockPreview);
      expect(editor.exists()).toBe(true);
      expect(preview.exists()).toBe(true);

      // In header mode, Editor scroll propagates scrollToFractionalLine to Preview
      await editor.vm.$emit("scroll", {
        fractionalLine: 5.5,
        ratio: 0.35,
        totalLines: 100,
      });

      // Await requestAnimationFrame
      await new Promise((r) => requestAnimationFrame(r));
      expect(previewScrollToFractionalLine).toHaveBeenCalledWith(
        5.5,
        0.35,
        100,
      );

      // While editor is activeScroller, echo scrolls from preview are blocked
      previewScrollToFractionalLine.mockClear();
      editorScrollToFractionalLine.mockClear();
      await preview.vm.$emit("scroll", {
        fractionalLine: 5.5,
        ratio: 0.35,
      });
      await new Promise((r) => requestAnimationFrame(r));
      expect(editorScrollToFractionalLine).not.toHaveBeenCalled();

      // Cycle sync mode to percentage mode
      const syncBtn = wrapper.find(
        "button[aria-label*='Scroll Synchronization']",
      );
      expect(syncBtn.exists()).toBe(true);
      await syncBtn.trigger("click"); // header -> percentage

      await editor.vm.$emit("scroll", {
        fractionalLine: 10,
        ratio: 0.6,
        totalLines: 100,
      });
      await new Promise((r) => requestAnimationFrame(r));
      expect(previewScrollToRatio).toHaveBeenCalledWith(0.6);

      // Cycle sync mode to off
      await syncBtn.trigger("click"); // percentage -> off
      previewScrollToRatio.mockClear();
      await editor.vm.$emit("scroll", {
        fractionalLine: 20,
        ratio: 0.8,
        totalLines: 100,
      });
      await new Promise((r) => requestAnimationFrame(r));
      expect(previewScrollToRatio).not.toHaveBeenCalled();

      localStorage.removeItem("zentauri-settings");
    });
  });

  it("routes incoming PDFs into pdf-qa mode with 1, 2, and >2 files", async () => {
    (window as any).__TAURI_INTERNALS__ = {};
    const loadPdfPairMock = vi.fn();
    const MockPdfDualViewer = defineComponent({
      name: "PdfDualViewer",
      setup(_, { expose }) {
        expose({
          loadPdfPair: loadPdfPairMock,
          loadPdf: vi.fn(),
          loadPdfFromExternal: vi.fn(),
          unloadPdf: vi.fn(),
          revealInFinder: vi.fn(),
          leftPdfPath: ref(""),
          rightPdfPath: ref(""),
        });
        return () => h("div", { class: "mock-pdf-dual-viewer" });
      },
    });

    const wrapper = mountApp({
      global: {
        stubs: {
          Editor: true,
          Preview: true,
          Cheatsheet: true,
          HelpSystem: true,
          Settings: true,
          SearchPanel: true,
          UpdateNotification: true,
          StatusBar: true,
          PdfDualViewer: MockPdfDualViewer,
        },
      },
    });

    const batchHandler = listeners["open-files-batch"];
    expect(batchHandler).toBeDefined();

    // 1. Single PDF -> 1st into left, right undefined
    batchHandler({ payload: ["/path/single.pdf"] });
    await nextTick();
    await nextTick();
    expect(loadPdfPairMock).toHaveBeenLastCalledWith(
      "/path/single.pdf",
      undefined,
    );

    // 2. Two PDFs -> 1st into left, 2nd into right
    batchHandler({ payload: ["/path/left.pdf", "/path/right.pdf"] });
    await nextTick();
    await nextTick();
    expect(loadPdfPairMock).toHaveBeenLastCalledWith(
      "/path/left.pdf",
      "/path/right.pdf",
    );

    // 3. Three PDFs (>2) -> 1st into left, 2nd into right, 3rd ignored
    batchHandler({
      payload: ["/path/first.pdf", "/path/second.pdf", "/path/third.pdf"],
    });
    await nextTick();
    await nextTick();
    expect(loadPdfPairMock).toHaveBeenLastCalledWith(
      "/path/first.pdf",
      "/path/second.pdf",
    );

    (window as any).__TAURI_INTERNALS__ = undefined;
  });

  it("switches from pdf-qa mode to markdown Authoring when opening an .md file from OS/Finder", async () => {
    (window as any).__TAURI_INTERNALS__ = {};
    localStorage.setItem("zentauri-work-mode", "pdf-qa");
    localStorage.setItem("zentauri-view-mode", "pdf-qa");

    const { readTextFile } = await import("@tauri-apps/plugin-fs");
    (readTextFile as any).mockResolvedValueOnce("# Finder Note\nHello");

    const loadDocumentPairMock = vi.fn();
    const MockPdfDualViewer = defineComponent({
      name: "PdfDualViewer",
      setup(_, { expose }) {
        expose({
          loadDocumentPair: loadDocumentPairMock,
          loadPdfPair: vi.fn(),
          loadDocumentFromExternal: vi.fn(),
          leftPdfPath: ref(""),
          rightPdfPath: ref(""),
        });
        return () => h("div", { class: "mock-pdf-dual-viewer" });
      },
    });

    const wrapper = mountApp({
      global: {
        stubs: {
          Editor: true,
          Preview: true,
          Cheatsheet: true,
          HelpSystem: true,
          Settings: true,
          SearchPanel: true,
          UpdateNotification: true,
          StatusBar: true,
          PdfDualViewer: MockPdfDualViewer,
        },
      },
    });

    const batchHandler = listeners["open-files-batch"];
    expect(batchHandler).toBeDefined();

    batchHandler({ payload: ["/path/to/note.md"] });
    await nextTick();
    await nextTick();
    await new Promise((r) => setTimeout(r, 10));

    expect(localStorage.getItem("zentauri-work-mode")).toBe("markdown");
    expect(loadDocumentPairMock).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("note.md");

    (window as any).__TAURI_INTERNALS__ = undefined;
  });

  it("handles duplicate_file menu event by duplicating active file and opening it", async () => {
    const { invoke } = await import("@tauri-apps/api/core");
    (invoke as any).mockImplementation(async (cmd: string, args: any) => {
      if (cmd === "duplicate_file_item") {
        return `${args.sourcePath.replace(/\.md$/, "")}_copy.md`;
      }
      return [];
    });

    const wrapper = mountApp({
      global: {
        stubs: {
          Editor: true,
          Preview: true,
          Cheatsheet: true,
          HelpSystem: true,
          Settings: true,
          SearchPanel: true,
          UpdateNotification: true,
          StatusBar: true,
          FileTree: true,
        },
      },
    });

    const menuHandler = listeners["menu-event"];
    expect(menuHandler).toBeDefined();

    (wrapper.vm as any).tabs = [
      {
        id: "1",
        title: "note.md",
        path: "/workspace/note.md",
        content: "# Note",
        isDirty: false,
      },
    ];
    (wrapper.vm as any).activeTabIndex = 0;

    await menuHandler({ payload: "duplicate_file" });
    await nextTick();

    expect(invoke).toHaveBeenCalledWith("duplicate_file_item", {
      sourcePath: "/workspace/note.md",
    });
  });

  it("renders editor-preview split resizer in split view and supports percentage adjustment", async () => {
    const wrapper = mountApp({
      global: {
        stubs: {
          Editor: true,
          Preview: true,
          Cheatsheet: true,
          HelpSystem: true,
          Settings: true,
          SearchPanel: true,
          UpdateNotification: true,
          StatusBar: true,
          FileTree: true,
        },
      },
    });

    (wrapper.vm as any).viewMode = "split";
    await nextTick();

    expect((wrapper.vm as any).editorSplitPercent).toBe(50);
    const splitHandle = wrapper.find(
      "div[title*='resize editor/preview split']",
    );
    expect(splitHandle.exists()).toBe(true);

    // Double-click resets to 50%
    (wrapper.vm as any).editorSplitPercent = 35;
    await splitHandle.trigger("dblclick");
    expect((wrapper.vm as any).editorSplitPercent).toBe(50);
    wrapper.unmount();
  });

  it("handles Cmd-Z as undo and Cmd-Y as repeat without cross-contamination or double-dispatch", async () => {
    localStorage.setItem("zentauri-view-mode", "split");
    const mockUndo = vi.fn();
    const mockRedo = vi.fn();
    const mockRepeat = vi.fn();

    const MockEditor = defineComponent({
      name: "Editor",
      setup(_, { expose }) {
        expose({
          undo: mockUndo,
          redo: mockRedo,
          repeatLastCommand: mockRepeat,
        });
        return () => h("div", { class: "mock-editor" });
      },
    });

    const wrapper = mountApp({
      global: {
        stubs: {
          Editor: MockEditor,
          Preview: true,
          Cheatsheet: true,
          HelpSystem: true,
          Settings: true,
          SearchPanel: true,
          UpdateNotification: true,
          StatusBar: true,
          FileTree: true,
        },
      },
    });

    (wrapper.vm as any).tabs = [
      {
        id: "tab-1",
        title: "note.md",
        path: "/workspace/note.md",
        content: "sample",
        isDirty: false,
        isBinary: false,
      },
    ];
    (wrapper.vm as any).activeTabIndex = 0;
    await nextTick();

    const editorComp = wrapper.findComponent(MockEditor);
    expect(editorComp.exists()).toBe(true);
    activeWrappers.push(wrapper);

    // 1. Cmd-Z (with e.code='KeyY' as happens on German QWERTZ keyboards) should ONLY trigger undo
    const cmdZEvent = new KeyboardEvent("keydown", {
      key: "z",
      code: "KeyY", // physical location on QWERTZ
      metaKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(cmdZEvent);

    expect(mockUndo).toHaveBeenCalledTimes(1);
    expect(mockRepeat).not.toHaveBeenCalled();

    // 2. Cmd-Y should trigger repeatLastCommand
    const cmdYEvent = new KeyboardEvent("keydown", {
      key: "y",
      code: "KeyZ", // physical location on QWERTZ
      metaKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(cmdYEvent);

    expect(mockRepeat).toHaveBeenCalledTimes(1);

    // 3. Already defaultPrevented event should be ignored (no double execution)
    const preventedEvent = new KeyboardEvent("keydown", {
      key: "y",
      metaKey: true,
      bubbles: true,
      cancelable: true,
    });
    preventedEvent.preventDefault();
    window.dispatchEvent(preventedEvent);

    // Still 1 call, not 2
    expect(mockRepeat).toHaveBeenCalledTimes(1);
  });

  it("scopes Export Again per tab so Tab B does not overwrite Tab A's export", async () => {
    (window as any).__TAURI_INTERNALS__ = {};
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      (invoke as any).mockImplementation(async (cmd: string) => {
        if (cmd === "is_directory_path") return false;
        if (cmd === "save_file_atomic") return undefined;
        if (cmd === "set_macos_escape_intercept") return undefined;
        return [];
      });
      const { save } = await import("@tauri-apps/plugin-dialog");
      const { readTextFile } = await import("@tauri-apps/plugin-fs");

      (readTextFile as any)
        .mockResolvedValueOnce("# Tab A")
        .mockResolvedValueOnce("# Tab B");
      (save as any).mockResolvedValue("/out/a.html");

      mountApp({
        global: {
          stubs: {
            Editor: true,
            Preview: true,
            Cheatsheet: true,
            HelpSystem: true,
            Settings: true,
            SearchPanel: true,
            OutlinePanel: true,
            UpdateNotification: true,
            StatusBar: true,
            PdfDualViewer: true,
            SynopticView: true,
          },
        },
      });

      const batchHandler = listeners["open-files-batch"];
      const menuHandler = listeners["menu-event"];
      expect(batchHandler).toBeDefined();
      expect(menuHandler).toBeDefined();

      // Open Tab A and export HTML -> /out/a.html
      batchHandler({ payload: ["/docs/a.md"] });
      await nextTick();
      await new Promise((r) => setTimeout(r, 15));

      (invoke as any).mockClear();
      menuHandler({ payload: "export_html" });
      await nextTick();
      await new Promise((r) => setTimeout(r, 15));
      expect(invoke).toHaveBeenCalledWith("save_file_atomic", {
        path: "/out/a.html",
        content: expect.any(String),
      });

      // Open Tab B (becomes active), clear mocks, trigger export_again
      batchHandler({ payload: ["/docs/b.md"] });
      await nextTick();
      await new Promise((r) => setTimeout(r, 15));

      (save as any).mockClear();
      (invoke as any).mockClear();
      (save as any).mockResolvedValueOnce(null); // Cancel fallback dialog

      menuHandler({ payload: "export_again" });
      await nextTick();
      await new Promise((r) => setTimeout(r, 15));

      // Tab B has no prior export -> must prompt instead of overwriting /out/a.html
      expect(save).toHaveBeenCalledTimes(1);
      expect(invoke).not.toHaveBeenCalledWith(
        "save_file_atomic",
        expect.anything(),
      );
    } finally {
      (window as any).__TAURI_INTERNALS__ = undefined;
    }
  });

  it("records recent files only after successful load and not on read failure", async () => {
    (window as any).__TAURI_INTERNALS__ = {};
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      (invoke as any).mockImplementation(async (cmd: string) => {
        if (cmd === "is_directory_path") return false;
        return [];
      });
      const { readTextFile } = await import("@tauri-apps/plugin-fs");

      (readTextFile as any)
        .mockRejectedValueOnce(new Error("ENOENT"))
        .mockResolvedValueOnce("# Valid Note");

      mountApp({
        global: {
          stubs: {
            Editor: true,
            Preview: true,
            Cheatsheet: true,
            HelpSystem: true,
            Settings: true,
            SearchPanel: true,
            OutlinePanel: true,
            UpdateNotification: true,
            StatusBar: true,
            PdfDualViewer: true,
            SynopticView: true,
          },
        },
      });

      const batchHandler = listeners["open-files-batch"];
      expect(batchHandler).toBeDefined();

      // 1. Failing load must NOT be recorded
      batchHandler({ payload: ["/docs/missing.md"] });
      await nextTick();
      await new Promise((r) => setTimeout(r, 15));
      expect(localStorage.getItem("zentauri-recent-files")).toBeNull();

      // 2. Successful load MUST be recorded and synced to Rust
      batchHandler({ payload: ["/docs/valid.md"] });
      await nextTick();
      await new Promise((r) => setTimeout(r, 15));
      expect(
        JSON.parse(localStorage.getItem("zentauri-recent-files") || "[]"),
      ).toEqual(["/docs/valid.md"]);
      expect(invoke).toHaveBeenCalledWith("update_recent_files", {
        paths: ["/docs/valid.md"],
      });
    } finally {
      (window as any).__TAURI_INTERNALS__ = undefined;
    }
  });

  it("toggles Auto-Save from the header switch and persists it in zentauri-settings", async () => {
    const wrapper = mountApp({
      global: {
        stubs: {
          Editor: true,
          Preview: true,
          Cheatsheet: true,
          HelpSystem: true,
          Settings: true,
          SearchPanel: true,
          OutlinePanel: true,
          UpdateNotification: true,
          StatusBar: true,
          PdfDualViewer: true,
          SynopticView: true,
        },
      },
    });

    const toggleBtn = wrapper.find("button[aria-label='Toggle Auto-Save']");
    expect(toggleBtn.exists()).toBe(true);
    expect(toggleBtn.attributes("aria-checked")).toBe("true");

    const autoSaveLabel = wrapper.find("label[for='header-autosave-switch']");
    expect(autoSaveLabel.exists()).toBe(true);
    expect(autoSaveLabel.text()).toBe("AutoSave");

    await toggleBtn.trigger("click");
    expect(toggleBtn.attributes("aria-checked")).toBe("false");
    expect(wrapper.text()).toContain("Auto-Save Off");
    expect(wrapper.text().indexOf("AutoSave")).toBeLessThan(
      wrapper.text().indexOf("Auto-Save Off"),
    );
    expect(
      JSON.parse(localStorage.getItem("zentauri-settings") || "{}").autoSave,
    ).toBe(false);

    await toggleBtn.trigger("click");
    expect(toggleBtn.attributes("aria-checked")).toBe("true");
    expect(
      JSON.parse(localStorage.getItem("zentauri-settings") || "{}").autoSave,
    ).toBe(true);
  });

  it("opens Settings modal on Cmd+, and Ctrl+,", async () => {
    const SettingsStub = defineComponent({
      props: { isOpen: Boolean },
      template:
        "<div data-testid='settings-modal-stub' :data-open='String(isOpen)' />",
    });

    const wrapper = mountApp({
      global: {
        stubs: {
          Editor: true,
          Preview: true,
          Cheatsheet: true,
          HelpSystem: true,
          Settings: SettingsStub,
          SearchPanel: true,
          OutlinePanel: true,
          UpdateNotification: true,
          StatusBar: true,
          PdfDualViewer: true,
          SynopticView: true,
        },
      },
    });

    const modal = () => wrapper.find("[data-testid='settings-modal-stub']");
    expect(modal().attributes("data-open")).toBe("false");

    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: ",",
        code: "Comma",
        metaKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    await nextTick();
    expect(modal().attributes("data-open")).toBe("true");

    (wrapper.vm as any).showSettings = false;
    await nextTick();
    expect(modal().attributes("data-open")).toBe("false");

    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: ",",
        code: "Comma",
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    await nextTick();
    expect(modal().attributes("data-open")).toBe("true");
  });

  it("defaults Script Mirror scope to marked and handles wrap_script_chevrons menu event", async () => {
    (window as any).__TAURI_INTERNALS__ = {};
    try {
      localStorage.setItem("zentauri-view-mode", "split");
      localStorage.setItem("zentauri-preview-pane-mode", "script");
      const wrapSelectionMock = vi.fn();
      const MockEditor = defineComponent({
        name: "Editor",
        setup(_, { expose }) {
          expose({
            wrapSelection: wrapSelectionMock,
          });
          return () => h("div", { class: "mock-editor" });
        },
      });

      const wrapper = mountApp({
        global: {
          stubs: {
            Editor: MockEditor,
            Preview: true,
            Cheatsheet: true,
            HelpSystem: true,
            Settings: true,
            SearchPanel: true,
            OutlinePanel: true,
            UpdateNotification: true,
            StatusBar: true,
            PdfDualViewer: true,
            SynopticView: true,
          },
        },
      });

      expect((wrapper.vm as any).scriptMirrorScope).toBe("marked");
      const markedBtn = wrapper.find('[data-testid="mirror-scope-marked"]');
      expect(markedBtn.exists()).toBe(true);
      expect(markedBtn.attributes("aria-pressed")).toBe("true");

      await wrapper
        .find('[data-testid="mirror-scope-document"]')
        .trigger("click");
      expect(localStorage.getItem("zentauri-script-mirror-scope-v2")).toBe(
        "document",
      );

      const menuHandler = listeners["menu-event"];
      expect(menuHandler).toBeDefined();
      menuHandler({ payload: "wrap_script_chevrons" });
      await nextTick();
      expect(wrapSelectionMock).toHaveBeenCalledWith("《", "》");
    } finally {
      (window as any).__TAURI_INTERNALS__ = undefined;
    }
  });

  it("closes ContextMenu on Escape and syncs macOS Escape intercept surface", async () => {
    (window as any).__TAURI_INTERNALS__ = {};
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      (invoke as any).mockClear();
      const onClose = vi.fn();

      const wrapper = mount(ContextMenu, {
        props: {
          target: {
            node: {
              name: "note.md",
              path: "/docs/note.md",
              isDirectory: false,
            },
            x: 24,
            y: 40,
          },
          items: [{ label: "Rename", action: "rename" }],
          onAction: vi.fn(),
          onClose,
        },
      });
      activeWrappers.push(wrapper);

      expect(invoke).toHaveBeenCalledWith("set_macos_escape_intercept", {
        active: true,
      });

      const esc = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      });
      window.dispatchEvent(esc);
      expect(esc.defaultPrevented).toBe(true);
      expect(onClose).toHaveBeenCalledTimes(1);

      wrapper.unmount();
      expect(invoke).toHaveBeenCalledWith("set_macos_escape_intercept", {
        active: false,
      });
    } finally {
      (window as any).__TAURI_INTERNALS__ = undefined;
    }
  });
});
