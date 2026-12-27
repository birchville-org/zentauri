<script setup lang="ts">
import { getVersion } from "@tauri-apps/api/app";
import { onMounted, onUnmounted, ref, watch } from "vue";
import { THEME_OPTIONS, applyTheme } from "../lib/theme";
import { GITHUB_RELEASES_URL, openReleasePage } from "../lib/updater";

declare const __APP_VERSION__: string;
declare const __BUILD_NUMBER__: string;

type SectionId = "appearance" | "editor" | "input" | "export" | "about";

interface SettingsState {
  theme: string;
  fontSize: number;
  autoSave: boolean;
  vimMode: boolean;
  syncScroll: boolean;
  pdfPaper: "a4" | "us-letter";
  lineWrapping: boolean;
  sanskritCompose: boolean;
}

const DEFAULT_SETTINGS: SettingsState = {
  theme: "system",
  fontSize: 16,
  autoSave: true,
  vimMode: false,
  syncScroll: true,
  pdfPaper: "a4",
  lineWrapping: true,
  sanskritCompose: true,
};

const SECTIONS: ReadonlyArray<{
  id: SectionId;
  label: string;
  iconPaths: ReadonlyArray<string>;
}> = [
  {
    id: "appearance",
    label: "Appearance",
    iconPaths: [
      "M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z",
      "M13.5 6.5h.01",
      "M17.5 10.5h.01",
      "M8.5 7.5h.01",
      "M6.5 12.5h.01",
    ],
  },
  {
    id: "editor",
    label: "Editor",
    iconPaths: [
      "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z",
      "M14 2v6h6",
      "M16 13H8",
      "M16 17H8",
      "M10 9H8",
    ],
  },
  {
    id: "input",
    label: "Input & Philology",
    iconPaths: [
      "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
      "M6 8h.01",
      "M10 8h.01",
      "M14 8h.01",
      "M18 8h.01",
      "M8 12h.01",
      "M12 12h.01",
      "M16 12h.01",
      "M7 16h10",
    ],
  },
  {
    id: "export",
    label: "Export & Print",
    iconPaths: [
      "M6 9V2h12v7",
      "M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2",
      "M6 14h12v8H6z",
    ],
  },
  {
    id: "about",
    label: "Updates & About",
    iconPaths: [
      "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8",
      "M21 3v5h-5",
    ],
  },
];

const SECTION_MAP = Object.fromEntries(
  SECTIONS.map((section) => [section.id, section]),
) as Record<SectionId, (typeof SECTIONS)[number]>;

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPod|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "update", settings: Record<string, unknown>): void;
  (e: "check-updates"): void;
}>();

const currentTheme = ref(DEFAULT_SETTINGS.theme);
const fontSize = ref(DEFAULT_SETTINGS.fontSize);
const autoSave = ref(DEFAULT_SETTINGS.autoSave);
const vimMode = ref(DEFAULT_SETTINGS.vimMode);
const syncScroll = ref(DEFAULT_SETTINGS.syncScroll);
const pdfPaper = ref<"a4" | "us-letter">(DEFAULT_SETTINGS.pdfPaper);
const lineWrapping = ref(DEFAULT_SETTINGS.lineWrapping);
const sanskritCompose = ref(DEFAULT_SETTINGS.sanskritCompose);

const activeSection = ref<SectionId>("appearance");
const contentRef = ref<HTMLElement | null>(null);

let initialSnapshot: SettingsState = { ...DEFAULT_SETTINGS };
let savedOnClose = false;

const appVersion = ref(
  typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "1.5.0",
);
const buildNumber = ref(
  typeof __BUILD_NUMBER__ !== "undefined" ? __BUILD_NUMBER__ : "dev",
);

function readStoredRaw(): Record<string, unknown> {
  const raw = localStorage.getItem("zentauri-settings");
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function readStoredSettings(): SettingsState {
  const s = readStoredRaw();
  const syncScrollValue =
    s.syncMode !== undefined
      ? s.syncMode !== "off"
      : s.syncScroll !== undefined
        ? Boolean(s.syncScroll)
        : DEFAULT_SETTINGS.syncScroll;

  return {
    theme:
      typeof s.theme === "string" && s.theme ? s.theme : DEFAULT_SETTINGS.theme,
    fontSize:
      typeof s.fontSize === "number" && Number.isFinite(s.fontSize)
        ? s.fontSize
        : DEFAULT_SETTINGS.fontSize,
    autoSave:
      s.autoSave !== undefined
        ? Boolean(s.autoSave)
        : DEFAULT_SETTINGS.autoSave,
    vimMode:
      s.vimMode !== undefined ? Boolean(s.vimMode) : DEFAULT_SETTINGS.vimMode,
    syncScroll: syncScrollValue,
    pdfPaper:
      s.pdfPaper === "us-letter" || s.pdfPaper === "a4"
        ? s.pdfPaper
        : DEFAULT_SETTINGS.pdfPaper,
    lineWrapping:
      s.lineWrapping !== undefined
        ? Boolean(s.lineWrapping)
        : DEFAULT_SETTINGS.lineWrapping,
    sanskritCompose:
      s.sanskritCompose !== undefined
        ? Boolean(s.sanskritCompose)
        : DEFAULT_SETTINGS.sanskritCompose,
  };
}

function applyRefs(state: SettingsState) {
  currentTheme.value = state.theme;
  fontSize.value = state.fontSize;
  autoSave.value = state.autoSave;
  vimMode.value = state.vimMode;
  syncScroll.value = state.syncScroll;
  pdfPaper.value = state.pdfPaper;
  lineWrapping.value = state.lineWrapping;
  sanskritCompose.value = state.sanskritCompose;
}

function snapshotFromRefs(): SettingsState {
  return {
    theme: currentTheme.value,
    fontSize: fontSize.value,
    autoSave: autoSave.value,
    vimMode: vimMode.value,
    syncScroll: syncScroll.value,
    pdfPaper: pdfPaper.value,
    lineWrapping: lineWrapping.value,
    sanskritCompose: sanskritCompose.value,
  };
}

function loadFromStorageAndSnapshot() {
  const loaded = readStoredSettings();
  applyRefs(loaded);
  initialSnapshot = { ...loaded };
}

function applySettings() {
  applyTheme(currentTheme.value, fontSize.value);
  emit("update", { ...snapshotFromRefs() });
}

function handleSave() {
  const existing = readStoredRaw();
  const draft = snapshotFromRefs();
  const nextStorage: Record<string, unknown> = {
    ...existing,
    ...draft,
  };

  if (typeof existing.syncMode === "string") {
    nextStorage.syncMode = !draft.syncScroll
      ? "off"
      : existing.syncMode === "off"
        ? "header"
        : existing.syncMode;
  }

  localStorage.setItem("zentauri-settings", JSON.stringify(nextStorage));
  initialSnapshot = { ...draft };
  savedOnClose = true;
  applySettings();
  emit("close");
}

function handleCancel() {
  applyRefs(initialSnapshot);
  applyTheme(initialSnapshot.theme, initialSnapshot.fontSize);
  emit("close");
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" && props.isOpen) {
    e.preventDefault();
    handleCancel();
  }
}

function scrollToSection(id: SectionId) {
  activeSection.value = id;
  const el = contentRef.value?.querySelector<HTMLElement>(
    `[data-settings-section="${id}"]`,
  );
  el?.scrollIntoView?.({ behavior: "smooth", block: "start" });
}

function handleContentScroll() {
  const container = contentRef.value;
  if (!container) return;
  const sections = container.querySelectorAll<HTMLElement>(
    "[data-settings-section]",
  );
  const threshold = container.scrollTop + 48;
  let current: SectionId = SECTIONS[0].id;
  for (const el of sections) {
    const id = el.dataset.settingsSection as SectionId | undefined;
    if (id && el.offsetTop <= threshold) {
      current = id;
    }
  }
  activeSection.value = current;
}

onMounted(async () => {
  window.addEventListener("keydown", handleKeydown);
  loadFromStorageAndSnapshot();
  applySettings();

  try {
    const v = await getVersion();
    if (v) appVersion.value = v;
  } catch {}
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleKeydown);
});

watch([currentTheme, fontSize], ([nextTheme, nextFontSize]) => {
  applyTheme(nextTheme, nextFontSize);
});

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      savedOnClose = false;
      loadFromStorageAndSnapshot();
      activeSection.value = "appearance";
      if (contentRef.value) {
        contentRef.value.scrollTop = 0;
      }
    } else if (!savedOnClose) {
      applyRefs(initialSnapshot);
      applyTheme(initialSnapshot.theme, initialSnapshot.fontSize);
    }
  },
);

function handleManualDownload() {
  openReleasePage(GITHUB_RELEASES_URL);
}
</script>

<template>
  <div
    v-if="isOpen"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    @click.self="handleCancel"
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      class="bg-app-bg border border-app-border rounded-xl shadow-2xl w-[880px] max-w-[calc(100vw-2rem)] h-[640px] max-h-[85vh] overflow-hidden flex flex-col text-app-text"
    >
      <!-- Modal Header -->
      <div class="px-6 py-4 border-b border-app-border flex justify-between items-center bg-app-bg shrink-0">
        <h2 id="settings-modal-title" class="font-semibold text-base text-app-text">
          Settings
        </h2>
        <button
          type="button"
          @click="handleCancel"
          class="text-app-text-muted hover:text-app-text p-1 rounded-md transition-colors cursor-pointer"
          title="Close"
          aria-label="Close"
        >
          <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- 2-Column Split Body -->
      <div class="flex-1 flex min-h-0 overflow-hidden">
        <!-- Left Section Sidebar -->
        <nav
          aria-label="Settings sections"
          class="w-56 flex-none border-r border-app-border p-3 overflow-y-auto hidden sm:flex flex-col gap-1 bg-app-bg-secondary/40"
        >
          <button
            v-for="section in SECTIONS"
            :key="section.id"
            type="button"
            @click="scrollToSection(section.id)"
            :aria-current="activeSection === section.id ? 'true' : undefined"
            class="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-left transition-colors cursor-pointer"
            :class="
              activeSection === section.id
                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 font-medium'
                : 'text-app-text-secondary hover:bg-app-bg-hover hover:text-app-text'
            "
          >
            <svg
              class="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path v-for="(d, idx) in section.iconPaths" :key="idx" :d="d" />
            </svg>
            <span class="truncate">{{ section.label }}</span>
          </button>
        </nav>

        <!-- Right Scrollable Settings Cards -->
        <div
          ref="contentRef"
          @scroll="handleContentScroll"
          class="relative flex-1 overflow-y-auto px-6 py-5 space-y-7 bg-app-bg"
        >
          <!-- Section 1: Appearance -->
          <section data-settings-section="appearance" class="scroll-mt-4">
            <h3 class="flex items-center gap-2 text-sm font-semibold text-app-text mb-3">
              <svg
                class="h-4 w-4 text-app-text-secondary shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path v-for="(d, idx) in SECTION_MAP.appearance.iconPaths" :key="idx" :d="d" />
              </svg>
              <span>Appearance</span>
            </h3>
            <div class="rounded-xl border border-app-border bg-app-bg divide-y divide-app-border overflow-hidden">
              <!-- Theme -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-6">
                <div class="min-w-0 flex-1">
                  <label for="theme" class="text-sm font-medium text-app-text block">Theme</label>
                  <p class="text-xs text-app-text-muted mt-0.5 leading-relaxed">
                    Choose light, dark, or scholarly color palette.
                  </p>
                </div>
                <select
                  id="theme"
                  v-model="currentTheme"
                  class="w-56 shrink-0 rounded-lg border border-app-border bg-app-bg px-3 py-1.5 text-sm text-app-text focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 cursor-pointer"
                >
                  <option v-for="t in THEME_OPTIONS" :key="t.id" :value="t.id">
                    {{ t.label }}
                  </option>
                </select>
              </div>

              <!-- Editor Font Size -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-6">
                <div class="min-w-0 flex-1">
                  <label for="fontSize" class="text-sm font-medium text-app-text block">Editor Font Size</label>
                  <p class="text-xs text-app-text-muted mt-0.5 leading-relaxed">
                    Base font size for the Markdown and JSON code editor.
                  </p>
                </div>
                <div class="flex items-center gap-3 shrink-0">
                  <input
                    id="fontSize"
                    type="range"
                    v-model.number="fontSize"
                    min="12"
                    max="32"
                    step="1"
                    class="w-36 accent-amber-600 dark:accent-amber-500 cursor-pointer"
                  />
                  <span class="text-xs font-mono font-semibold text-app-text-secondary w-10 text-right">
                    {{ fontSize }}px
                  </span>
                </div>
              </div>
            </div>
          </section>

          <!-- Section 2: Editor -->
          <section data-settings-section="editor" class="scroll-mt-4">
            <h3 class="flex items-center gap-2 text-sm font-semibold text-app-text mb-3">
              <svg
                class="h-4 w-4 text-app-text-secondary shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path v-for="(d, idx) in SECTION_MAP.editor.iconPaths" :key="idx" :d="d" />
              </svg>
              <span>Editor</span>
            </h3>
            <div class="rounded-xl border border-app-border bg-app-bg divide-y divide-app-border overflow-hidden">
              <!-- Auto Save -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-6">
                <div class="min-w-0 flex-1">
                  <label for="setting-autosave" class="text-sm font-medium text-app-text block cursor-pointer">Auto Save</label>
                  <p class="text-xs text-app-text-muted mt-0.5 leading-relaxed">
                    Automatically save changes to disk while typing.
                  </p>
                </div>
                <button
                  id="setting-autosave"
                  type="button"
                  role="switch"
                  :aria-checked="autoSave"
                  aria-label="Auto Save"
                  @click="autoSave = !autoSave"
                  class="relative inline-flex h-6 w-11 flex-none items-center rounded-full p-0.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
                  :class="autoSave ? 'bg-amber-600 dark:bg-amber-500' : 'bg-app-border'"
                >
                  <span
                    class="inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform"
                    :class="autoSave ? 'translate-x-5' : 'translate-x-0'"
                  ></span>
                </button>
              </div>

              <!-- Line Wrapping -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-6">
                <div class="min-w-0 flex-1">
                  <label for="setting-line-wrapping" class="text-sm font-medium text-app-text block cursor-pointer">Line Wrapping</label>
                  <p class="text-xs text-app-text-muted mt-0.5 leading-relaxed">
                    Soft-wrap long lines to fit the editor pane width.
                  </p>
                </div>
                <button
                  id="setting-line-wrapping"
                  type="button"
                  role="switch"
                  :aria-checked="lineWrapping"
                  aria-label="Line Wrapping"
                  @click="lineWrapping = !lineWrapping"
                  class="relative inline-flex h-6 w-11 flex-none items-center rounded-full p-0.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
                  :class="lineWrapping ? 'bg-amber-600 dark:bg-amber-500' : 'bg-app-border'"
                >
                  <span
                    class="inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform"
                    :class="lineWrapping ? 'translate-x-5' : 'translate-x-0'"
                  ></span>
                </button>
              </div>

              <!-- Sync Scroll -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-6">
                <div class="min-w-0 flex-1">
                  <label for="setting-sync-scroll" class="text-sm font-medium text-app-text block cursor-pointer">Sync Scroll</label>
                  <p class="text-xs text-app-text-muted mt-0.5 leading-relaxed">
                    Synchronize scroll position between editor and live preview.
                  </p>
                </div>
                <button
                  id="setting-sync-scroll"
                  type="button"
                  role="switch"
                  :aria-checked="syncScroll"
                  aria-label="Sync Scroll"
                  @click="syncScroll = !syncScroll"
                  class="relative inline-flex h-6 w-11 flex-none items-center rounded-full p-0.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
                  :class="syncScroll ? 'bg-amber-600 dark:bg-amber-500' : 'bg-app-border'"
                >
                  <span
                    class="inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform"
                    :class="syncScroll ? 'translate-x-5' : 'translate-x-0'"
                  ></span>
                </button>
              </div>
            </div>
          </section>

          <!-- Section 3: Input & Philology -->
          <section data-settings-section="input" class="scroll-mt-4">
            <h3 class="flex items-center gap-2 text-sm font-semibold text-app-text mb-3">
              <svg
                class="h-4 w-4 text-app-text-secondary shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path v-for="(d, idx) in SECTION_MAP.input.iconPaths" :key="idx" :d="d" />
              </svg>
              <span>Input &amp; Philology</span>
            </h3>
            <div class="rounded-xl border border-app-border bg-app-bg divide-y divide-app-border overflow-hidden">
              <!-- Vim Keybindings -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-6">
                <div class="min-w-0 flex-1">
                  <label for="setting-vim-mode" class="text-sm font-medium text-app-text block cursor-pointer">Vim Keybindings</label>
                  <p class="text-xs text-app-text-muted mt-0.5 leading-relaxed">
                    Enable Vim modal editing inside the Markdown editor.
                  </p>
                </div>
                <button
                  id="setting-vim-mode"
                  type="button"
                  role="switch"
                  :aria-checked="vimMode"
                  aria-label="Vim Keybindings"
                  @click="vimMode = !vimMode"
                  class="relative inline-flex h-6 w-11 flex-none items-center rounded-full p-0.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
                  :class="vimMode ? 'bg-amber-600 dark:bg-amber-500' : 'bg-app-border'"
                >
                  <span
                    class="inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform"
                    :class="vimMode ? 'translate-x-5' : 'translate-x-0'"
                  ></span>
                </button>
              </div>

              <!-- Sanskrit Compose Keys -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-6">
                <div class="min-w-0 flex-1">
                  <label for="setting-sanskrit-compose" class="text-sm font-medium text-app-text block cursor-pointer">Sanskrit Compose-Keys</label>
                  <p class="text-xs text-app-text-muted mt-0.5 leading-relaxed">
                    Two-key IAST shortcuts for Sanskrit &amp; Hindi (.r =&gt; ṛ, -a =&gt; ā, ~n =&gt; ñ, 's =&gt; ś). Disable if you use a custom OS IAST keyboard layout (e.g. IAST-CH). Full table in Help (?) -&gt; Scholarly &amp; Math.
                  </p>
                </div>
                <button
                  id="setting-sanskrit-compose"
                  type="button"
                  role="switch"
                  :aria-checked="sanskritCompose"
                  aria-label="Sanskrit Compose-Keys"
                  @click="sanskritCompose = !sanskritCompose"
                  class="relative inline-flex h-6 w-11 flex-none items-center rounded-full p-0.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
                  :class="sanskritCompose ? 'bg-amber-600 dark:bg-amber-500' : 'bg-app-border'"
                >
                  <span
                    class="inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform"
                    :class="sanskritCompose ? 'translate-x-5' : 'translate-x-0'"
                  ></span>
                </button>
              </div>
            </div>
          </section>

          <!-- Section 4: Export & Print -->
          <section data-settings-section="export" class="scroll-mt-4">
            <h3 class="flex items-center gap-2 text-sm font-semibold text-app-text mb-3">
              <svg
                class="h-4 w-4 text-app-text-secondary shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path v-for="(d, idx) in SECTION_MAP.export.iconPaths" :key="idx" :d="d" />
              </svg>
              <span>Export &amp; Print</span>
            </h3>
            <div class="rounded-xl border border-app-border bg-app-bg divide-y divide-app-border overflow-hidden">
              <!-- PDF Paper Format -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-6">
                <div class="min-w-0 flex-1">
                  <label for="pdfPaper" class="text-sm font-medium text-app-text block">PDF Paper Format</label>
                  <p class="text-xs text-app-text-muted mt-0.5 leading-relaxed">
                    Default page size used for native Typst PDF export.
                  </p>
                </div>
                <select
                  id="pdfPaper"
                  v-model="pdfPaper"
                  class="w-56 shrink-0 rounded-lg border border-app-border bg-app-bg px-3 py-1.5 text-sm text-app-text focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 cursor-pointer"
                >
                  <option value="a4">A4 (ISO 216)</option>
                  <option value="us-letter">US-Letter</option>
                </select>
              </div>
            </div>
          </section>

          <!-- Section 5: Updates & About -->
          <section data-settings-section="about" class="scroll-mt-4">
            <h3 class="flex items-center gap-2 text-sm font-semibold text-app-text mb-3">
              <svg
                class="h-4 w-4 text-app-text-secondary shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path v-for="(d, idx) in SECTION_MAP.about.iconPaths" :key="idx" :d="d" />
              </svg>
              <span>Updates &amp; About</span>
            </h3>
            <div class="rounded-xl border border-app-border bg-app-bg divide-y divide-app-border overflow-hidden">
              <!-- Version -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-6">
                <div class="min-w-0 flex-1">
                  <span class="text-sm font-medium text-app-text block">ZenTauri</span>
                  <p class="text-xs text-app-text-muted mt-0.5 leading-relaxed">
                    Fast, extensible Markdown &amp; philological editor powered by Tauri and Vue 3.
                  </p>
                </div>
                <span class="font-mono text-xs px-2.5 py-1 rounded-md bg-app-bg-secondary border border-app-border text-app-text-secondary shrink-0">
                  v{{ appVersion }} (Build {{ buildNumber }})
                </span>
              </div>

              <!-- Check for Updates -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-6">
                <div class="min-w-0 flex-1">
                  <span class="text-sm font-medium text-app-text block">Check for Updates</span>
                  <p class="text-xs text-app-text-muted mt-0.5 leading-relaxed">
                    Search GitHub Releases for a newer ZenTauri version.
                  </p>
                </div>
                <button
                  type="button"
                  @click="$emit('check-updates')"
                  class="px-3.5 py-1.5 rounded-lg border border-app-border bg-app-bg hover:bg-app-bg-secondary text-sm font-medium text-app-text transition-colors cursor-pointer shrink-0"
                >
                  Check for Updates...
                </button>
              </div>

              <!-- Manual Downloads -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-6">
                <div class="min-w-0 flex-1">
                  <span class="text-sm font-medium text-app-text block">GitHub Releases</span>
                  <p class="text-xs text-app-text-muted mt-0.5 leading-relaxed">
                    Download installers and release notes directly from GitHub.
                  </p>
                </div>
                <button
                  type="button"
                  @click="handleManualDownload"
                  class="px-3.5 py-1.5 rounded-lg border border-app-border bg-app-bg hover:bg-app-bg-secondary text-sm font-medium text-app-text transition-colors cursor-pointer shrink-0"
                >
                  Downloads ↗
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      <!-- Modal Footer -->
      <div class="px-6 py-3.5 border-t border-app-border bg-app-bg-secondary/50 flex items-center justify-between gap-4 shrink-0">
        <span class="text-xs text-app-text-muted">
          {{ isMac ? "⌘," : "Ctrl+," }} to open settings
        </span>
        <div class="flex items-center gap-2.5">
          <button
            type="button"
            @click="handleCancel"
            class="px-4 py-1.5 rounded-lg border border-app-border bg-app-bg hover:bg-app-bg-secondary text-sm font-medium text-app-text transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            @click="handleSave"
            class="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:hover:bg-amber-600 dark:text-slate-950 text-sm font-semibold transition-colors cursor-pointer shadow-xs"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
