<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from "vue";
import ActivityBar from "./components/ActivityBar.vue";
import Cheatsheet from "./components/Cheatsheet.vue";
import Editor, { type CursorInfo } from "./components/Editor.vue";
import EditorRibbon from "./components/EditorRibbon.vue";
import FileTree from "./components/FileTree.vue";
import OutlinePanel from "./components/OutlinePanel.vue";
import Preview from "./components/Preview.vue";
import PreviewPaneBar from "./components/PreviewPaneBar.vue";
import SearchPanel from "./components/SearchPanel.vue";
import StatusBar from "./components/StatusBar.vue";
import UpdateNotification from "./components/UpdateNotification.vue";

import Settings from "./components/Settings.vue";
const HelpSystem = defineAsyncComponent(
  () => import("./components/HelpSystem.vue"),
);
import ContextMenu from "./components/ContextMenu.vue";
import PdfDualViewer, { type OpenPdfDoc } from "./components/PdfDualViewer.vue";
import SynopticView, {
  type SynopticState,
} from "./components/SynopticView.vue";
import { autoRepairMarkdown } from "./lib/auto-repair";
import {
  releaseDismissableSurface,
  setDismissableSurface,
} from "./lib/dismissableSurface";
import { saveFileAtomic } from "./lib/fileSave";
import {
  copyHtmlToClipboard,
  generateStandaloneHtml,
} from "./lib/htmlExporter";
import { renderMarkdown } from "./lib/markdown";
import {
  type PreviewPaneMode,
  type ScriptMirrorDirection,
  type ScriptMirrorLanguage,
  type ScriptMirrorResolvedDirection,
  type ScriptMirrorScope,
  transformMarkdownForScriptMirror,
} from "./lib/scriptMirror";
import type { SyntaxItem } from "./lib/syntax-cheatsheet";
import { applyTheme, isDarkTheme } from "./lib/theme";
import type { TransliterationLanguage } from "./lib/transliteration";
import { convertMarkdownToTypst } from "./lib/typstConverter";
import type { WorkMode } from "./types/workMode";

import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { confirm, message, open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile } from "@tauri-apps/plugin-fs";
import { openUrl as tauriOpenUrl } from "@tauri-apps/plugin-opener";
import debounce from "lodash.debounce";

// Check if running inside Tauri
const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const unlistenFns: (() => void)[] = [];

interface Tab {
  id: string;
  path: string;
  title: string;
  content: string;
  isWeb?: boolean;
  url?: string;
  isDirty?: boolean;
}

const defaultContent = `# Welcome to Zentauri

This is a minimal Markdown editor based on Tauri and Vue.

::: important[Check it out]
Try the extensive Markdown extensions ported from ZenNotes!
:::

## 📝 Scholarly Features Demo

Zentauri supports academic footnotes[^1] as well as named citations[^ref].

Definition Lists
: Definition lists allow clean structuring of technical glossaries.
IAST
: International Alphabet of Sanskrit Transliteration.

You can use math: $e^{i\\pi} + 1 = 0$

Or Mermaid:
\`\`\`mermaid
graph TD
  A[Tauri] --> B(Vue)
  B --> C{Zentauri}
\`\`\`

[^1]: This is a standard footnote rendered at the bottom of the document.
[^ref]: Footnotes include bidirectional anchor navigation back to the text citation.
`;

const tabs = ref<Tab[]>([]);
const activeTabIndex = ref(-1);

const activeTab = computed(() => {
  if (activeTabIndex.value >= 0 && activeTabIndex.value < tabs.value.length) {
    return tabs.value[activeTabIndex.value];
  }
  return null;
});

watch(
  () => activeTab.value?.title,
  (newTitle) => {
    if (newTitle) {
      const nameWithoutExt = newTitle.replace(/\.[^/.]+$/, "");
      document.title = nameWithoutExt;
    } else {
      document.title = "Zentauri";
    }
  },
  { immediate: true },
);

const markdownSource = ref("");
const editorRef = ref<InstanceType<typeof Editor> | null>(null);
const previewRef = ref<InstanceType<typeof Preview> | null>(null);
const fileTreeRef = ref<InstanceType<typeof FileTree> | null>(null);
const pdfDualViewerRef = ref<InstanceType<typeof PdfDualViewer> | null>(null);
const synopticViewRef = ref<InstanceType<typeof SynopticView> | null>(null);
const openPdfList = ref<OpenPdfDoc[]>([]);

const synopticState = ref<SynopticState>({
  jsonPath: null,
  jsonTitle: "book.json",
  isDirty: false,
  scanPath: null,
  scanFileName: null,
  scanCurrentPage: 1,
  scanTotalPages: 1,
});

function handleSynopticStateUpdate(state: SynopticState) {
  synopticState.value = state;
}

const leftPdfDoc = computed(() => {
  return openPdfList.value.find((d) => d.slot === "left") || null;
});

const rightPdfDoc = computed(() => {
  return openPdfList.value.find((d) => d.slot === "right") || null;
});

function handlePdfDocsUpdate(docs: OpenPdfDoc[]) {
  openPdfList.value = docs;
}

function handleSelectOpenPdf(_item: OpenPdfDoc) {
  setWorkMode("pdf-qa");
  showExplorerView();
}

function handleOpenPdfSlot(slot: "left" | "right") {
  setWorkMode("pdf-qa");
  nextTick(() => {
    pdfDualViewerRef.value?.pickDocument(slot);
  });
}

function handleSelectSynopticJson() {
  setWorkMode("synoptic");
  if (!synopticState.value.jsonPath) {
    nextTick(() => {
      synopticViewRef.value?.pickAndOpenMasterJson();
    });
  }
}

function handleSelectSynopticScan() {
  setWorkMode("synoptic");
  nextTick(() => {
    synopticViewRef.value?.pickScanPdf();
  });
}

function handleCloseOpenPdf(slot: "left" | "right") {
  pdfDualViewerRef.value?.unloadPdf(slot);
}

const cursorInfo = ref<CursorInfo>({
  line: 1,
  column: 1,
  selectedChars: 0,
  totalLines: 1,
});

function onCursorChange(info: CursorInfo) {
  cursorInfo.value = info;
}

const editorHistory = ref({
  canUndo: false,
  canRedo: false,
  canRepeat: false,
});

function handleHistoryChange(status: {
  canUndo: boolean;
  canRedo: boolean;
  canRepeat: boolean;
}) {
  editorHistory.value = status;
}

watch(
  () => activeTabIndex.value,
  () => {
    nextTick(() => {
      if (typeof editorRef.value?.resetHistoryStatus === "function") {
        editorRef.value.resetHistoryStatus();
      }
    });
  },
);

function fastCountWords(str: string): number {
  let count = 0;
  let inWord = false;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 32 || code === 160) {
      inWord = false;
    } else if (!inWord) {
      inWord = true;
      count++;
    }
  }
  return count;
}

const wordCount = computed(() => {
  return fastCountWords(markdownSource.value || "");
});

const charCount = computed(() => {
  return (markdownSource.value || "").length;
});

const readTime = computed(() => {
  return Math.max(1, Math.ceil(wordCount.value / 200));
});

const currentWorkspaceName = computed(() => {
  if (!workspaceRoot.value) return null;
  const parts = workspaceRoot.value.split(/[/\\]/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : null;
});

function handleJumpToLinePrompt() {
  const maxLines = cursorInfo.value.totalLines || 1;
  const input = prompt(
    `Go to Line (1 - ${maxLines}):`,
    String(cursorInfo.value.line),
  );
  if (input !== null) {
    const target = Number.parseInt(input.trim(), 10);
    if (!Number.isNaN(target) && editorRef.value) {
      editorRef.value.jumpToLine(target);
    }
  }
}

function getInitialSidebarWidth(): number {
  if (typeof window === "undefined") return 256;
  const saved = localStorage.getItem("zentauri-sidebar-width");
  if (saved) {
    const w = Number.parseInt(saved, 10);
    if (!Number.isNaN(w)) {
      return Math.min(Math.max(160, w), 480);
    }
  }
  return 256;
}

function getInitialEditorSplitPercent(): number {
  if (typeof window === "undefined" || typeof localStorage === "undefined")
    return 50;
  try {
    const saved = localStorage.getItem("zentauri-editor-split-percent");
    if (saved) {
      const p = Number.parseFloat(saved);
      if (!Number.isNaN(p)) {
        return Math.min(Math.max(15, p), 85);
      }
    }
  } catch {}
  return 50;
}

const workspaceRoot = ref<string | null>(null);
const workspaceRoots = ref<string[]>([]);
const sidebarWidth = ref(getInitialSidebarWidth());
const isResizingSidebar = ref(false);
const editorSplitPercent = ref(getInitialEditorSplitPercent());
const isResizingEditorSplit = ref(false);
const editorSplitContainerRef = ref<HTMLElement | null>(null);

function saveWorkspaceRoots() {
  localStorage.setItem(
    "zentauri-workspace-folders",
    JSON.stringify(workspaceRoots.value),
  );
  if (workspaceRoots.value.length > 0) {
    workspaceRoot.value = workspaceRoots.value[0];
    localStorage.setItem("zentauri-workspace", workspaceRoots.value[0]);
  } else {
    workspaceRoot.value = null;
    localStorage.removeItem("zentauri-workspace");
  }
}

watch(
  workspaceRoots,
  (newRoots) => {
    if (isTauri) {
      invoke("watch_workspaces", { paths: newRoots }).catch((err) => {
        console.warn("Failed to watch workspaces:", err);
      });
    }
  },
  { deep: true, immediate: true },
);

function isProtectedSystemPath(dirPath: string): boolean {
  if (!dirPath || typeof dirPath !== "string") return true;
  const norm = dirPath.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();

  // Root paths
  if (norm === "" || norm === "/" || /^[a-z]:\/?$/i.test(norm)) return true;

  // User home directory itself: e.g. /users/username, /home/username
  if (/^\/(users|home)\/[^/]+$/.test(norm)) return true;

  // System directories
  if (
    [
      "/applications",
      "/system",
      "/library",
      "/volumes",
      "/private",
      "/usr",
      "/bin",
      "/etc",
      "/var",
    ].includes(norm)
  ) {
    return true;
  }

  // User special folders: Desktop, Downloads, Documents
  if (/^\/(users|home)\/[^/]+\/(desktop|schreibtisch|downloads)$/i.test(norm)) {
    return true;
  }

  // Windows user special folders
  if (/^[a-z]:\/users\/[^/]+\/(desktop|downloads)$/i.test(norm)) {
    return true;
  }

  return false;
}

function addWorkspaceFolder(folderPath: string) {
  if (!folderPath) return;
  if (isProtectedSystemPath(folderPath)) {
    console.warn(
      "Ignoring protected system folder as workspace root:",
      folderPath,
    );
    return;
  }
  const normalizedNew = folderPath.replace(/\\/g, "/");

  // Check if new folder is already covered by an existing parent folder
  const existingParent = workspaceRoots.value.find((f) => {
    const norm = f.replace(/\\/g, "/");
    return normalizedNew === norm || normalizedNew.startsWith(`${norm}/`);
  });

  if (existingParent) {
    showExplorerView();
    return;
  }

  // Remove any subfolders of the new folder that were previously open separately
  workspaceRoots.value = workspaceRoots.value.filter((f) => {
    const norm = f.replace(/\\/g, "/");
    return !norm.startsWith(`${normalizedNew}/`);
  });

  workspaceRoots.value.push(folderPath);
  saveWorkspaceRoots();
  showExplorerView();
}

async function removeWorkspaceFolder(folderPath: string) {
  if (!folderPath) return;
  const normalizedFolder = folderPath.replace(/\\/g, "/").toLowerCase();

  // Save all tabs before closing folder to prevent data loss only if autoSave is enabled
  if (autoSaveEnabled.value) {
    await handleSaveAll();
  }

  // Remove folder from workspaceRoots
  workspaceRoots.value = workspaceRoots.value.filter(
    (f) => f.replace(/\\/g, "/").toLowerCase() !== normalizedFolder,
  );
  saveWorkspaceRoots();

  // Close only tabs located inside this specific removed folder
  tabs.value = tabs.value.filter((tab) => {
    if (!tab.path || tab.path.startsWith("untitled://") || tab.isWeb) {
      return true; // Keep untitled and web tabs
    }
    const cleanTabPath = tab.path
      .replace("browser://", "")
      .replace(/\\/g, "/")
      .toLowerCase();

    return !(
      cleanTabPath === normalizedFolder ||
      cleanTabPath.startsWith(`${normalizedFolder}/`)
    );
  });

  if (tabs.value.length === 0) {
    openTab("Untitled Document", `untitled://${Date.now()}`, "");
  } else {
    activeTabIndex.value = Math.min(
      activeTabIndex.value,
      tabs.value.length - 1,
    );
    markdownSource.value = tabs.value[activeTabIndex.value]?.content || "";
  }
  saveTabsState();
}

function handleCloseActiveFolder() {
  if (workspaceRoots.value.length > 0) {
    const currentTab = tabs.value[activeTabIndex.value];
    if (currentTab?.path) {
      const normTab = currentTab.path.replace(/\\/g, "/");
      const matchedFolder = workspaceRoots.value.find((f) => {
        const normF = f.replace(/\\/g, "/");
        return normTab === normF || normTab.startsWith(`${normF}/`);
      });
      if (matchedFolder) {
        removeWorkspaceFolder(matchedFolder);
        return;
      }
    }
    removeWorkspaceFolder(workspaceRoots.value[0]);
  }
}

function startSidebarResize(e: MouseEvent) {
  e.preventDefault();
  isResizingSidebar.value = true;
  const startX = e.clientX;
  const startWidth = sidebarWidth.value;

  document.body.style.userSelect = "none";
  document.body.style.cursor = "col-resize";

  function onMouseMove(moveEvent: MouseEvent) {
    const delta = moveEvent.clientX - startX;
    const newWidth = Math.min(Math.max(160, startWidth + delta), 480);
    sidebarWidth.value = newWidth;
  }

  function onMouseUp() {
    isResizingSidebar.value = false;
    document.body.style.userSelect = "";
    document.body.style.cursor = "";
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("mouseup", onMouseUp);
    localStorage.setItem(
      "zentauri-sidebar-width",
      sidebarWidth.value.toString(),
    );
  }

  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("mouseup", onMouseUp);
}

function startEditorSplitResize(e: MouseEvent) {
  e.preventDefault();
  isResizingEditorSplit.value = true;
  document.body.style.userSelect = "none";
  document.body.style.cursor = "col-resize";

  function onMouseMove(moveEvent: MouseEvent) {
    if (!editorSplitContainerRef.value) return;
    const rect = editorSplitContainerRef.value.getBoundingClientRect();
    if (rect.width <= 0) return;
    const offsetX = isPaneSwapped.value
      ? rect.right - moveEvent.clientX
      : moveEvent.clientX - rect.left;
    const percent = (offsetX / rect.width) * 100;
    const minPercent = Math.max(15, (200 / rect.width) * 100);
    const maxPercent = Math.min(85, ((rect.width - 200) / rect.width) * 100);
    if (minPercent < maxPercent) {
      editorSplitPercent.value = Math.min(
        Math.max(minPercent, percent),
        maxPercent,
      );
    }
  }

  function onMouseUp() {
    isResizingEditorSplit.value = false;
    document.body.style.userSelect = "";
    document.body.style.cursor = "";
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("mouseup", onMouseUp);
    try {
      localStorage.setItem(
        "zentauri-editor-split-percent",
        editorSplitPercent.value.toFixed(1),
      );
    } catch {}
  }

  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("mouseup", onMouseUp);
}

function resetEditorSplit() {
  editorSplitPercent.value = 50;
  try {
    localStorage.setItem("zentauri-editor-split-percent", "50");
  } catch {}
}

type ViewMode = "source" | "split" | "live" | "pdf-qa";
const rawStoredMode = localStorage.getItem("zentauri-view-mode");
const rawStoredWorkMode = localStorage.getItem("zentauri-work-mode");

const viewMode = ref<ViewMode>(
  ["source", "split", "live", "pdf-qa"].includes(rawStoredMode as any)
    ? (rawStoredMode as ViewMode)
    : "split",
);

const workMode = ref<WorkMode>(
  ["markdown", "synoptic", "pdf-qa"].includes(rawStoredWorkMode as any)
    ? (rawStoredWorkMode as WorkMode)
    : viewMode.value === "pdf-qa"
      ? "pdf-qa"
      : "markdown",
);

function setWorkMode(mode: WorkMode) {
  workMode.value = mode;
  try {
    localStorage.setItem("zentauri-work-mode", mode);
  } catch {}
  if (mode === "pdf-qa") {
    viewMode.value = "pdf-qa";
  } else if (mode === "markdown") {
    if (viewMode.value === "pdf-qa") {
      const storedViewMode = localStorage.getItem("zentauri-view-mode");
      const targetViewMode =
        storedViewMode === "source" || storedViewMode === "split"
          ? storedViewMode
          : "split";
      viewMode.value = targetViewMode as ViewMode;
    }
    nextTick(() => {
      focusEditor();
    });
  } else if (mode === "synoptic") {
    if (viewMode.value === "pdf-qa") {
      const storedViewMode = localStorage.getItem("zentauri-view-mode");
      const targetViewMode =
        storedViewMode === "source" || storedViewMode === "split"
          ? storedViewMode
          : "split";
      viewMode.value = targetViewMode as ViewMode;
    }
  }
}

function setViewMode(mode: ViewMode) {
  viewMode.value = mode;
  try {
    if (mode === "source" || mode === "split") {
      localStorage.setItem("zentauri-view-mode", mode);
    }
  } catch {}
  if (mode === "pdf-qa") {
    if (workMode.value !== "pdf-qa") {
      setWorkMode("pdf-qa");
    }
  } else if (workMode.value === "pdf-qa") {
    setWorkMode("markdown");
  }
}

const showPreview = computed(() => viewMode.value === "split");
const isLivePreview = computed(() => viewMode.value === "live");

const showCheatsheet = ref(false);
const showSearch = ref(false);
const showOutline = ref(false);
const showExplorer = ref(true);
const showSettings = ref(false);
const recentFiles = ref<string[]>(
  (() => {
    try {
      const raw = localStorage.getItem("zentauri-recent-files");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter((p): p is string => typeof p === "string").slice(0, 10)
        : [];
    } catch {
      return [];
    }
  })(),
);
const lastExportByTab = ref<
  Record<string, { format: "pdf" | "html"; path: string }>
>({});
const updateNotificationRef = ref<InstanceType<
  typeof UpdateNotification
> | null>(null);
const showHelpSystem = ref(false);
watch(showSettings, (open) => setDismissableSurface("settings", open), {
  immediate: true,
});
watch(showHelpSystem, (open) => setDismissableSurface("help", open), {
  immediate: true,
});
const vimMode = ref(false);
const isSaving = ref(false);
const isAutoRepaired = ref(false);
const isPdfExported = ref(false);
const isHtmlExported = ref(false);
const isHtmlCopied = ref(false);
let pdfExportTimer: ReturnType<typeof setTimeout> | null = null;
let htmlExportTimer: ReturnType<typeof setTimeout> | null = null;
let htmlCopyTimer: ReturnType<typeof setTimeout> | null = null;
let focusEditorTimer: ReturnType<typeof setTimeout> | null = null;
let scriptMirrorCopiedTimer: ReturnType<typeof setTimeout> | null = null;
let scriptMirrorRequestId = 0;

function readStoredOption<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  if (typeof window === "undefined" || typeof localStorage === "undefined") {
    return fallback;
  }
  try {
    const saved = localStorage.getItem(key);
    if (saved && allowed.includes(saved as T)) {
      return saved as T;
    }
  } catch {}
  return fallback;
}

function readStoredBoolean(key: string, fallback: boolean): boolean {
  if (typeof window === "undefined" || typeof localStorage === "undefined") {
    return fallback;
  }
  try {
    const saved = localStorage.getItem(key);
    if (saved === "true") return true;
    if (saved === "false") return false;
  } catch {}
  return fallback;
}

function persistOption(key: string, value: string) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(key, value);
  } catch {}
}

const previewPaneMode = ref<PreviewPaneMode>(
  readStoredOption("zentauri-preview-pane-mode", ["html", "script"], "html"),
);
const isPaneSwapped = ref<boolean>(
  readStoredBoolean("zentauri-split-swapped", false),
);
const scriptMirrorDirection = ref<ScriptMirrorDirection>(
  readStoredOption(
    "zentauri-script-mirror-direction",
    ["auto", "deva-to-iast", "iast-to-deva"],
    "auto",
  ),
);
const scriptMirrorScope = ref<ScriptMirrorScope>(
  readStoredOption(
    "zentauri-script-mirror-scope-v2",
    ["marked", "document"],
    "marked",
  ),
);
const scriptMirrorLanguage = ref<ScriptMirrorLanguage>(
  readStoredOption(
    "zentauri-script-mirror-language",
    ["auto", "sa", "hi"],
    "auto",
  ),
);
const scriptMirrorMarkdown = ref("");
const scriptMirrorResolvedDirection =
  ref<ScriptMirrorResolvedDirection>("deva-to-iast");
const scriptMirrorResolvedLanguage = ref<TransliterationLanguage>("sa");
const scriptMirrorCopied = ref(false);

async function refreshScriptMirror() {
  if (
    workMode.value !== "markdown" ||
    !showPreview.value ||
    previewPaneMode.value !== "script"
  ) {
    return;
  }
  const reqId = ++scriptMirrorRequestId;
  try {
    const res = await transformMarkdownForScriptMirror(markdownSource.value, {
      direction: scriptMirrorDirection.value,
      scope: scriptMirrorScope.value,
      language: scriptMirrorLanguage.value,
    });
    if (reqId !== scriptMirrorRequestId) return;
    scriptMirrorMarkdown.value = res.markdown;
    scriptMirrorResolvedDirection.value = res.resolvedDirection;
    scriptMirrorResolvedLanguage.value = res.resolvedLanguage;
  } catch (err) {
    console.error("Failed to refresh script mirror:", err);
  }
}

const debouncedRefreshScriptMirror = debounce(() => {
  void refreshScriptMirror();
}, 60);

watch(markdownSource, () => {
  scriptMirrorRequestId++;
  if (
    workMode.value === "markdown" &&
    showPreview.value &&
    previewPaneMode.value === "script"
  ) {
    debouncedRefreshScriptMirror();
  } else {
    debouncedRefreshScriptMirror.cancel();
    scriptMirrorMarkdown.value = "";
  }
});

watch(
  [
    workMode,
    showPreview,
    previewPaneMode,
    scriptMirrorDirection,
    scriptMirrorLanguage,
    scriptMirrorScope,
    () => activeTab.value?.id,
  ],
  (_next, prev) => {
    const tabChanged = prev !== undefined && _next[6] !== prev[6];
    if (tabChanged) {
      scriptMirrorRequestId++;
      scriptMirrorMarkdown.value = "";
    }
    if (
      workMode.value === "markdown" &&
      showPreview.value &&
      previewPaneMode.value === "script"
    ) {
      debouncedRefreshScriptMirror.cancel();
      void refreshScriptMirror();
    } else {
      scriptMirrorRequestId++;
      debouncedRefreshScriptMirror.cancel();
      scriptMirrorMarkdown.value = "";
    }
  },
  { immediate: true },
);

const effectivePreviewSource = computed(() =>
  previewPaneMode.value === "script"
    ? scriptMirrorMarkdown.value
    : markdownSource.value,
);

const previewMirrorClass = computed(() =>
  previewPaneMode.value !== "script"
    ? ""
    : scriptMirrorResolvedDirection.value === "iast-to-deva"
      ? "script-mirror-deva"
      : "script-mirror-iast",
);

function setPreviewPaneMode(mode: PreviewPaneMode) {
  previewPaneMode.value = mode;
  persistOption("zentauri-preview-pane-mode", mode);
}

function setScriptMirrorDirection(dir: ScriptMirrorDirection) {
  scriptMirrorDirection.value = dir;
  persistOption("zentauri-script-mirror-direction", dir);
}

function setScriptMirrorLanguage(lang: ScriptMirrorLanguage) {
  scriptMirrorLanguage.value = lang;
  persistOption("zentauri-script-mirror-language", lang);
}

function setScriptMirrorScope(scope: ScriptMirrorScope) {
  scriptMirrorScope.value = scope;
  persistOption("zentauri-script-mirror-scope-v2", scope);
}

function togglePaneSwap() {
  isPaneSwapped.value = !isPaneSwapped.value;
  persistOption("zentauri-split-swapped", String(isPaneSwapped.value));
}

async function handleCopyScriptMirror() {
  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
    return;
  }
  try {
    await navigator.clipboard.writeText(scriptMirrorMarkdown.value);
    scriptMirrorCopied.value = true;
    if (scriptMirrorCopiedTimer) clearTimeout(scriptMirrorCopiedTimer);
    scriptMirrorCopiedTimer = setTimeout(() => {
      scriptMirrorCopied.value = false;
      scriptMirrorCopiedTimer = null;
    }, 1800);
  } catch (err) {
    console.error("Failed to copy script mirror text:", err);
  }
}
const autoSaveEnabled = ref(true);
const pdfPaper = ref<"a4" | "us-letter">("a4");
const lineWrapping = ref(true);
const sanskritCompose = ref(true);

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPod|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const saveShortcut = isMac ? "⌘S" : "Ctrl+S";
const pdfShortcut = isMac ? "⌘P" : "Ctrl+P";

type SyncMode = "header" | "percentage" | "off";
const syncMode = ref<SyncMode>("header");
const syncScroll = computed(() => syncMode.value !== "off");

const currentTheme = ref<string>("system");
const isDark = ref<boolean>(false);

const initialSettingsStr = localStorage.getItem("zentauri-settings");
if (initialSettingsStr) {
  try {
    const parsedSettings = JSON.parse(initialSettingsStr);
    if (parsedSettings.syncMode !== undefined) {
      syncMode.value = parsedSettings.syncMode;
    } else if (parsedSettings.syncScroll === false) {
      syncMode.value = "off";
    }
    if (parsedSettings.vimMode !== undefined) {
      vimMode.value = parsedSettings.vimMode;
    }
    if (parsedSettings.lineWrapping !== undefined) {
      lineWrapping.value = Boolean(parsedSettings.lineWrapping);
    }
    if (parsedSettings.sanskritCompose !== undefined) {
      sanskritCompose.value = Boolean(parsedSettings.sanskritCompose);
    }
    if (parsedSettings.theme) {
      currentTheme.value = parsedSettings.theme;
      isDark.value = isDarkTheme(parsedSettings.theme);
    } else {
      isDark.value = isDarkTheme("system");
    }
  } catch {
    isDark.value = isDarkTheme("system");
  }
} else {
  isDark.value = isDarkTheme("system");
}

function toggleTheme() {
  const willBeDark = !isDarkTheme(currentTheme.value);
  let nextTheme: string;
  if (currentTheme.value === "payer-day") {
    nextTheme = "payer-night";
  } else if (currentTheme.value === "payer-night") {
    nextTheme = "payer-day";
  } else if (currentTheme.value === "solarized") {
    nextTheme = "solarized-dark";
  } else if (currentTheme.value === "solarized-dark") {
    nextTheme = "solarized";
  } else if (willBeDark) {
    nextTheme = "dark";
  } else {
    nextTheme = "light";
  }
  currentTheme.value = nextTheme;
  isDark.value = isDarkTheme(nextTheme);

  const currentSettings = localStorage.getItem("zentauri-settings");
  let s: Record<string, unknown> = {};
  if (currentSettings) {
    try {
      s = JSON.parse(currentSettings);
    } catch {}
  }
  s.theme = nextTheme;
  localStorage.setItem("zentauri-settings", JSON.stringify(s));
  applyTheme(nextTheme, s.fontSize as number | undefined);
}

function saveSyncSettings() {
  const currentSettings = localStorage.getItem("zentauri-settings");
  let s: Record<string, unknown> = {};
  if (currentSettings) {
    try {
      s = JSON.parse(currentSettings);
    } catch {}
  }
  localStorage.setItem(
    "zentauri-settings",
    JSON.stringify({
      ...s,
      syncMode: syncMode.value,
      syncScroll: syncScroll.value,
    }),
  );
}

function setSyncMode(mode: SyncMode) {
  syncMode.value = mode;
  saveSyncSettings();
}

function cycleSyncMode() {
  if (syncMode.value === "header") {
    syncMode.value = "percentage";
  } else if (syncMode.value === "percentage") {
    syncMode.value = "off";
  } else {
    syncMode.value = "header";
  }
  saveSyncSettings();
}

function toggleSyncScroll() {
  cycleSyncMode();
}

let activeScroller: "editor" | "preview" | null = null;
let activeScrollerTimer: ReturnType<typeof setTimeout> | null = null;
let editorSyncRaf: number | null = null;
let previewSyncRaf: number | null = null;

function setActiveScroller(scroller: "editor" | "preview") {
  activeScroller = scroller;
  if (scroller === "editor" && previewSyncRaf !== null) {
    cancelAnimationFrame(previewSyncRaf);
    previewSyncRaf = null;
  } else if (scroller === "preview" && editorSyncRaf !== null) {
    cancelAnimationFrame(editorSyncRaf);
    editorSyncRaf = null;
  }
  if (activeScrollerTimer) clearTimeout(activeScrollerTimer);
  activeScrollerTimer = setTimeout(() => {
    activeScroller = null;
  }, 200);
}

function onEditorUserInteraction() {
  setActiveScroller("editor");
}

function onPreviewUserInteraction() {
  setActiveScroller("preview");
}

function onEditorScroll(info: {
  fractionalLine: number;
  ratio: number;
  totalLines: number;
}) {
  if (syncMode.value === "off") return;
  if (activeScroller === "preview") return;

  setActiveScroller("editor");

  if (editorSyncRaf !== null) {
    cancelAnimationFrame(editorSyncRaf);
  }

  editorSyncRaf = requestAnimationFrame(() => {
    editorSyncRaf = null;

    // Sync Preview Pane (if present)
    if (showPreview.value && previewRef.value) {
      if (syncMode.value === "percentage") {
        previewRef.value.scrollToRatio(info.ratio);
      } else {
        previewRef.value.scrollToFractionalLine(
          info.fractionalLine,
          info.ratio,
          info.totalLines,
        );
      }
    }
  });
}

function onPreviewScroll(info: {
  fractionalLine: number;
  ratio: number;
}) {
  if (syncMode.value === "off" || !showPreview.value) return;
  if (activeScroller === "editor") return;

  setActiveScroller("preview");

  if (previewSyncRaf !== null) {
    cancelAnimationFrame(previewSyncRaf);
  }

  previewSyncRaf = requestAnimationFrame(() => {
    previewSyncRaf = null;
    if (editorRef.value) {
      if (syncMode.value === "percentage") {
        editorRef.value.scrollToRatio(info.ratio);
      } else {
        editorRef.value.scrollToFractionalLine(info.fractionalLine, info.ratio);
      }
    }
  });
}

function toggleVimMode() {
  vimMode.value = !vimMode.value;
  const currentSettings = localStorage.getItem("zentauri-settings");
  let s: Record<string, unknown> = {};
  if (currentSettings) {
    try {
      s = JSON.parse(currentSettings);
    } catch {}
  }
  localStorage.setItem(
    "zentauri-settings",
    JSON.stringify({ ...s, vimMode: vimMode.value }),
  );
}

const saveStatus = computed(() => {
  if (isHtmlCopied.value) {
    return {
      text: "HTML Copied!",
      dotClass: "w-2.5 h-2.5 bg-emerald-500 animate-pulse",
      title: "Rich HTML copied to clipboard",
    };
  }
  if (isHtmlExported.value) {
    return {
      text: "HTML Exported",
      dotClass: "w-2.5 h-2.5 bg-emerald-500 animate-pulse",
      title: "HTML document successfully exported",
    };
  }
  if (isPdfExported.value) {
    return {
      text: "PDF Exported",
      dotClass: "w-2.5 h-2.5 bg-amber-500 animate-pulse",
      title: "PDF successfully exported",
    };
  }
  if (isAutoRepaired.value) {
    return {
      text: "Auto-Repaired & Saved",
      dotClass: "w-2.5 h-2.5 bg-amber-400 animate-bounce",
      title: "Syntax auto-repaired and saved",
    };
  }
  if (isSaving.value) {
    return {
      text: "Saving...",
      dotClass: "w-2 h-2 bg-amber-500 animate-pulse",
      title: "Saving changes to disk...",
    };
  }
  if (!autoSaveEnabled.value) {
    if (activeTab.value?.isDirty) {
      return {
        text: "Unsaved (Auto-Save Off)",
        dotClass:
          "w-2.5 h-2.5 bg-amber-600 dark:bg-amber-400 ring-2 ring-amber-500/20",
        textClass: "text-amber-800 dark:text-amber-300 font-semibold",
        title: "Unsaved changes. Press Cmd/Ctrl+S or click Save.",
      };
    }
    return {
      text: "Saved (Auto-Save Off)",
      dotClass: "w-2.5 h-2.5 bg-slate-500 dark:bg-slate-400",
      textClass: "text-app-text-secondary font-medium",
      title: "All changes saved to disk. Auto-Save is disabled.",
    };
  }
  return {
    text: "Saved",
    dotClass: "w-2.5 h-2.5 bg-emerald-600 dark:bg-emerald-400",
    textClass: "text-app-text-secondary font-medium",
    title: "All changes automatically saved to disk",
  };
});

function handleOpenDemo(payload: { title: string; content: string }) {
  if (workMode.value !== "markdown") {
    setWorkMode("markdown");
  }
  openTab(
    payload.title,
    `untitled://demo-${Date.now()}-${payload.title}`,
    payload.content,
  );
  showExplorerView();
  focusEditor();
}

function handleToggleTransliteration(scheme: "iast" | "hk") {
  if (editorRef.value) {
    editorRef.value.toggleTransliteration(scheme);
  }
}

const activeActivityView = computed(() => {
  if (showSettings.value) return "settings";
  if (showCheatsheet.value) return "cheatsheet";
  if (showOutline.value) return "outline";
  if (showSearch.value) return "search";
  if (showExplorer.value) return "explorer";
  return null;
});

function handleActivityToggle(view: string) {
  if (view === "explorer") {
    showExplorer.value = !showExplorer.value;
    showSettings.value = false;
    showCheatsheet.value = false;
    showSearch.value = false;
    showOutline.value = false;
  } else if (view === "settings") {
    showSettings.value = !showSettings.value;
    showExplorer.value = false;
    showCheatsheet.value = false;
    showSearch.value = false;
    showOutline.value = false;
  } else if (view === "cheatsheet") {
    showCheatsheet.value = !showCheatsheet.value;
    showExplorer.value = false;
    showSettings.value = false;
    showSearch.value = false;
    showOutline.value = false;
  } else if (view === "search") {
    showSearch.value = !showSearch.value;
    showExplorer.value = false;
    showSettings.value = false;
    showCheatsheet.value = false;
    showOutline.value = false;
  } else if (view === "outline") {
    showOutline.value = !showOutline.value;
    showExplorer.value = false;
    showSettings.value = false;
    showCheatsheet.value = false;
    showSearch.value = false;
  } else if (view === "help") {
    showHelpSystem.value = !showHelpSystem.value;
    showCheatsheet.value = false;
    showSettings.value = false;
    showSearch.value = false;
    showOutline.value = false;
  }
}

function handleActivityAction(action: string) {
  if (action === "print") {
    handlePrint();
  } else if (action === "export-pdf") {
    handleExportPdf();
  } else if (action === "export-html") {
    handleExportHtml();
  } else if (action === "copy-html") {
    handleCopyHtml();
  } else if (action === "pdf-qa") {
    setWorkMode(workMode.value === "pdf-qa" ? "markdown" : "pdf-qa");
  }
}

async function handleIncomingPaths(
  paths: string[],
  source: "os" | "drop" = "drop",
) {
  if (!paths || paths.length === 0) return;

  if (source === "drop" && workMode.value === "pdf-qa") {
    const docPaths: string[] = [];
    for (const p of paths) {
      if (typeof p === "string" && p.trim()) {
        const lower = p.toLowerCase();
        if (
          lower.endsWith(".pdf") ||
          lower.endsWith(".md") ||
          lower.endsWith(".markdown")
        ) {
          docPaths.push(p);
        }
      }
    }
    if (docPaths.length > 0) {
      showExplorerView();
      const leftDoc = docPaths[0];
      const rightDoc = docPaths.length > 1 ? docPaths[1] : undefined;
      nextTick(() => {
        if (pdfDualViewerRef.value?.loadDocumentPair) {
          pdfDualViewerRef.value.loadDocumentPair(leftDoc, rightDoc);
        } else if (pdfDualViewerRef.value?.loadPdfPair) {
          pdfDualViewerRef.value.loadPdfPair(leftDoc, rightDoc);
        }
      });
      return;
    }
  }

  const pdfPaths: string[] = [];
  const otherPaths: string[] = [];

  for (const p of paths) {
    if (typeof p === "string" && p.toLowerCase().endsWith(".pdf")) {
      pdfPaths.push(p);
    } else if (typeof p === "string" && p.trim()) {
      otherPaths.push(p);
    }
  }

  if (pdfPaths.length > 0) {
    setWorkMode("pdf-qa");
    showExplorerView();
    const leftPdf = pdfPaths[0];
    const rightPdf = pdfPaths.length > 1 ? pdfPaths[1] : undefined;
    nextTick(() => {
      pdfDualViewerRef.value?.loadPdfPair(leftPdf, rightPdf);
    });
  }

  if (
    source === "os" &&
    pdfPaths.length === 0 &&
    otherPaths.some((p) => /\.(md|markdown)$/i.test(p))
  ) {
    if (workMode.value !== "markdown") {
      setWorkMode("markdown");
    }
  }

  for (const p of otherPaths) {
    await handleIncomingPath(p);
  }
}

function handleWindowDragOver(e: DragEvent) {
  e.preventDefault();
  if (e.dataTransfer) {
    e.dataTransfer.dropEffect = "copy";
  }
}

async function handleWindowDrop(e: DragEvent) {
  e.preventDefault();
  if (isTauri) {
    // In Tauri, full OS paths are received via getCurrentWebview().onDragDropEvent
    return;
  }
  const files = e.dataTransfer?.files;
  if (!files || files.length === 0) return;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const name = file.name;
    const ext = name.split(".").pop()?.toLowerCase();

    if (ext === "md" || ext === "txt" || ext === "json") {
      const text = await file.text();
      openTab(name, `untitled://${Date.now()}_${name}`, text);
      if (activeTabIndex.value >= 0 && tabs.value[activeTabIndex.value]) {
        tabs.value[activeTabIndex.value].isDirty = true;
      }
    } else if (
      ext === "docx" ||
      ext === "odt" ||
      ext === "rtf" ||
      ext === "epub"
    ) {
      console.warn(
        "DOCX/Office-Ingest erfordert die native Desktop-Umgebung mit Docling-Backend.",
      );
    }
  }
}

async function handleIncomingPath(path: string) {
  if (isTauri) {
    try {
      const isDir = await invoke<boolean>("is_directory_path", { path });
      if (isDir) {
        addWorkspaceFolder(path);
        return;
      }
    } catch (e) {
      console.error("is_directory_path check failed:", e);
    }
  }
  await loadFile(path);
}

// Memory
onMounted(() => {
  window.addEventListener("keydown", handleGlobalKeydown);
  const savedFoldersStr = localStorage.getItem("zentauri-workspace-folders");
  if (savedFoldersStr) {
    try {
      const parsed = JSON.parse(savedFoldersStr);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const safeFolders = parsed.filter(
          (f) => typeof f === "string" && !isProtectedSystemPath(f),
        );
        workspaceRoots.value = safeFolders;
        workspaceRoot.value = safeFolders[0] || null;
      }
    } catch (e) {}
  }
  if (workspaceRoots.value.length === 0) {
    const savedWorkspace = localStorage.getItem("zentauri-workspace");
    if (savedWorkspace && !isProtectedSystemPath(savedWorkspace)) {
      workspaceRoots.value = [savedWorkspace];
      workspaceRoot.value = savedWorkspace;
    } else {
      localStorage.removeItem("zentauri-workspace");
    }
  }
  saveWorkspaceRoots();

  const savedTabsStr = localStorage.getItem("zentauri-tabs");
  if (savedTabsStr) {
    try {
      const savedData = JSON.parse(savedTabsStr);
      if (savedData.tabs && savedData.tabs.length > 0) {
        const cleanedTabs: Tab[] = [];
        let hadCorruptedTab = false;

        for (const t of savedData.tabs as Tab[]) {
          const isCorrupted =
            t.title?.includes("Referenz") ||
            t.title?.includes("Reference (Choose...)") ||
            t.content?.startsWith("# Keine korrespondierende") ||
            t.content?.startsWith("# No Corresponding");

          if (isCorrupted) {
            hadCorruptedTab = true;
            continue;
          }
          const realFileName =
            t.path &&
            !t.path.startsWith("untitled://") &&
            !t.path.startsWith("browser://")
              ? t.path.split(/[/\\]/).pop()
              : null;

          cleanedTabs.push({
            ...t,
            title: realFileName || t.title,
            isDirty: t.isDirty ?? false,
          });
        }

        // If USER_INTRO.md was corrupted/lost, restore it
        if (
          hadCorruptedTab &&
          !cleanedTabs.some((t) => t.title === "USER_INTRO.md")
        ) {
          cleanedTabs.unshift({
            id: Date.now().toString(),
            path: "untitled://user-intro",
            title: "USER_INTRO.md",
            content: defaultContent,
            isWeb: false,
            isDirty: false,
          });
        }

        tabs.value = cleanedTabs;
        activeTabIndex.value =
          typeof savedData.activeIndex === "number"
            ? Math.min(
                savedData.activeIndex,
                Math.max(0, tabs.value.length - 1),
              )
            : 0;
        if (activeTabIndex.value >= tabs.value.length) {
          activeTabIndex.value = 0;
        }
        markdownSource.value = tabs.value[activeTabIndex.value]?.content || "";
        saveTabsState();
      }
    } catch (e) {}
  }

  if (isTauri && workspaceRoots.value.length > 0) {
    (async () => {
      const validFolders: string[] = [];
      for (const folder of workspaceRoots.value) {
        try {
          const isDir = await invoke<boolean>("is_directory_path", {
            path: folder,
          });
          if (isDir) {
            validFolders.push(folder);
          }
        } catch {}
      }
      if (validFolders.length !== workspaceRoots.value.length) {
        workspaceRoots.value = validFolders;
        workspaceRoot.value = validFolders[0] || null;
        saveWorkspaceRoots();
      }
    })();
  }

  if (workspaceRoots.value.length === 0 && isTauri) {
    invoke<string | null>("get_app_cwd")
      .then(async (initialCwd) => {
        if (initialCwd && !isProtectedSystemPath(initialCwd)) {
          addWorkspaceFolder(initialCwd);

          const hasOnlyUntitled =
            tabs.value.length === 0 ||
            (tabs.value.length === 1 &&
              tabs.value[0].path &&
              tabs.value[0].path.startsWith("untitled://"));

          if (hasOnlyUntitled) {
            const readmePath = `${initialCwd.replace(/\\/g, "/")}/README.md`;
            try {
              const readmeText = await readTextFile(readmePath);
              tabs.value = [];
              openTab("README.md", readmePath, readmeText);
            } catch (e) {
              // No README.md
            }
          }
        }
      })
      .catch((err) => {
        console.error("Failed to get initial CWD:", err);
      });
  }

  if (tabs.value.length === 0) {
    // Default tab if none
    openTab("Untitled Document", "untitled://1", defaultContent);
  }

  const savedSidebarWidth = localStorage.getItem("zentauri-sidebar-width");
  if (savedSidebarWidth) {
    const w = Number.parseInt(savedSidebarWidth, 10);
    if (!Number.isNaN(w)) {
      sidebarWidth.value = Math.min(Math.max(160, w), 480);
    }
  }

  const settingsStr = localStorage.getItem("zentauri-settings");
  if (settingsStr) {
    try {
      const s = JSON.parse(settingsStr);
      if (s.autoSave !== undefined) autoSaveEnabled.value = s.autoSave;
      if (s.pdfPaper) pdfPaper.value = s.pdfPaper;
      if (s.vimMode !== undefined) vimMode.value = s.vimMode;
    } catch (e) {}
  }

  window.addEventListener("beforeunload", handleBeforeUnload);
  window.addEventListener("dragover", handleWindowDragOver);
  window.addEventListener("drop", handleWindowDrop);

  if (isTauri) {
    getCurrentWebview()
      .onDragDropEvent((event) => {
        if (event.payload.type === "drop") {
          const paths = event.payload.paths;
          if (paths && paths.length > 0) {
            handleIncomingPaths(paths);
          }
        }
      })
      .then((unlisten) => {
        unlistenFns.push(unlisten);
      })
      .catch((err) => {
        console.error("Failed to setup drag-drop listener:", err);
      });

    listen<string[]>("open-files-batch", (event) => {
      if (event.payload && event.payload.length > 0) {
        handleIncomingPaths(event.payload, "os");
      }
    })
      .then((unlisten) => {
        unlistenFns.push(unlisten);
      })
      .catch((err) => {
        console.error("Failed to setup open-files-batch listener:", err);
      });

    const debouncedFsRefresh = debounce(() => {
      if (typeof fileTreeRef.value?.triggerWorkspaceRefresh === "function") {
        fileTreeRef.value.triggerWorkspaceRefresh();
      }
    }, 300);

    listen<{ kind: string; paths: string[] }>("workspace-fs-changed", () => {
      debouncedFsRefresh();
    })
      .then((unlisten) => {
        unlistenFns.push(unlisten);
      })
      .catch((err) => {
        console.error("Failed to setup workspace-fs-changed listener:", err);
      });

    invoke<string[]>("get_pending_open_files")
      .then((paths) => {
        if (paths && paths.length > 0) {
          handleIncomingPaths(paths, "os");
        }
      })
      .catch((err) => {
        console.error("Failed to get pending open files:", err);
      });

    syncRecentFilesMenu();

    invoke<{ content: string; path: string }>("load_custom_stylesheet")
      .then((res) => {
        if (res?.content) {
          const style = document.createElement("style");
          style.id = "zentauri-custom-style";
          style.textContent = res.content;
          document.head.appendChild(style);
          console.log("Loaded custom stylesheet from:", res.path);
        }
      })
      .catch((err) => {
        console.error("Failed to load custom stylesheet:", err);
      });

    listen<string>("menu-event", (event) => {
      switch (event.payload) {
        case "new_file":
          handleNewFile();
          break;
        case "new_folder":
          handleNewFolder();
          break;
        case "open_file":
          handleOpenFile();
          break;
        case "open_folder":
          handleOpenFolder();
          break;
        case "close_folder":
          handleCloseActiveFolder();
          break;
        case "save":
          forceSave();
          break;
        case "save_as":
          handleSaveAs();
          break;
        case "duplicate_file":
          handleDuplicateActiveFile();
          break;
        case "print":
          handlePrint();
          break;
        case "export_pdf":
          handleExportPdf();
          break;
        case "export_html":
          handleExportHtml();
          break;
        case "export_again":
          handleExportAgain();
          break;
        case "clear_recent_files":
          clearRecentFiles();
          break;
        case "copy_html":
          handleCopyHtml();
          break;
        case "transliterate_devanagari":
          handleToggleTransliteration("iast");
          break;
        case "transliterate_hk":
          handleToggleTransliteration("hk");
          break;
        case "wrap_script_chevrons":
          if (workMode.value === "markdown") {
            editorRef.value?.wrapSelection("《", "》");
          }
          break;
        case "auto_repair": {
          const tab = tabs.value[activeTabIndex.value];
          if (tab && !tab.isWeb) {
            const repairResult = autoRepairMarkdown(tab.content);
            if (repairResult.didRepair) {
              tab.content = repairResult.repaired;
              markdownSource.value = repairResult.repaired;
              tab.isDirty = true;
              isAutoRepaired.value = true;
              setTimeout(() => {
                isAutoRepaired.value = false;
              }, 1500);
            }
          }
          break;
        }
        case "mode_markdown":
          setWorkMode("markdown");
          break;
        case "mode_synoptic":
          setWorkMode("synoptic");
          break;
        case "mode_pdf_qa":
          setWorkMode("pdf-qa");
          break;
        case "view_source":
          setWorkMode("markdown");
          setViewMode("source");
          break;
        case "view_split":
          setWorkMode("markdown");
          setViewMode("split");
          break;
        case "view_pdf_qa":
          setWorkMode("pdf-qa");
          break;
        case "toggle_sync_scroll":
          cycleSyncMode();
          break;
        case "toggle_theme":
          toggleTheme();
          break;
        case "toggle_vim":
          toggleVimMode();
          break;
        case "toggle_explorer":
          handleActivityToggle("explorer");
          break;
        case "toggle_search":
          handleActivityToggle("search");
          break;
        case "toggle_cheatsheet":
          handleActivityToggle("cheatsheet");
          break;
        case "open_settings":
          openSettingsModal();
          break;
        case "check_updates":
          updateNotificationRef.value?.openCheck(true);
          break;
      }
    })
      .then((unlisten) => {
        unlistenFns.push(unlisten);
      })
      .catch((err) => {
        console.error("Failed to setup Tauri menu event listener:", err);
      });

    listen("request-app-quit", async () => {
      try {
        if (autoSave) {
          autoSave.flush();
        }
        if (autoSaveEnabled.value) {
          await handleSaveAll();
        }
        saveTabsState();
      } catch (err) {
        console.error("Error saving on quit:", err);
      } finally {
        try {
          await invoke("exit_app");
        } catch {
          try {
            const { exit } = await import("@tauri-apps/plugin-process");
            await exit(0);
          } catch (err) {
            console.error("Failed to exit cleanly:", err);
          }
        }
      }
    })
      .then((unlisten) => {
        unlistenFns.push(unlisten);
      })
      .catch((err) => {
        console.error("Failed to setup request-app-quit listener:", err);
      });
  }
});

onBeforeUnmount(() => {
  if (editorSyncRaf !== null) cancelAnimationFrame(editorSyncRaf);
  if (previewSyncRaf !== null) cancelAnimationFrame(previewSyncRaf);
  if (activeScrollerTimer) clearTimeout(activeScrollerTimer);
  if (pdfExportTimer) clearTimeout(pdfExportTimer);
  if (htmlExportTimer) clearTimeout(htmlExportTimer);
  if (htmlCopyTimer) clearTimeout(htmlCopyTimer);
  if (focusEditorTimer) {
    clearTimeout(focusEditorTimer);
    focusEditorTimer = null;
  }
  debouncedRefreshScriptMirror.cancel();
  if (scriptMirrorCopiedTimer) {
    clearTimeout(scriptMirrorCopiedTimer);
    scriptMirrorCopiedTimer = null;
  }
  window.removeEventListener("keydown", handleGlobalKeydown);
  window.removeEventListener("beforeunload", handleBeforeUnload);
  window.removeEventListener("dragover", handleWindowDragOver);
  window.removeEventListener("drop", handleWindowDrop);
  releaseDismissableSurface("settings");
  releaseDismissableSurface("help");
  if (autoSave) {
    autoSave.flush();
  }
  saveTabsState();
  for (const fn of unlistenFns) {
    fn();
  }
  unlistenFns.length = 0;
});

function openSettingsModal() {
  showSettings.value = true;
  showHelpSystem.value = false;
}

function handleGlobalKeydown(e: KeyboardEvent) {
  if (e.defaultPrevented) return;

  const key = e.key.toLowerCase();
  const code = e.code;
  const isMod = e.metaKey || e.ctrlKey;
  const activeEl =
    typeof document !== "undefined" ? document.activeElement : null;
  const isInputOrEditor =
    activeEl instanceof HTMLInputElement ||
    activeEl instanceof HTMLTextAreaElement ||
    activeEl?.getAttribute("contenteditable") === "true" ||
    Boolean(activeEl?.closest(".cm-editor"));

  if (
    isMod &&
    !e.shiftKey &&
    !e.altKey &&
    (e.key === "," || code === "Comma")
  ) {
    e.preventDefault();
    openSettingsModal();
  } else if (
    isMod &&
    (key === "1" || code === "Digit1") &&
    !e.shiftKey &&
    !e.altKey
  ) {
    e.preventDefault();
    setWorkMode("markdown");
  } else if (
    isMod &&
    (key === "2" || code === "Digit2") &&
    !e.shiftKey &&
    !e.altKey
  ) {
    e.preventDefault();
    setWorkMode("synoptic");
  } else if (
    isMod &&
    (key === "3" || code === "Digit3") &&
    !e.shiftKey &&
    !e.altKey
  ) {
    e.preventDefault();
    setWorkMode("pdf-qa");
  } else if (isMod && key === "s") {
    e.preventDefault();
    forceSave();
  } else if (isMod && e.altKey && (key === "p" || code === "KeyP")) {
    e.preventDefault();
    setWorkMode(workMode.value === "pdf-qa" ? "markdown" : "pdf-qa");
  } else if (isMod && !e.altKey && (key === "p" || code === "KeyP")) {
    e.preventDefault();
    if (e.shiftKey) {
      handlePrint();
    } else {
      handleExportPdf();
    }
  } else if (
    isMod &&
    e.shiftKey &&
    !e.altKey &&
    (key === "c" || code === "KeyC")
  ) {
    e.preventDefault();
    handleCopyHtml();
  } else if (
    isMod &&
    e.shiftKey &&
    !e.altKey &&
    (key === "h" || code === "KeyH")
  ) {
    e.preventDefault();
    handleExportHtml();
  } else if (isMod && (key === "g" || code === "KeyG")) {
    e.preventDefault();
    handleJumpToLinePrompt();
  } else if (
    !isInputOrEditor &&
    isMod &&
    !e.altKey &&
    !e.shiftKey &&
    key === "z"
  ) {
    e.preventDefault();
    if (editorRef.value && typeof editorRef.value.undo === "function") {
      editorRef.value.undo();
    }
  } else if (
    !isInputOrEditor &&
    isMod &&
    !e.altKey &&
    e.shiftKey &&
    key === "z"
  ) {
    e.preventDefault();
    if (editorRef.value && typeof editorRef.value.redo === "function") {
      editorRef.value.redo();
    }
  } else if (
    !isInputOrEditor &&
    isMod &&
    !e.altKey &&
    !e.shiftKey &&
    key === "y"
  ) {
    e.preventDefault();
    if (
      editorRef.value &&
      typeof editorRef.value.repeatLastCommand === "function"
    ) {
      editorRef.value.repeatLastCommand();
    }
  } else if (
    isMod &&
    e.shiftKey &&
    !e.altKey &&
    (key === "d" || code === "KeyD")
  ) {
    e.preventDefault();
    handleDuplicateActiveFile();
  } else if (
    (isMod && e.altKey && (key === "d" || code === "KeyD")) ||
    (e.key === "F4" && !e.shiftKey)
  ) {
    e.preventDefault();
    editorRef.value?.toggleTransliteration("iast");
  } else if (
    (isMod && e.altKey && (key === "h" || code === "KeyH")) ||
    (e.key === "F4" && e.shiftKey)
  ) {
    e.preventDefault();
    editorRef.value?.toggleTransliteration("hk");
  }
}

const saveTabsState = () => {
  localStorage.setItem(
    "zentauri-tabs",
    JSON.stringify({
      tabs: tabs.value,
      activeIndex: activeTabIndex.value,
    }),
  );
};

// Save a specific tab to file, optionally applying auto-repair
async function saveTabToFile(tab: Tab | null | undefined, runRepair = false) {
  if (!tab || tab.isWeb) return;

  if (runRepair) {
    const repairResult = autoRepairMarkdown(tab.content);
    if (repairResult.didRepair) {
      tab.content = repairResult.repaired;
      if (tabs.value[activeTabIndex.value] === tab) {
        markdownSource.value = repairResult.repaired;
      }
      isAutoRepaired.value = true;
      setTimeout(() => {
        isAutoRepaired.value = false;
      }, 1500);
    }
  }

  if (
    tab.path &&
    !tab.path.startsWith("untitled://") &&
    !tab.path.startsWith("browser://")
  ) {
    isSaving.value = true;
    try {
      await saveFileAtomic(tab.path, tab.content);
      tab.isDirty = false;
      saveTabsState();
    } catch (err) {
      console.error("Save failed for tab:", tab.path, err);
      if (runRepair) {
        alert(`Failed to save file "${tab.title}": ${err}`);
      }
    } finally {
      setTimeout(() => {
        isSaving.value = false;
      }, 500);
    }
  } else {
    tab.isDirty = false;
    saveTabsState();
  }
}

// Auto-Save: debounced, saves only text (no auto-repair while typing)
let pendingSaveTab: Tab | null = null;

const autoSave = debounce(async () => {
  if (!autoSaveEnabled.value) {
    saveTabsState(); // persist to local state
    return;
  }
  const target = pendingSaveTab || tabs.value[activeTabIndex.value];
  if (target) {
    await saveTabToFile(target, false);
  }
  pendingSaveTab = null;
}, 1000);

async function forceSave(manual = true) {
  const tab = tabs.value[activeTabIndex.value];
  if (tab && !tab.isWeb) {
    if (
      tab.path &&
      !tab.path.startsWith("untitled://") &&
      !tab.path.startsWith("browser://")
    ) {
      await saveTabToFile(tab, manual /* run repair on explicit save */);
    } else if (manual) {
      await handleSaveAs();
    } else {
      saveTabsState();
    }
  }
}

async function handleSaveAll() {
  isSaving.value = true;
  const errors: string[] = [];
  try {
    for (const tab of tabs.value) {
      if (
        tab.path &&
        !tab.path.startsWith("untitled://") &&
        !tab.path.startsWith("browser://") &&
        !tab.isWeb
      ) {
        try {
          await saveFileAtomic(tab.path, tab.content);
          tab.isDirty = false;
        } catch (tabErr) {
          console.error(`Failed to save tab "${tab.path}":`, tabErr);
          errors.push(`${tab.title}: ${tabErr}`);
        }
      }
    }
    saveTabsState();
    if (errors.length > 0) {
      console.warn("Some files could not be saved during Save All:", errors);
    }
  } catch (err) {
    console.error("Save all failed", err);
  } finally {
    setTimeout(() => {
      isSaving.value = false;
    }, 500);
  }
}

function handleBeforeUnload() {
  if (autoSave) {
    autoSave.flush();
  }
  if (autoSaveEnabled.value) {
    handleSaveAll();
  }
  saveTabsState();
}

async function handleSaveAs() {
  const tab = tabs.value[activeTabIndex.value];
  if (!tab || tab.isWeb) return;

  const defaultName = tab.title || "Untitled.md";

  const newPath = await save({
    defaultPath: defaultName,
    filters: [
      { name: "Markdown", extensions: ["md", "markdown"] },
      { name: "Typst Source", extensions: ["typ"] },
      { name: "Standalone HTML5", extensions: ["html", "htm"] },
      { name: "Master-JSON", extensions: ["json"] },
      { name: "All Files", extensions: ["*"] },
    ],
  });

  if (newPath) {
    isSaving.value = true;
    try {
      const lower = newPath.toLowerCase();
      let contentToWrite = tab.content;
      if (lower.endsWith(".html") || lower.endsWith(".htm")) {
        const isDocDark =
          typeof document !== "undefined" &&
          document.documentElement.classList.contains("dark");
        contentToWrite = generateStandaloneHtml(tab.content, {
          title: tab.title.replace(/\.md$/i, ""),
          theme: isDocDark ? "dark" : "light",
        });
      } else if (lower.endsWith(".typ")) {
        contentToWrite = convertMarkdownToTypst(tab.content);
      }

      await saveFileAtomic(newPath, contentToWrite);

      if (
        lower.endsWith(".md") ||
        lower.endsWith(".markdown") ||
        lower.endsWith(".json")
      ) {
        tab.path = newPath;
        tab.title = newPath.split(/[/\\]/).pop() || "Unknown";
        tab.isDirty = false;
        saveTabsState();
      }
    } catch (err) {
      console.error("Save As failed", err);
      alert(`Failed to save: ${err}`);
    } finally {
      setTimeout(() => {
        isSaving.value = false;
      }, 500);
    }
  }
}

watch(markdownSource, (newVal) => {
  const tab = tabs.value[activeTabIndex.value];
  if (tab && !tab.isWeb && tab.content !== newVal) {
    tab.content = newVal;
    tab.isDirty = true;
    pendingSaveTab = tab;
    autoSave();
  }
});

// Tab Management
function focusEditor() {
  if (focusEditorTimer) clearTimeout(focusEditorTimer);
  // Use setTimeout to ensure CodeMirror has completed its view.dispatch and DOM updates
  focusEditorTimer = setTimeout(() => {
    focusEditorTimer = null;
    // 1. Vue ref method (calls view.focus() on CodeMirror)
    if (editorRef.value && typeof editorRef.value.focus === "function") {
      editorRef.value.focus();
      return;
    }

    // 2. Fallback: Direct DOM focus
    if (typeof document === "undefined") return;
    const cmContent = document.querySelector(".cm-content") as HTMLElement;
    if (cmContent) {
      cmContent.focus();
    }
  }, 50);
}

function scrollToActiveTab() {
  nextTick(() => {
    if (typeof document === "undefined") return;
    const activeEl = document.querySelector(".tab-item-active") as HTMLElement;
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest",
      });
    }
  });
}

function handleNewMarkdownTab() {
  openTab("Untitled Document", `untitled://${Date.now()}`, "");
}

function openTab(title: string, path: string, content: string) {
  const realTitle =
    path && !path.startsWith("untitled://") && !path.startsWith("browser://")
      ? path.split(/[/\\]/).pop() || title
      : title;

  const existingIndex = tabs.value.findIndex(
    (t) => t.path === path && !t.isWeb,
  );
  if (existingIndex >= 0) {
    activeTabIndex.value = existingIndex;
    markdownSource.value = tabs.value[existingIndex].content;
  } else {
    // If only an untouched default/untitled tab exists and we are opening a real file, replace it
    const hasOnlyUntouchedDefault =
      !path.startsWith("untitled://") &&
      tabs.value.length === 1 &&
      tabs.value[0].path.startsWith("untitled://") &&
      (tabs.value[0].content === defaultContent ||
        tabs.value[0].content === "");

    if (hasOnlyUntouchedDefault) {
      tabs.value = [
        {
          id: Date.now().toString(),
          path,
          title: realTitle,
          content,
          isWeb: false,
          isDirty: false,
        },
      ];
      activeTabIndex.value = 0;
      markdownSource.value = content;
    } else {
      tabs.value.push({
        id: Date.now().toString(),
        path,
        title: realTitle,
        content,
        isWeb: false,
        isDirty: false,
      });
      activeTabIndex.value = tabs.value.length - 1;
      markdownSource.value = content;
    }
  }
  saveTabsState();
  focusEditor();
  scrollToActiveTab();
}

async function openExternalUrl(rawUrl: string) {
  let url = rawUrl.trim();
  if (
    !url.startsWith("http://") &&
    !url.startsWith("https://") &&
    !url.startsWith("mailto:")
  ) {
    url = `https://${url}`;
  }
  try {
    if (isTauri) {
      await tauriOpenUrl(url);
    } else {
      window.open(url, "_blank");
    }
  } catch (err) {
    console.error("Failed to open external URL in system browser:", err);
    window.open(url, "_blank");
  }
}

async function closeTab(index: number, event?: Event): Promise<boolean> {
  if (event) event.stopPropagation();
  const closingTab = tabs.value[index];
  if (!closingTab) return true;

  if (!closingTab.isWeb) {
    autoSave.cancel();
    if (autoSaveEnabled.value) {
      await saveTabToFile(closingTab, false);
    } else if (closingTab.isDirty) {
      let decision = "Don't Save";
      if (isTauri) {
        try {
          const res = await message(
            `"${closingTab.title}" has unsaved changes.\nDo you want to save before closing?`,
            {
              title: "Unsaved Changes",
              kind: "warning",
              buttons: { yes: "Save", no: "Don't Save", cancel: "Cancel" },
            },
          );
          decision = res;
        } catch {
          const ok = window.confirm(
            `Save changes to "${closingTab.title}" before closing?`,
          );
          decision = ok ? "Save" : "Don't Save";
        }
      } else if (
        typeof window !== "undefined" &&
        typeof window.confirm === "function"
      ) {
        const ok = window.confirm(
          `Save changes to "${closingTab.title}" before closing?`,
        );
        decision = ok ? "Save" : "Don't Save";
      }

      if (decision === "Cancel") {
        return false;
      }
      if (decision === "Save") {
        await saveTabToFile(closingTab, false);
      }
    }
  }

  tabs.value.splice(index, 1);
  if (tabs.value.length === 0) {
    openTab("Untitled Document", `untitled://${Date.now()}`, "");
  } else {
    if (activeTabIndex.value >= tabs.value.length) {
      activeTabIndex.value = tabs.value.length - 1;
    }
    const currentTab = tabs.value[activeTabIndex.value];
    if (currentTab && !currentTab.isWeb) {
      markdownSource.value = currentTab.content;
      focusEditor();
    }
  }
  saveTabsState();
  return true;
}

const tabContextMenuTarget = ref<{
  node: { name: string; path: string; isDirectory: boolean };
  x: number;
  y: number;
  index: number;
} | null>(null);

function handleTabContextMenu(index: number, e: MouseEvent) {
  e.preventDefault();
  const tab = tabs.value[index];
  if (!tab) return;
  tabContextMenuTarget.value = {
    node: {
      name: tab.title,
      path: tab.path,
      isDirectory: false,
    },
    x: e.clientX,
    y: e.clientY,
    index,
  };
}

const tabContextMenuItems = computed(() => {
  if (!tabContextMenuTarget.value) return [];
  const idx = tabContextMenuTarget.value.index;
  const tab = tabs.value[idx];
  const isRealFile = Boolean(
    tab?.path && !tab.path.startsWith("untitled://") && !tab.isWeb,
  );

  return [
    { label: "Close Tab", action: "close" },
    {
      label: "Close Other Tabs",
      action: "close-others",
      disabled: tabs.value.length <= 1,
    },
    {
      label: "Close Tabs to the Right",
      action: "close-right",
      disabled: idx >= tabs.value.length - 1,
    },
    { divider: true },
    {
      label: "Duplicate File",
      action: "duplicate",
      disabled: !isRealFile,
    },
    { divider: true },
    {
      label: "Copy Path",
      action: "copy-path",
      disabled: !isRealFile,
    },
    {
      label: "Reveal in System Finder",
      action: "reveal",
      disabled: !isRealFile || !isTauri,
    },
  ];
});

async function handleTabContextMenuAction(action: string) {
  if (!tabContextMenuTarget.value) return;
  const idx = tabContextMenuTarget.value.index;
  const tab = tabs.value[idx];
  tabContextMenuTarget.value = null;

  switch (action) {
    case "close":
      await closeTab(idx);
      break;
    case "close-others": {
      for (let i = tabs.value.length - 1; i >= 0; i--) {
        if (i === idx) continue;
        const closed = await closeTab(i);
        if (!closed) break;
      }
      break;
    }
    case "close-right": {
      for (let i = tabs.value.length - 1; i > idx; i--) {
        const closed = await closeTab(i);
        if (!closed) break;
      }
      break;
    }
    case "copy-path":
      if (tab?.path) {
        try {
          await navigator.clipboard.writeText(tab.path);
        } catch (err) {
          console.error("Failed to copy path:", err);
        }
      }
      break;
    case "duplicate":
      if (tab?.path && !tab.path.startsWith("untitled:")) {
        await duplicateFile(tab.path);
      }
      break;
    case "reveal":
      if (tab?.path && isTauri) {
        try {
          await invoke("reveal_in_explorer", { path: tab.path });
        } catch (err) {
          console.error("Failed to reveal file in finder:", err);
        }
      }
      break;
  }
}

async function selectTab(index: number) {
  if (index === activeTabIndex.value) return;

  const currentTab = tabs.value[activeTabIndex.value];
  if (currentTab && !currentTab.isWeb) {
    autoSave.cancel();
    if (autoSaveEnabled.value) {
      await saveTabToFile(currentTab, true);
    } else {
      saveTabsState();
    }
  }

  activeTabIndex.value = index;
  const tab = tabs.value[index];
  if (tab && !tab.isWeb) {
    markdownSource.value = tab.content;
    focusEditor();
  }
  saveTabsState();
  scrollToActiveTab();
}

async function handlePreviewOpenFile(linkPath: string) {
  let cleanLink = linkPath.split(/[?#]/)[0].trim();
  try {
    cleanLink = decodeURIComponent(cleanLink);
  } catch (e) {}
  if (!cleanLink) return;

  const activeTab = tabs.value[activeTabIndex.value];
  let fullPath = cleanLink;

  if (
    activeTab?.path &&
    !activeTab.path.startsWith("untitled://") &&
    !activeTab.path.startsWith("browser://")
  ) {
    const lastSlash = Math.max(
      activeTab.path.lastIndexOf("/"),
      activeTab.path.lastIndexOf("\\"),
    );
    const parentDir =
      lastSlash !== -1 ? activeTab.path.substring(0, lastSlash) : "";
    const sep = activeTab.path.includes("\\") ? "\\" : "/";
    if (parentDir && !cleanLink.startsWith("/") && !cleanLink.includes(":")) {
      fullPath = `${parentDir}${sep}${cleanLink}`;
    }
  }

  const lastSegment = fullPath.split(/[/\\]/).pop() || "";
  if (
    !fullPath.endsWith(".md") &&
    !fullPath.endsWith(".markdown") &&
    !lastSegment.includes(".")
  ) {
    fullPath += ".md";
  }

  await loadFile(fullPath);
}

function showExplorerView() {
  showExplorer.value = true;
  showSettings.value = false;
  showCheatsheet.value = false;
  showSearch.value = false;
  showOutline.value = false;
}

function syncRecentFilesMenu() {
  if (!isTauri) return;
  invoke("update_recent_files", { paths: recentFiles.value }).catch((err) => {
    console.error("Failed to update recent files menu:", err);
  });
}

function recordRecentFile(path: string) {
  if (
    !path ||
    path.startsWith("untitled://") ||
    path.startsWith("browser://")
  ) {
    return;
  }
  const next = [path, ...recentFiles.value.filter((p) => p !== path)].slice(
    0,
    10,
  );
  recentFiles.value = next;
  try {
    localStorage.setItem("zentauri-recent-files", JSON.stringify(next));
  } catch {}
  syncRecentFilesMenu();
}

function clearRecentFiles() {
  recentFiles.value = [];
  try {
    localStorage.removeItem("zentauri-recent-files");
  } catch {}
  syncRecentFilesMenu();
}

async function handleOpenFile() {
  if (!isTauri) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".md,.markdown,.txt";
    input.onchange = async (e: Event) => {
      const target = e.target as HTMLInputElement;
      if (target.files?.[0]) {
        const file = target.files[0];
        const text = await file.text();
        openTab(file.name, `browser://${file.name}`, text);
        showExplorerView();
      }
    };
    input.click();
    return;
  }

  try {
    const selected = await open({
      multiple: false,
      filters: [
        {
          name: "Markdown & Documents",
          extensions: ["md", "markdown", "docx", "odt", "rtf", "epub", "pdf"],
        },
        { name: "Markdown", extensions: ["md", "markdown"] },
        {
          name: "Word & Office Documents",
          extensions: ["docx", "odt", "rtf"],
        },
        { name: "All Files", extensions: ["*"] },
      ],
    });

    if (selected && typeof selected === "string") {
      await loadFile(selected);
    }
  } catch (err) {
    console.error("Failed to open file via Tauri dialog:", err);
  }
}

async function handleOpenFolder() {
  if (!isTauri) {
    // Try HTML5 Directory Picker API or Fallback
    if ("showDirectoryPicker" in window) {
      try {
        const dirHandle = await (window as any).showDirectoryPicker();
        addWorkspaceFolder(dirHandle.name);
        showExplorerView();
        return;
      } catch (err) {
        // User cancelled or not supported
      }
    }

    const promptPath = window.prompt(
      "Geben Sie einen Workspace-Pfad oder Namen ein:",
      workspaceRoots.value[0] || "Zentauri-Workspace",
    );
    if (promptPath) {
      addWorkspaceFolder(promptPath);
      showExplorerView();
    }
    return;
  }

  try {
    const selected = await open({
      directory: true,
      multiple: false,
    });

    if (selected && typeof selected === "string") {
      addWorkspaceFolder(selected);
      showExplorerView();
    }
  } catch (err) {
    console.error("Failed to open folder via Tauri dialog:", err);
  }
}

async function loadFile(path: string) {
  const ext = path.split(".").pop()?.toLowerCase();
  const filename = path.split(/[/\\]/).pop() || "";

  // In Mode 3 (Vergleich & QA), route Markdown files directly into the comparison slots
  if (workMode.value === "pdf-qa" && (ext === "md" || ext === "markdown")) {
    showExplorerView();
    nextTick(() => {
      pdfDualViewerRef.value?.loadDocumentFromExternal(path);
    });
    return;
  }

  // Auto-route PDF files directly into Mode 2 (Scan) or Mode 3 (Dual QA)
  if (ext === "pdf") {
    recordRecentFile(path);
    if (workMode.value === "synoptic") {
      synopticViewRef.value?.loadScanPdf(path);
      return;
    }
    setWorkMode("pdf-qa");
    showExplorerView();
    nextTick(() => {
      pdfDualViewerRef.value?.loadDocumentFromExternal(path);
    });
    return;
  }

  // Auto-route Master-JSON files directly into Mode 2 (Synoptic Edition)
  if (
    ext === "json" &&
    (filename.toLowerCase() === "book.json" ||
      filename.toLowerCase().endsWith("_master.json"))
  ) {
    recordRecentFile(path);
    setWorkMode("synoptic");
    nextTick(() => {
      synopticViewRef.value?.loadMasterJsonFile(path);
    });
    return;
  }

  const existingIndex = tabs.value.findIndex(
    (t) => t.path === path || t.id === path,
  );
  if (existingIndex >= 0) {
    recordRecentFile(path);
    if (workMode.value !== "markdown") {
      setWorkMode("markdown");
    }
    selectTab(existingIndex);
    showExplorerView();
    return;
  }

  if (path.startsWith("untitled://")) {
    return;
  }

  // Ingest Office & rich text formats into Markdown via native Docling pipeline
  const INGEST_FORMATS = ["docx", "rtf", "epub", "pptx", "xlsx", "odt"];
  if (ext && INGEST_FORMATS.includes(ext)) {
    const extUpper = ext.toUpperCase();
    const noticeMessage = `Die Datei "${filename}" (${extUpper}) wird in reines Markdown gewandelt.

Wichtige Hinweise zum Import:
• Das Dokument wird in Markdown überführt; gewisse Layoutdetails (z. B. komplexe Spaltensätze, Rahmen, absolute Positionierungen) können nicht 1:1 abgebildet werden.
• Das Dokument kann in Zentauri ausschließlich im Markdown-Format (.md) gespeichert werden.
• Ihre Originaldatei bleibt auf der Festplatte unverändert erhalten.

Möchten Sie das Dokument jetzt als Markdown importieren?`;

    let proceed = true;
    if (isTauri) {
      try {
        proceed = await confirm(noticeMessage, {
          title: `${extUpper}-Dokument importieren`,
          kind: "info",
          okLabel: "In Markdown importieren",
          cancelLabel: "Abbrechen",
        });
      } catch {
        proceed = window.confirm(noticeMessage);
      }
    } else {
      proceed = window.confirm(noticeMessage);
    }

    if (!proceed) {
      return;
    }

    try {
      const markdown = await invoke<string>("ingest_document", { path });
      const mdFilename = `${filename.replace(/\.[^.]+$/, "")}.md`;
      const targetMdPath = path.replace(/\.[^.]+$/, ".md");
      if (workMode.value !== "markdown") {
        setWorkMode("markdown");
      }
      openTab(mdFilename, targetMdPath, markdown);
      if (activeTabIndex.value >= 0 && tabs.value[activeTabIndex.value]) {
        tabs.value[activeTabIndex.value].isDirty = true;
      }
      showExplorerView();
      focusEditor();
      return;
    } catch (err) {
      console.error("Failed to ingest document via Docling:", err);
      if (isTauri) {
        await message(`Fehler beim Konvertieren von "${filename}":\n${err}`, {
          title: "Import fehlgeschlagen",
          kind: "error",
        });
      }
      return;
    }
  }

  try {
    const text = await readTextFile(path);
    const title = path.split(/[/\\]/).pop() || "Unknown";
    if (workMode.value !== "markdown") {
      setWorkMode("markdown");
    }
    openTab(title, path, text);
    recordRecentFile(path);
    showExplorerView();
    focusEditor();
  } catch (err) {
    console.error("Failed to load file", err);
  }
}

function handleFileRenamed(payload: { oldPath: string; newPath: string }) {
  const newTitle = payload.newPath.split(/[/\\]/).pop() || "Untitled";
  let modified = false;
  for (const tab of tabs.value) {
    if (tab.path === payload.oldPath) {
      tab.path = payload.newPath;
      tab.title = newTitle;
      modified = true;
    }
  }
  if (modified) {
    saveTabsState();
  }
}

function handleFileDeleted(payload: { path: string }) {
  let modified = false;
  for (const tab of tabs.value) {
    if (tab.path === payload.path) {
      // Detach from deleted file path so content stays safe in editor as an unsaved untitled buffer
      tab.path = `untitled://${Date.now()}`;
      tab.title = "Untitled.md";
      tab.isDirty = true;
      modified = true;
    }
  }
  if (modified) {
    saveTabsState();
  }
}

async function handleNewFile() {
  if (workspaceRoot.value && fileTreeRef.value) {
    showExplorerView();
    nextTick(() => {
      fileTreeRef.value?.triggerNewRootFile();
    });
  } else {
    openTab("Untitled Document", `untitled://${Date.now()}`, "");
  }
}

async function handleNewFolder() {
  if (workspaceRoot.value && fileTreeRef.value) {
    showExplorerView();
    nextTick(() => {
      fileTreeRef.value?.triggerNewRootFolder();
    });
  }
}

async function duplicateFile(sourcePath: string) {
  if (!sourcePath) return;

  const matchingTab = tabs.value.find((t) => t.path === sourcePath);
  if (matchingTab?.isDirty) {
    await saveTabToFile(matchingTab, true);
  }

  if (isTauri) {
    try {
      const newPath = await invoke<string>("duplicate_file_item", {
        sourcePath,
      });
      if (typeof fileTreeRef.value?.triggerWorkspaceRefresh === "function") {
        fileTreeRef.value.triggerWorkspaceRefresh();
      }
      if (newPath) {
        await loadFile(newPath);
      }
    } catch (err) {
      console.error("Failed to duplicate file:", err);
      await message(`Failed to duplicate file: ${err}`, {
        title: "Duplicate File",
        kind: "error",
      });
    }
  }
}

async function handleDuplicateActiveFile() {
  const tab = tabs.value[activeTabIndex.value];
  if (!tab || tab.isWeb || !tab.path || tab.path.startsWith("untitled://"))
    return;
  await duplicateFile(tab.path);
}

function toggleAutoSave() {
  autoSaveEnabled.value = !autoSaveEnabled.value;
  try {
    const raw = localStorage.getItem("zentauri-settings");
    const parsed = raw ? JSON.parse(raw) : {};
    parsed.autoSave = autoSaveEnabled.value;
    localStorage.setItem("zentauri-settings", JSON.stringify(parsed));
  } catch {}
  const tab = tabs.value[activeTabIndex.value];
  if (
    autoSaveEnabled.value &&
    tab?.isDirty &&
    tab.path &&
    !tab.path.startsWith("untitled://") &&
    !tab.path.startsWith("browser://")
  ) {
    forceSave(false);
  }
}

function handleSettingsUpdate(settings: any) {
  if (settings.theme !== undefined) {
    currentTheme.value = settings.theme;
    isDark.value = isDarkTheme(settings.theme);
  }
  if (settings.autoSave !== undefined)
    autoSaveEnabled.value = settings.autoSave;
  if (settings.vimMode !== undefined) vimMode.value = settings.vimMode;
  if (settings.pdfPaper !== undefined) pdfPaper.value = settings.pdfPaper;
  if (settings.lineWrapping !== undefined)
    lineWrapping.value = Boolean(settings.lineWrapping);
  if (settings.sanskritCompose !== undefined)
    sanskritCompose.value = Boolean(settings.sanskritCompose);
  if (settings.syncMode !== undefined) {
    syncMode.value = settings.syncMode;
  } else if (settings.syncScroll !== undefined) {
    syncMode.value = settings.syncScroll
      ? syncMode.value === "off"
        ? "header"
        : syncMode.value
      : "off";
  }
  if (settings.showCheatsheet !== undefined)
    showCheatsheet.value = settings.showCheatsheet;
}

function handleSettingsClose() {
  showSettings.value = false;
}

function handleCheckUpdatesFromSettings() {
  showSettings.value = false;
  updateNotificationRef.value?.openCheck(true);
}

function handleInsertFromCheatsheet(text: string) {
  if (editorRef.value) {
    editorRef.value.insertText(`${text}\n`);
  }
}

function handleInsertSnippet(item: SyntaxItem) {
  if (editorRef.value) {
    editorRef.value.wrapSelection(item.before, item.after);
  }
}

function handleJumpToLine(lineNum: number) {
  if (editorRef.value) {
    editorRef.value.jumpToLine(lineNum);
  }
}

function handlePrint() {
  window.print();
}

async function exportPdfToPath(
  tab: (typeof tabs.value)[number],
  destPath: string,
) {
  isSaving.value = true;
  try {
    const baseDir =
      tab.path && !tab.path.startsWith("untitled://")
        ? tab.path.substring(
            0,
            Math.max(tab.path.lastIndexOf("/"), tab.path.lastIndexOf("\\")),
          )
        : undefined;
    const typstMarkup = convertMarkdownToTypst(tab.content, {
      paper: pdfPaper.value,
      baseDir,
    });
    await invoke("export_pdf", { typstMarkup, destinationPath: destPath });
    const tabKey = tab.path || tab.id;
    lastExportByTab.value[tabKey] = { format: "pdf", path: destPath };
    if (pdfExportTimer) clearTimeout(pdfExportTimer);
    isPdfExported.value = true;
    pdfExportTimer = setTimeout(() => {
      isPdfExported.value = false;
      pdfExportTimer = null;
    }, 2500);
  } finally {
    isSaving.value = false;
  }
}

async function exportHtmlToPath(
  tab: (typeof tabs.value)[number],
  destPath: string,
) {
  isSaving.value = true;
  try {
    const isDark =
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark");
    const htmlContent = generateStandaloneHtml(tab.content, {
      title: tab.title.replace(/\.md$/i, ""),
      theme: isDark ? "dark" : "light",
    });
    await saveFileAtomic(destPath, htmlContent);
    const tabKey = tab.path || tab.id;
    lastExportByTab.value[tabKey] = { format: "html", path: destPath };
    if (htmlExportTimer) clearTimeout(htmlExportTimer);
    isHtmlExported.value = true;
    htmlExportTimer = setTimeout(() => {
      isHtmlExported.value = false;
      htmlExportTimer = null;
    }, 2500);
  } finally {
    isSaving.value = false;
  }
}

async function handleExportPdf() {
  const tab = tabs.value[activeTabIndex.value];
  if (!tab || tab.isWeb) return;

  try {
    const destPath = await save({
      filters: [{ name: "PDF Document", extensions: ["pdf"] }],
      defaultPath: tab.title.replace(/\.md$/i, ".pdf"),
    });

    if (destPath) {
      await exportPdfToPath(tab, destPath);
    }
  } catch (err) {
    console.error("Export PDF failed:", err);
    alert(`Failed to export PDF: ${err}`);
  }
}

async function handleExportHtml() {
  const tab = tabs.value[activeTabIndex.value];
  if (!tab || tab.isWeb) return;

  try {
    const destPath = await save({
      filters: [{ name: "HTML Document", extensions: ["html", "htm"] }],
      defaultPath: tab.title.replace(/\.md$/i, ".html"),
    });

    if (destPath) {
      await exportHtmlToPath(tab, destPath);
    }
  } catch (err) {
    console.error("Export HTML failed:", err);
    alert(`Failed to export HTML: ${err}`);
  }
}

async function handleExportAgain() {
  const tab = tabs.value[activeTabIndex.value];
  if (!tab || tab.isWeb) return;

  const tabExport = lastExportByTab.value[tab.path || tab.id];
  if (!tabExport) {
    await handleExportPdf();
    return;
  }

  try {
    if (tabExport.format === "pdf") {
      await exportPdfToPath(tab, tabExport.path);
    } else {
      await exportHtmlToPath(tab, tabExport.path);
    }
  } catch (err) {
    console.error("Export Again failed:", err);
    alert(`Failed to re-export: ${err}`);
  }
}

async function handleCopyHtml() {
  const tab = tabs.value[activeTabIndex.value];
  if (!tab || tab.isWeb) return;

  try {
    const rendered = renderMarkdown(tab.content);
    const success = await copyHtmlToClipboard(rendered);
    if (success) {
      if (htmlCopyTimer) clearTimeout(htmlCopyTimer);
      isHtmlCopied.value = true;
      htmlCopyTimer = setTimeout(() => {
        isHtmlCopied.value = false;
        htmlCopyTimer = null;
      }, 2500);
    }
  } catch (err) {
    console.error("Copy HTML failed:", err);
  }
}
</script>

<template>
  <main class="flex flex-col h-screen w-screen overflow-hidden bg-app-bg text-app-text print:h-auto print:w-auto print:overflow-visible print:bg-white print:text-black">
    <Settings class="print:hidden" :isOpen="showSettings" @close="handleSettingsClose" @update="handleSettingsUpdate" @check-updates="handleCheckUpdatesFromSettings" />
    <HelpSystem class="print:hidden" :isOpen="showHelpSystem" @close="showHelpSystem = false" @open-url="openExternalUrl" @open-demo="handleOpenDemo" />
    <UpdateNotification ref="updateNotificationRef" class="print:hidden" />
    
    <!-- Toolbar -->
    <header
      class="flex-none flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-2 sm:px-4 py-1.5 sm:py-2 border-b border-app-border bg-app-bg-secondary select-none print:hidden relative z-30 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-2"
      data-tauri-drag-region
    >
      <!-- 3-Work-Modes Switcher (Modus 1, 2, 3) -->
      <div class="flex items-center bg-app-bg p-0.5 rounded-lg border border-app-border shadow-xs z-10 relative shrink-0 lg:justify-self-start">
        <!-- Modus 1: Authoring -->
        <button
          @click="setWorkMode('markdown')"
          class="h-7 px-2.5 flex items-center gap-1.5 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap"
          :class="workMode === 'markdown' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold shadow-xs ring-1 ring-amber-500/30' : 'text-app-text-secondary hover:text-app-text hover:bg-app-bg-hover font-medium'"
          title="Modus 1: Markdown Authoring (Cmd/Ctrl+1)"
          aria-label="Modus 1: Markdown Authoring"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
          <span class="hidden sm:inline">Authoring</span>
        </button>

        <!-- Modus 2: Synopse -->
        <button
          @click="setWorkMode('synoptic')"
          class="h-7 px-2.5 flex items-center gap-1.5 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap"
          :class="workMode === 'synoptic' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold shadow-xs ring-1 ring-amber-500/30' : 'text-app-text-secondary hover:text-app-text hover:bg-app-bg-hover font-medium'"
          title="Modus 2: Synoptische Edition & Master-JSON (Cmd/Ctrl+2)"
          aria-label="Modus 2: Synoptische Edition"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
            <line x1="12" y1="6" x2="16" y2="6"/>
            <line x1="12" y1="10" x2="16" y2="10"/>
            <line x1="12" y1="14" x2="16" y2="14"/>
          </svg>
          <span class="hidden sm:inline">Synopse</span>
        </button>

        <!-- Modus 3: Vergleich & QA -->
        <button
          @click="setWorkMode('pdf-qa')"
          class="h-7 px-2.5 flex items-center gap-1.5 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap"
          :class="workMode === 'pdf-qa' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold shadow-xs ring-1 ring-amber-500/30' : 'text-app-text-secondary hover:text-app-text hover:bg-app-bg-hover font-medium'"
          title="Modus 3: Dokumenten-Vergleich & QA (Cmd/Ctrl+3)"
          aria-label="Dual PDF QA Mode"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="9" y1="13" x2="15" y2="13"/>
            <line x1="9" y1="17" x2="15" y2="17"/>
          </svg>
          <span class="hidden sm:inline">Vergleich</span>
        </button>
      </div>

      <!-- Auto-Save, Auto-Repair & Export Status (wraps cleanly below on narrow/iPhone screens, dead-center on desktop) -->
      <div class="order-3 w-full text-center text-sm flex items-center justify-center pt-1 border-t border-app-border/50 lg:order-none lg:w-auto lg:pt-0 lg:border-t-0 lg:justify-self-center">
        <div class="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <div class="inline-flex items-center gap-1.5 text-app-text-secondary font-medium">
            <button
              id="header-autosave-switch"
              type="button"
              role="switch"
              :aria-checked="autoSaveEnabled"
              aria-label="Toggle Auto-Save"
              :title="autoSaveEnabled ? 'Auto-Save: On (Click to disable)' : 'Auto-Save: Off (Click to enable)'"
              @click="toggleAutoSave"
              class="relative inline-flex h-4 w-7 flex-none items-center rounded-full p-0.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
              :class="autoSaveEnabled ? 'bg-amber-600 dark:bg-amber-500' : 'bg-app-border'"
            >
              <span
                class="inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform"
                :class="autoSaveEnabled ? 'translate-x-3' : 'translate-x-0'"
              ></span>
            </button>
            <label for="header-autosave-switch" class="text-xs tracking-tight cursor-pointer">AutoSave</label>
          </div>
          <span class="h-3.5 w-px bg-app-border" aria-hidden="true"></span>
          <div class="inline-flex items-center gap-2" :class="saveStatus.textClass || 'text-app-text-secondary font-medium'">
            <span class="inline-block rounded-full shadow-xs" :class="saveStatus.dotClass" :title="saveStatus.title"></span>
            <span class="tracking-tight">{{ saveStatus.text }}</span>
          </div>
        </div>
      </div>

      <!-- Unified View Mode & Representation Action Toolbar -->
      <div class="flex items-center flex-wrap gap-0.5 bg-app-bg p-1 rounded-md border border-app-border shadow-xs z-10 relative ml-auto lg:ml-0 lg:justify-self-end">

        <!-- Group 1: Split Preview Toggle when in Markdown Authoring Mode -->
        <div v-if="workMode === 'markdown'" class="flex items-center">
          <!-- Split Mode Toggle Button -->
          <div class="relative group/tooltip inline-flex items-center">
            <button 
              @click="setViewMode(viewMode === 'split' ? 'source' : 'split')" 
              class="w-7 h-7 flex items-center justify-center rounded transition-colors cursor-pointer bg-app-bg"
              :class="viewMode === 'split' ? 'text-amber-600 dark:text-amber-400 font-semibold shadow-xs ring-1 ring-amber-500/30' : 'text-app-text-secondary hover:text-app-text hover:bg-app-bg-hover'"
              aria-label="Split Mode"
              :aria-pressed="viewMode === 'split'"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect width="18" height="18" x="3" y="3" rx="2"/>
                <path d="M12 3v18"/>
              </svg>
            </button>

            <!-- Balloon Tooltip -->
            <div class="pointer-events-none absolute top-full mt-2 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 translate-y-1 group-hover/tooltip:translate-y-0 transition-all duration-150 delay-0 group-hover/tooltip:delay-150 z-50 flex flex-col items-center whitespace-nowrap">
              <div class="w-2 h-2 -mb-1 rotate-45 bg-[#18181b] dark:bg-[#0f1e35] border-t border-l border-slate-700/60 dark:border-slate-600/60"></div>
              <div class="px-2 py-1 text-[11px] font-medium rounded shadow-xl bg-[#18181b] text-slate-100 dark:bg-[#0f1e35] dark:text-[#e8e0d3] border border-slate-700/60 dark:border-slate-600/60 leading-tight">
                {{ viewMode === 'split' ? 'Split Mode (Active — Click for Source Only)' : 'Source Only (Click for Split Mode)' }}
              </div>
            </div>
          </div>
        </div>

        <!-- Mode Indicator / Info Pill when in Synoptic or PDF-QA Mode -->
        <div v-else-if="workMode === 'synoptic'" class="px-2 py-0.5 text-xs font-mono font-medium text-amber-700 dark:text-amber-400 flex items-center gap-1.5 whitespace-nowrap">
          <span class="sm:hidden">M2</span>
          <span class="hidden sm:inline">Modus 2: Synoptic Edition</span>
        </div>
        <div v-else-if="workMode === 'pdf-qa'" class="px-2 py-0.5 text-xs font-mono font-medium text-amber-700 dark:text-amber-400 flex items-center gap-1.5 whitespace-nowrap">
          <span class="sm:hidden">M3</span>
          <span class="hidden sm:inline">Modus 3: Vergleich & QA</span>
        </div>

        <!-- Distinct Group Separator 1 -->
        <div v-if="viewMode === 'split'" class="w-px h-4 bg-app-border mx-1.5 shrink-0 self-center"></div>

        <!-- Group 2: Document Flow & Scroll Sync (visible in Split mode) -->
        <div v-if="viewMode === 'split'" class="flex items-center gap-0.5">
          <!-- Sync Scroll Mode Button -->
          <div class="relative group/tooltip inline-flex items-center">
            <button
              @click="cycleSyncMode"
              class="h-7 px-1.5 flex items-center justify-center gap-1 rounded transition-colors cursor-pointer bg-app-bg"
              :class="syncMode !== 'off' ? 'text-amber-600 dark:text-amber-400 font-semibold shadow-xs ring-1 ring-amber-500/30' : 'text-app-text-secondary hover:text-app-text hover:bg-app-bg-hover font-medium'"
              :aria-label="`Scroll Synchronization: ${syncMode === 'header' ? 'Header Matching' : syncMode === 'percentage' ? 'Percentage' : 'Off'}`"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
              </svg>
              <span class="text-[10px] font-mono font-bold leading-none uppercase">
                {{ syncMode === 'header' ? 'H' : syncMode === 'percentage' ? '%' : 'Off' }}
              </span>
            </button>

            <!-- Balloon Tooltip -->
            <div class="pointer-events-none absolute top-full mt-2 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 translate-y-1 group-hover/tooltip:translate-y-0 transition-all duration-150 delay-0 group-hover/tooltip:delay-150 z-50 flex flex-col items-center whitespace-nowrap">
              <div class="w-2 h-2 -mb-1 rotate-45 bg-[#18181b] dark:bg-[#0f1e35] border-t border-l border-slate-700/60 dark:border-slate-600/60"></div>
              <div class="px-2 py-1 text-[11px] font-medium rounded shadow-xl bg-[#18181b] text-slate-100 dark:bg-[#0f1e35] dark:text-[#e8e0d3] border border-slate-700/60 dark:border-slate-600/60 leading-tight">
                {{ syncMode === 'header' ? 'Sync: Header Matching' : syncMode === 'percentage' ? 'Sync: Percentage' : 'Sync: Disabled' }} (Click to toggle)
              </div>
            </div>
          </div>
        </div>

        <!-- Distinct Group Separator 2 -->
        <div class="w-px h-4 bg-app-border mx-1.5 shrink-0 self-center"></div>

        <!-- Group 3: Tools & Preferences (Vim | Theme) -->
        <div class="flex items-center gap-0.5">
          <!-- Vim Mode Toggle Button -->
          <div class="relative group/tooltip inline-flex items-center">
            <button
              @click="toggleVimMode"
              class="w-7 h-7 flex items-center justify-center rounded transition-colors cursor-pointer bg-app-bg"
              :class="vimMode ? 'text-amber-600 dark:text-amber-400 font-bold shadow-xs ring-1 ring-amber-500/30' : 'text-app-text-secondary hover:text-app-text hover:bg-app-bg-hover font-semibold'"
              :aria-label="vimMode ? 'Vim Mode: Active' : 'Vim Mode: Inactive'"
            >
              <span class="font-mono font-bold text-xs select-none leading-none">V</span>
            </button>

            <!-- Balloon Tooltip -->
            <div class="pointer-events-none absolute top-full mt-2 right-0 opacity-0 group-hover/tooltip:opacity-100 translate-y-1 group-hover/tooltip:translate-y-0 transition-all duration-150 delay-0 group-hover/tooltip:delay-150 z-50 flex flex-col items-end whitespace-nowrap">
              <div class="w-2 h-2 -mb-1 mr-2.5 rotate-45 bg-[#18181b] dark:bg-[#0f1e35] border-t border-l border-slate-700/60 dark:border-slate-600/60"></div>
              <div class="px-2 py-1 text-[11px] font-medium rounded shadow-xl bg-[#18181b] text-slate-100 dark:bg-[#0f1e35] dark:text-[#e8e0d3] border border-slate-700/60 dark:border-slate-600/60 leading-tight">
                {{ vimMode ? 'Vim Mode: Active' : 'Vim Mode: Inactive' }}
              </div>
            </div>
          </div>

          <!-- Dark / Light Theme Toggle Button -->
          <div class="relative group/tooltip inline-flex items-center">
            <button
              @click="toggleTheme"
              class="w-7 h-7 flex items-center justify-center rounded transition-colors cursor-pointer bg-app-bg text-app-text-secondary hover:text-amber-600 dark:hover:text-amber-400 hover:bg-app-bg-hover active:scale-95"
              :aria-label="isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'"
            >
              <!-- Sun icon when isDark is true -->
              <svg v-if="isDark" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-amber-400">
                <circle cx="12" cy="12" r="4"/>
                <path d="M12 2v2"/>
                <path d="M12 20v2"/>
                <path d="m4.93 4.93 1.41 1.41"/>
                <path d="m17.66 17.66 1.41 1.41"/>
                <path d="M2 12h2"/>
                <path d="M20 12h2"/>
                <path d="m6.34 17.66-1.41 1.41"/>
                <path d="m19.07 4.93-1.41 1.41"/>
              </svg>
              <!-- Moon icon when isDark is false -->
              <svg v-else xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-slate-600 dark:text-slate-300">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>
              </svg>
            </button>

            <!-- Balloon Tooltip -->
            <div class="pointer-events-none absolute top-full mt-2 right-0 opacity-0 group-hover/tooltip:opacity-100 translate-y-1 group-hover/tooltip:translate-y-0 transition-all duration-150 delay-0 group-hover/tooltip:delay-150 z-50 flex flex-col items-end whitespace-nowrap">
              <div class="w-2 h-2 -mb-1 mr-2.5 rotate-45 bg-[#18181b] dark:bg-[#0f1e35] border-t border-l border-slate-700/60 dark:border-slate-600/60"></div>
              <div class="px-2 py-1 text-[11px] font-medium rounded shadow-xl bg-[#18181b] text-slate-100 dark:bg-[#0f1e35] dark:text-[#e8e0d3] border border-slate-700/60 dark:border-slate-600/60 leading-tight">
                {{ isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode' }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>

    <!-- Workspace -->
    <div class="flex-1 flex overflow-hidden print:block print:overflow-visible print:h-auto">
      <!-- Activity Bar -->
      <ActivityBar 
        :activeView="activeActivityView"
        :workMode="workMode"
        @toggle-view="handleActivityToggle"
        @action="handleActivityAction"
      />

      <!-- File Tree Sidebar -->
      <div 
        v-show="showExplorer" 
        class="flex-none border-r border-app-border print:hidden h-full overflow-hidden max-w-[480px] min-w-[160px]"
        :style="{ width: sidebarWidth + 'px' }"
      >
        <FileTree 
          ref="fileTreeRef"
          :rootPath="workspaceRoot" 
          :rootPaths="workspaceRoots"
          :activePath="tabs[activeTabIndex]?.path" 
          :openTabs="tabs"
          :openPdfs="openPdfList"
          :synopticState="synopticState"
          :workMode="workMode"
          @select="loadFile" 
          @select-pdf="handleSelectOpenPdf"
          @close-pdf="handleCloseOpenPdf"
          @open-pdf-slot="handleOpenPdfSlot"
          @select-synoptic-json="handleSelectSynopticJson"
          @select-synoptic-scan="handleSelectSynopticScan"
          @open-folder="handleOpenFolder"
          @open-file="handleOpenFile"
          @remove-folder="removeWorkspaceFolder"
          @close-tab="closeTab"
          @save-all="handleSaveAll"
          @file-renamed="handleFileRenamed"
          @file-deleted="handleFileDeleted"
        />
      </div>

      <!-- Cheatsheet Sidebar -->
      <div 
        v-show="showCheatsheet" 
        class="flex-none border-r border-app-border print:hidden h-full max-w-[480px] min-w-[160px]"
        :style="{ width: sidebarWidth + 'px' }"
      >
        <Cheatsheet @insertSnippet="handleInsertSnippet" @insert="handleInsertFromCheatsheet" class="h-full" />
      </div>

      <!-- Search Sidebar -->
      <div 
        v-show="showSearch" 
        class="flex-none border-r border-app-border print:hidden h-full max-w-[480px] min-w-[160px]"
        :style="{ width: sidebarWidth + 'px' }"
      >
        <SearchPanel 
          :fileContent="tabs[activeTabIndex]?.content || ''" 
          @jump-to-line="handleJumpToLine" 
          class="h-full" 
        />
      </div>

      <!-- Outline Sidebar -->
      <div 
        v-show="showOutline && workMode === 'markdown'" 
        class="flex-none border-r border-app-border print:hidden h-full max-w-[480px] min-w-[160px]"
        :style="{ width: sidebarWidth + 'px' }"
      >
        <OutlinePanel 
          :fileContent="tabs[activeTabIndex]?.content || ''" 
          @jump-to-line="handleJumpToLine" 
          class="h-full" 
        />
      </div>

      <!-- Resizable Boundary Handle -->
      <div
        v-if="showExplorer || showCheatsheet || showSearch || (showOutline && workMode === 'markdown')"
        @mousedown="startSidebarResize"
        @dblclick="sidebarWidth = 256"
        class="w-1.5 -ml-1.5 flex-none bg-transparent hover:bg-amber-500/50 active:bg-amber-600 cursor-col-resize select-none transition-colors h-full z-30"
        title="Drag to resize sidebar (Double-click to reset)"
      ></div>

      <!-- Main Workspace Area -->
      <div class="flex-1 flex flex-col min-w-0 bg-app-bg relative print:block print:overflow-visible print:h-auto">
        <!-- Mode-Specific Contextual Tab Bar -->
        <div data-testid="mode-tab-bar" class="flex-none flex items-center overflow-x-auto border-b border-app-border bg-app-bg-secondary print:hidden">
          <!-- MODE 1: MARKDOWN AUTHORING TABS -->
          <template v-if="workMode === 'markdown'">
            <div 
              v-for="(tab, index) in tabs" 
              :key="tab.id"
              @click="selectTab(index)"
              @contextmenu="handleTabContextMenu(index, $event)"
              class="flex items-center gap-2 px-4 py-2 text-sm cursor-pointer border-r border-app-border transition-colors whitespace-nowrap"
              :class="[
                activeTabIndex === index 
                  ? 'bg-app-bg text-app-text font-semibold border-t-2 border-t-amber-600 dark:border-t-amber-500 tab-item-active shadow-xs' 
                  : 'bg-app-bg-secondary text-app-text-secondary hover:text-app-text hover:bg-app-bg border-t-2 border-t-transparent font-medium'
              ]"
            >
              <span class="tracking-tight">{{ tab.title }}</span>
              <span 
                v-if="tab.isDirty" 
                class="w-2 h-2 rounded-full bg-amber-600 dark:bg-amber-400 shrink-0 shadow-xs ring-1 ring-amber-500/30" 
                title="Unsaved changes"
              ></span>
              <button 
                @click="closeTab(index, $event)" 
                class="w-5 h-5 flex items-center justify-center rounded-sm hover:bg-app-border text-app-text-secondary hover:text-app-text transition-colors text-base leading-none"
              >
                ×
              </button>
            </div>
            <!-- Quick New Markdown Tab Button -->
            <button
              @click="handleNewMarkdownTab"
              class="px-3 py-2 text-app-text-secondary hover:text-app-text hover:bg-app-bg transition-colors cursor-pointer text-sm font-semibold flex items-center gap-1 border-r border-app-border"
              title="Neue Notiz / Datei (Cmd/Ctrl+N)"
            >
              +
            </button>
          </template>

          <!-- MODE 2: SYNOPTIC EDITION & MASTER-JSON TABS -->
          <template v-else-if="workMode === 'synoptic'">
            <!-- Tab 1: Master-JSON Korpus -->
            <div
              class="flex items-center gap-2 px-4 py-2 text-sm cursor-pointer border-r border-app-border bg-app-bg text-app-text font-semibold border-t-2 border-t-amber-600 dark:border-t-amber-500 shadow-xs whitespace-nowrap"
              :title="synopticState.jsonPath || 'book.json'"
            >
              <span class="font-mono text-xs text-amber-700 dark:text-amber-400 font-bold">{ }</span>
              <span class="tracking-tight">
                {{ synopticState.jsonPath ? synopticState.jsonPath.split(/[/\\]/).pop() : (synopticState.jsonTitle || 'book.json') }}
              </span>
              <span
                v-if="synopticState.isDirty"
                class="w-2 h-2 rounded-full bg-amber-600 dark:bg-amber-400 shrink-0 shadow-xs ring-1 ring-amber-500/30"
                title="Ungespeicherte Änderungen im Korpus"
              ></span>
            </div>

            <!-- Tab 2: Scan-Quelle PDF -->
            <div
              class="flex items-center gap-2 px-4 py-2 text-sm cursor-pointer border-r border-app-border transition-colors whitespace-nowrap"
              :class="[
                synopticState.scanPath
                  ? 'bg-app-bg text-app-text font-semibold border-t-2 border-t-amber-600/70 shadow-xs'
                  : 'bg-app-bg-secondary text-app-text-secondary hover:text-app-text hover:bg-app-bg border-t-2 border-t-transparent font-medium'
              ]"
              @click="!synopticState.scanPath ? synopticViewRef?.pickScanPdf() : null"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-amber-600 dark:text-amber-400 shrink-0">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
              </svg>
              <span class="tracking-tight">
                {{ synopticState.scanFileName ? `${synopticState.scanFileName} (S. ${synopticState.scanCurrentPage}/${synopticState.scanTotalPages})` : '+ Scan-PDF zuordnen...' }}
              </span>
              <button
                v-if="synopticState.scanPath"
                @click.stop="synopticViewRef?.unloadScanPdf()"
                class="w-5 h-5 flex items-center justify-center rounded-sm hover:bg-app-border text-app-text-secondary hover:text-app-text transition-colors text-base leading-none"
                title="Scan-PDF trennen"
              >
                ×
              </button>
            </div>

            <!-- Quick Action: Open Another JSON -->
            <button
              @click="synopticViewRef?.pickAndOpenMasterJson()"
              class="px-3 py-2 text-xs font-semibold text-app-text-secondary hover:text-app-text hover:bg-app-bg transition-colors cursor-pointer border-r border-app-border flex items-center gap-1.5"
              title="Anderes Master-JSON (*.json) öffnen"
            >
              <span>+ JSON öffnen...</span>
            </button>
          </template>

          <!-- MODE 3: DOKUMENTEN-VERGLEICH & QA TABS -->
          <template v-else-if="workMode === 'pdf-qa'">
            <!-- Tab 1: Left Document (Referenz) -->
            <div
              class="flex items-center gap-2 px-4 py-2 text-sm cursor-pointer border-r border-app-border transition-colors whitespace-nowrap"
              :class="[
                leftPdfDoc
                  ? 'bg-app-bg text-app-text font-semibold border-t-2 border-t-amber-600 dark:border-t-amber-500 shadow-xs'
                  : 'bg-app-bg-secondary text-app-text-secondary hover:text-app-text hover:bg-app-bg border-t-2 border-t-transparent font-medium'
              ]"
              @click="!leftPdfDoc ? pdfDualViewerRef?.pickDocument('left') : null"
            >
              <span class="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-600/30">
                Links{{ leftPdfDoc?.kind === 'markdown' ? ' · MD' : leftPdfDoc ? ' · PDF' : '' }}
              </span>
              <span class="tracking-tight">
                {{ leftPdfDoc ? (leftPdfDoc.kind === 'markdown' ? leftPdfDoc.name : `${leftPdfDoc.name} (${leftPdfDoc.pageCount} S.)`) : '+ Referenz-Dokument (Links) öffnen...' }}
              </span>
              <button
                v-if="leftPdfDoc"
                @click.stop="handleCloseOpenPdf('left')"
                class="w-5 h-5 flex items-center justify-center rounded-sm hover:bg-app-border text-app-text-secondary hover:text-app-text transition-colors text-base leading-none"
                title="Linkes Dokument schließen"
              >
                ×
              </button>
            </div>

            <!-- Tab 2: Right Document (Vergleich) -->
            <div
              class="flex items-center gap-2 px-4 py-2 text-sm cursor-pointer border-r border-app-border transition-colors whitespace-nowrap"
              :class="[
                rightPdfDoc
                  ? 'bg-app-bg text-app-text font-semibold border-t-2 border-t-amber-600 dark:border-t-amber-500 shadow-xs'
                  : 'bg-app-bg-secondary text-app-text-secondary hover:text-app-text hover:bg-app-bg border-t-2 border-t-transparent font-medium'
              ]"
              @click="!rightPdfDoc ? pdfDualViewerRef?.pickDocument('right') : null"
            >
              <span class="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-600/30">
                Rechts{{ rightPdfDoc?.kind === 'markdown' ? ' · MD' : rightPdfDoc ? ' · PDF' : '' }}
              </span>
              <span class="tracking-tight">
                {{ rightPdfDoc ? (rightPdfDoc.kind === 'markdown' ? rightPdfDoc.name : `${rightPdfDoc.name} (${rightPdfDoc.pageCount} S.)`) : '+ Vergleichs-Dokument (Rechts) öffnen...' }}
              </span>
              <button
                v-if="rightPdfDoc"
                @click.stop="handleCloseOpenPdf('right')"
                class="w-5 h-5 flex items-center justify-center rounded-sm hover:bg-app-border text-app-text-secondary hover:text-app-text transition-colors text-base leading-none"
                title="Rechtes Dokument schließen"
              >
                ×
              </button>
            </div>
          </template>
        </div>
        
        <!-- Editor/Preview/QA Split Container -->
        <div
          ref="editorSplitContainerRef"
          :style="
            workMode === 'markdown' && showPreview
              ? { '--editor-split': `${editorSplitPercent}%` }
              : {}
          "
          :class="
            workMode === 'markdown' && showPreview
              ? isPaneSwapped
                ? 'flex-col-reverse md:flex-row-reverse'
                : 'flex-col md:flex-row'
              : 'flex-row'
          "
          class="flex-1 flex overflow-hidden print:block print:overflow-visible print:h-auto relative"
        >
          <!-- Dual PDF QA Viewer Pane (Mode 3) -->
          <PdfDualViewer
            v-show="workMode === 'pdf-qa'"
            ref="pdfDualViewerRef"
            @close="setWorkMode('markdown')"
            @update-docs="handlePdfDocsUpdate"
          />

          <!-- Synoptic Master-JSON Edition Pane (Mode 2) -->
          <SynopticView
            v-show="workMode === 'synoptic'"
            ref="synopticViewRef"
            :currentWorkspace="currentWorkspaceName"
            :workspaceRoot="workspaceRoot"
            @open-markdown="setWorkMode('markdown')"
            @update-synoptic-state="handleSynopticStateUpdate"
          />

          <!-- Standard Markdown Editor & Preview Panes (Mode 1) -->
          <template v-if="workMode === 'markdown'">
            <!-- Editor Pane (Center/Left, stacked vertically on mobile/iPhone) -->
            <div
              :class="
                showPreview
                  ? isPaneSwapped
                    ? 'split-editor-pane flex-1 min-h-0 min-w-0 border-t md:border-t-0 md:flex-none md:h-full md:min-w-[200px] md:border-l border-app-border'
                    : 'split-editor-pane flex-1 min-h-0 min-w-0 border-b md:border-b-0 md:flex-none md:h-full md:min-w-[200px] md:border-r border-app-border'
                  : 'flex-1 min-w-0 h-full border-r-0'
              "
              class="flex flex-col print:hidden"
            >
              <!-- Editor Formatting Ribbon -->
              <EditorRibbon
                :can-undo="editorHistory.canUndo"
                :can-redo="editorHistory.canRedo"
                :can-repeat="editorHistory.canRepeat"
                @undo="() => editorRef?.undo()"
                @redo="() => editorRef?.redo()"
                @repeat-last-command="() => editorRef?.repeatLastCommand()"
                @insert-snippet="handleInsertSnippet"
                @toggle-transliteration="handleToggleTransliteration"
              />

              <!-- CodeMirror Editor -->
              <div class="flex-1 h-full min-w-0 overflow-hidden">
                <Editor
                  ref="editorRef"
                  v-model="markdownSource"
                  :vimMode="vimMode"
                  :livePreview="isLivePreview"
                  :lineWrapping="lineWrapping"
                  :sanskritCompose="sanskritCompose"
                  @scroll="onEditorScroll"
                  @user-interaction="onEditorUserInteraction"
                  @cursor-change="onCursorChange"
                  @history-change="handleHistoryChange"
                />
              </div>
            </div>

            <!-- Resizable Boundary Handle between Editor and Preview -->
            <div
              v-if="showPreview"
              @mousedown="startEditorSplitResize"
              @dblclick="resetEditorSplit"
              class="hidden md:block w-1.5 -ml-1 -mr-0.5 flex-none bg-transparent hover:bg-amber-500/50 active:bg-amber-600 cursor-col-resize select-none transition-colors h-full z-30"
              title="Drag to resize editor/preview split (Double-click for 50/50)"
            />

            <!-- Preview Pane (Right/Bottom, or Left/Top when swapped) -->
            <div
              v-show="showPreview"
              :class="{ 'pointer-events-none select-none': isResizingEditorSplit }"
              class="flex-1 min-h-0 min-w-0 md:h-full md:min-w-[200px] flex flex-col bg-app-bg print:!block print:w-full print:h-auto print:overflow-visible print:bg-white"
            >
              <PreviewPaneBar
                :mode="previewPaneMode"
                :direction="scriptMirrorDirection"
                :resolvedDirection="scriptMirrorResolvedDirection"
                :language="scriptMirrorLanguage"
                :resolvedLanguage="scriptMirrorResolvedLanguage"
                :scope="scriptMirrorScope"
                :isSwapped="isPaneSwapped"
                :copied="scriptMirrorCopied"
                @update:mode="setPreviewPaneMode"
                @update:direction="setScriptMirrorDirection"
                @update:language="setScriptMirrorLanguage"
                @update:scope="setScriptMirrorScope"
                @swap="togglePaneSwap"
                @copy="handleCopyScriptMirror"
              />
              <div class="flex-1 min-h-0 overflow-hidden print:h-auto print:overflow-visible">
                <Preview
                  ref="previewRef"
                  :source="effectivePreviewSource"
                  :mirrorClass="previewMirrorClass"
                  @scroll="onPreviewScroll"
                  @user-interaction="onPreviewUserInteraction"
                  @open-url="openExternalUrl"
                  @open-file="handlePreviewOpenFile"
                />
              </div>
            </div>
          </template>
        </div>

      </div>
    </div>

    <!-- Status Bar -->
    <StatusBar
      :cursorInfo="cursorInfo"
      :wordCount="wordCount"
      :charCount="charCount"
      :readTime="readTime"
      :vimMode="vimMode"
      :syncScroll="syncScroll"
      :syncMode="syncMode"
      :viewMode="viewMode"
      :workMode="workMode"
      :workspaceName="currentWorkspaceName"
      :activeFilePath="tabs[activeTabIndex]?.path"
      :saveStatus="saveStatus"
      @jump-to-line="handleJumpToLinePrompt"
    />

    <!-- Tab Bar Context Menu -->
    <ContextMenu 
      v-if="tabContextMenuTarget"
      :target="tabContextMenuTarget"
      :items="tabContextMenuItems"
      @action="handleTabContextMenuAction"
      @close="tabContextMenuTarget = null"
    />

    <!-- Floating Toast Notification (e.g. for HTML Copied) -->
    <transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="transform translate-y-2 opacity-0"
      enter-to-class="transform translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="transform translate-y-0 opacity-100"
      leave-to-class="transform translate-y-2 opacity-0"
    >
      <div
        v-if="isHtmlCopied"
        class="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2 rounded-full bg-[#03192e] text-[#fcf9f2] dark:bg-[#fcf9f2] dark:text-[#03192e] shadow-xl text-xs font-medium border border-app-border pointer-events-none"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="text-emerald-500">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
        <span>HTML copied to clipboard</span>
      </div>
    </transition>
  </main>
</template>

<style scoped>
@media (min-width: 768px) {
  .split-editor-pane {
    width: var(--editor-split, 50%);
  }
}

@media (pointer: coarse) {
  header button:not([role="switch"]) {
    min-block-size: 36px;
    min-inline-size: 36px;
  }
}
</style>