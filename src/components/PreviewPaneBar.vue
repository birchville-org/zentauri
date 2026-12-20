<script setup lang="ts">
import type {
  PreviewPaneMode,
  ScriptMirrorDirection,
  ScriptMirrorLanguage,
  ScriptMirrorResolvedDirection,
  ScriptMirrorScope,
} from "../lib/scriptMirror";
import type { TransliterationLanguage } from "../lib/transliteration";

const props = withDefaults(
  defineProps<{
    mode: PreviewPaneMode;
    direction: ScriptMirrorDirection;
    resolvedDirection: ScriptMirrorResolvedDirection;
    language?: ScriptMirrorLanguage;
    resolvedLanguage?: TransliterationLanguage;
    scope: ScriptMirrorScope;
    isSwapped: boolean;
    copied?: boolean;
  }>(),
  {
    language: "auto",
    resolvedLanguage: "sa",
    copied: false,
  },
);

const emit = defineEmits<{
  (e: "update:mode", value: PreviewPaneMode): void;
  (e: "update:direction", value: ScriptMirrorDirection): void;
  (e: "update:language", value: ScriptMirrorLanguage): void;
  (e: "update:scope", value: ScriptMirrorScope): void;
  (e: "swap"): void;
  (e: "copy"): void;
}>();

function onDirectionChange(event: Event) {
  const value = (event.target as HTMLSelectElement)
    .value as ScriptMirrorDirection;
  emit("update:direction", value);
}

function onLanguageChange(event: Event) {
  const value = (event.target as HTMLSelectElement)
    .value as ScriptMirrorLanguage;
  emit("update:language", value);
}
</script>

<template>
  <div
    data-testid="preview-pane-bar"
    role="toolbar"
    aria-label="Vorschau-Steuerung"
    class="preview-bar flex-none flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1 border-b border-app-border bg-app-bg-secondary text-xs select-none print:hidden"
  >
    <!-- Left: Preview Mode Switcher (HTML | Deva ⇄ IAST) -->
    <div
      role="group"
      aria-label="Vorschau-Modus"
      class="preview-bar-mode inline-flex items-center bg-app-bg p-0.5 rounded-md border border-app-border shadow-xs shrink-0"
    >
      <button
        type="button"
        data-testid="pane-mode-html"
        @click="emit('update:mode', 'html')"
        :aria-pressed="props.mode === 'html'"
        class="min-h-6 px-2 rounded transition-colors cursor-pointer whitespace-nowrap"
        :class="
          props.mode === 'html'
            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold shadow-xs ring-1 ring-amber-500/30'
            : 'text-app-text-secondary hover:text-app-text hover:bg-app-bg-hover font-medium'
        "
        title="Gerenderte HTML-Vorschau anzeigen"
      >
        HTML
      </button>
      <button
        type="button"
        data-testid="pane-mode-script"
        @click="emit('update:mode', 'script')"
        :aria-pressed="props.mode === 'script'"
        class="min-h-6 px-2 rounded transition-colors cursor-pointer whitespace-nowrap"
        :class="
          props.mode === 'script'
            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold shadow-xs ring-1 ring-amber-500/30'
            : 'text-app-text-secondary hover:text-app-text hover:bg-app-bg-hover font-medium'
        "
        title="Schreibgeschützten Script-Spiegel (Devanāgarī ⇄ IAST) anzeigen"
      >
        Deva ⇄ IAST
      </button>
    </div>

    <!-- Middle: Language, Direction & Mixed-Text Scope (visible in Script Mirror mode; wraps cleanly on narrow/iPhone screens) -->
    <div
      v-if="props.mode === 'script'"
      class="preview-bar-controls"
    >
      <select
        data-testid="mirror-language-select"
        :value="props.language"
        @change="onLanguageChange"
        aria-label="Transliterationssprache"
        title="Sprachprofil wählen (Sanskrit oder Hindi)"
        class="min-h-6 min-w-0 max-w-full px-1.5 rounded border border-app-border bg-app-bg text-app-text text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-500/60"
      >
        <option value="auto">
          {{
            props.resolvedLanguage === "hi"
              ? "Auto (Hindi)"
              : "Auto (Sanskrit)"
          }}
        </option>
        <option value="sa">Sanskrit</option>
        <option value="hi">Hindi</option>
      </select>

      <select
        data-testid="mirror-direction-select"
        :value="props.direction"
        @change="onDirectionChange"
        aria-label="Transliterationsrichtung"
        title="Transliterationsrichtung wählen"
        class="min-h-6 min-w-0 max-w-full px-1.5 rounded border border-app-border bg-app-bg text-app-text text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-500/60"
      >
        <option value="auto">
          {{
            props.resolvedDirection === "deva-to-iast"
              ? "Auto (Deva → IAST)"
              : "Auto (IAST → Deva)"
          }}
        </option>
        <option value="deva-to-iast">Deva → IAST</option>
        <option value="iast-to-deva">IAST → Deva</option>
      </select>

      <div
        role="group"
        aria-label="Mischtext-Bereich"
        class="inline-flex items-center bg-app-bg p-0.5 rounded-md border border-app-border max-w-full"
      >
        <button
          type="button"
          data-testid="mirror-scope-marked"
          @click="emit('update:scope', 'marked')"
          :aria-pressed="props.scope === 'marked'"
          class="min-h-6 px-2 rounded transition-colors cursor-pointer whitespace-nowrap"
          :class="
            props.scope === 'marked'
              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold ring-1 ring-amber-500/30'
              : 'text-app-text-secondary hover:text-app-text hover:bg-app-bg-hover font-medium'
          "
          title="Nur markierte Bereiche (《...》, ⟪...⟫, ::: sa / ::: hi / ::: iast) spiegeln"
        >
          《...》 / Blöcke
        </button>
        <button
          type="button"
          data-testid="mirror-scope-document"
          @click="emit('update:scope', 'document')"
          :aria-pressed="props.scope === 'document'"
          class="min-h-6 px-2 rounded transition-colors cursor-pointer whitespace-nowrap"
          :class="
            props.scope === 'document'
              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold ring-1 ring-amber-500/30'
              : 'text-app-text-secondary hover:text-app-text hover:bg-app-bg-hover font-medium'
          "
          title="Ganzes Dokument spiegeln (für reine Sanskrit-/Hindi-Dateien; deutsche Blöcke mit ::: de oder :de[...] ausschliessen)"
        >
          Dokument
        </button>
      </div>
    </div>

    <!-- Right: Copy Action (Script mode) & Left/Right Pane Swap -->
    <div class="preview-bar-actions">
      <button
        v-if="props.mode === 'script'"
        type="button"
        data-testid="mirror-copy-btn"
        @click="emit('copy')"
        aria-label="Konvertierten Text kopieren"
        title="Konvertierten Text in die Zwischenablage kopieren"
        class="min-h-6 px-2 inline-flex items-center justify-center gap-1 rounded border transition-colors cursor-pointer whitespace-nowrap"
        :class="
          props.copied
            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold'
            : 'border-app-border bg-app-bg text-app-text-secondary hover:text-app-text hover:bg-app-bg-hover font-medium'
        "
      >
        <svg
          v-if="props.copied"
          xmlns="http://www.w3.org/2000/svg"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <svg
          v-else
          xmlns="http://www.w3.org/2000/svg"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
        </svg>
        <span class="copy-label">{{ props.copied ? "Kopiert" : "Kopieren" }}</span>
      </button>

      <button
        type="button"
        data-testid="pane-swap-btn"
        @click="emit('swap')"
        :aria-pressed="props.isSwapped"
        aria-label="Spalten links/rechts tauschen"
        title="Spalten links/rechts tauschen"
        class="min-h-6 px-2 inline-flex items-center justify-center gap-1 rounded border transition-colors cursor-pointer whitespace-nowrap"
        :class="
          props.isSwapped
            ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold shadow-xs ring-1 ring-amber-500/30'
            : 'border-app-border bg-app-bg text-app-text-secondary hover:text-app-text hover:bg-app-bg-hover font-medium'
        "
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m16 3 4 4-4 4" />
          <path d="M20 7H4" />
          <path d="m8 21-4-4 4-4" />
          <path d="M4 17h16" />
        </svg>
        <span>⇄</span>
      </button>

      <span class="sr-only" role="status" aria-live="polite">
        {{ props.copied ? "Konvertierter Text in die Zwischenablage kopiert" : "" }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.preview-bar {
  container: preview-bar / inline-size;
}

.preview-bar-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
  min-width: 0;
}

.preview-bar-actions {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  margin-left: auto;
  flex-shrink: 0;
}

@container preview-bar (max-width: 739px) {
  .preview-bar-controls {
    order: 3;
    flex: 1 0 100%;
    border-top: 1px solid color-mix(in srgb, var(--app-border) 60%, transparent);
    padding-top: 0.375rem;
    margin-top: 0.125rem;
  }
}

@container preview-bar (max-width: 359px) {
  .copy-label {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border-width: 0;
  }
}

@media (pointer: coarse) {
  .preview-bar button,
  .preview-bar select {
    min-block-size: 36px;
    min-inline-size: 36px;
  }
}
</style>
