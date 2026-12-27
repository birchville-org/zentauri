# Release Notes — ZenTauri v2.4.0

ZenTauri v2.4.0 is a minor release delivering **Stage 1 of the Core Architecture Hardening** (atomic backend file persistence, unified path/symlink boundaries, WebView shortcut hygiene, and macOS native fullscreen `Escape` handling) alongside **complete Sanskrit & Hindi IAST Compose-Key documentation** and extended false-trigger suppression.

## Highlights & Improvements (v2.4.0)

* **Atomic Persistence & Path-Boundary Hardening (`src-tauri/src/lib.rs`, `src/lib/fileSave.ts`, `src-tauri/capabilities/default.json`):** Replaced all 7 direct frontend `writeTextFile` calls across `App.vue`, `SynopticView.vue`, `WorkspaceFolderSection.vue`, and `FileTreeNode.vue` with the off-thread Rust `save_file_atomic` command (`.zentauri-tmp-*` temp file + `sync_all` + `tempfile::NamedTempFile::persist`, preserving existing permissions), extended atomic writes and `validate_save_destination` / `authorize_write_destination` checks to `export_pdf`, removed `fs:write-all` in favor of `fs:allow-mkdir`/`allow-remove`/`allow-rename`, filtered `.zentauri-tmp-*` in the workspace watcher, and enforced server-side scope registration on workspace watch, CWD, duplication, and drag-and-drop.
* **WebView Shortcut & macOS Fullscreen `Escape` Hygiene (`src-tauri/src/lib.rs`, `src-tauri/src/macos_escape.rs`, `src/lib/dismissableSurface.ts`):** Added `tauri-plugin-prevent-default` with collision-free flags (`CARET_BROWSING`, `DOWNLOADS`, `SOURCE`, `F3`; release builds additionally block `RELOAD`, `DEV_TOOLS`, `Cmd+R`, `Cmd+Shift+R`, `F12`, `Cmd+Alt+I` while preserving `Find`/`Ctrl+G`, `Print`/`Cmd+P`, `Open`, `Shift+Tab`, and context menus). Added a scoped macOS AppKit `NSEvent` local monitor preventing bare `Escape` from exiting native fullscreen while modals, `ContextMenu`, syntax catalog, tree edits, PDF annotation overlays, or Vim focus are active, plus `Escape` handling in `ContextMenu.vue`.
* **Compose-Keys Documentation & Suppression Hardening (`sanskrit-compose.ts`, `helpContent.ts`, `Settings.vue`, `docs/**/user-guide.md`, `docs/**/roadmap.md`, `BACKLOG.md`):** Added the complete Sanskrit & Hindi IAST Compose-Key reference table and custom OS layout (`IAST-CH`) opt-out notes to In-App Help, Settings, and both User Guides, suppressed triggers inside `--`/`..`, Markdown link targets, HTML tags, URLs, and filesystem paths, and updated Backlog/Roadmap/Architecture docs to v2.4.0.

---

# Release Notes — ZenTauri v2.3.1

ZenTauri v2.3.1 is a patch release fixing uppercase IAST transliteration in Rust, switching the Mode 1 Script Mirror (`Deva ⇄ IAST`) to explicit `《...》` / container-block scoping by default, unifying balanced chevron delimiter stripping for pure IAST without Devanāgarī fonts, adding the `⌥⌘S` shortcut, and upgrading the app header, EditorRibbon, PreviewPaneBar, and split pane to overlap-free responsive layouts down to 320 px iPhone widths.

## Improvements & Fixes (v2.3.1)

* **Rust Uppercase IAST Fix (`src-tauri/src/lib.rs`, `src-tauri/tests/test_features.rs`):** Lowercase `Scheme::Iast` input before invoking `vidyut-lipi` so capitalized IAST terms (`Chandas` → `छन्दस्`, `Gāyatrī` → `गायत्री`, `Śikhariṇī` → `शिखरिणी`) convert cleanly without leaving Latin uppercase initials, while preserving strict case-sensitivity for `Scheme::HarvardKyoto`.
* **Explicit `《...》` Chevrons for IAST & Marked-Scope Default (`scriptMirror.ts`, `PreviewPaneBar.vue`, `App.vue`, `markdown.ts`, `typstConverter.ts`):** Changed the Mode 1 Script Mirror default scope to **`《...》` / Blöcke** (`marked`) so unmarked German prose stays untouched and `Auto` direction detection evaluates only marked spans (`《...》`, `⟪...⟫`, `::: sa|hi|iast`). Balanced non-Devanāgarī chevrons strip delimiters in HTML preview, Standalone HTML, Script Mirror, `:sig[...]`/`:mark[...]`, and Typst PDF while keeping Latin body fonts unchanged and chevrons visible in the editor. Added `⌥⌘S` (`CmdOrCtrl+Alt+S`) to wrap or unwrap `《...》`.
* **Responsive Non-Overlapping Toolbars & Mobile Split (`App.vue`, `PreviewPaneBar.vue`, `EditorRibbon.vue`):** Replaced `absolute` header positioning with a responsive grid/flex header, wrapped `EditorRibbon` and `PreviewPaneBar` controls cleanly via CSS container queries with comfortable touch targets down to `320 px` iPhone screens, and stacked editor and preview vertically below `768 px`.

---

# Release Notes — ZenTauri v2.3.0

ZenTauri v2.3.0 is a minor release adding deterministic **Hindi transliteration (Devanāgarī ⇄ Hindi-IAST, textbook convention)** in both the native Rust backend and the browser JS fallback, a **Sanskrit / Hindi language profile selector** in the Mode 1 Script Mirror, and **Hindi compose-key shortcuts** guarded against Markdown/KaTeX conflicts.

## Highlights & Improvements (v2.3.0)

* **Textbook Hindi Transliteration Engine (`hindi_transliteration.rs`, `hindiTransliteration.ts`, `transliteration.ts`):** Bidirectional Devanāgarī ⇄ Hindi-IAST conversion with full NFC/NFD Nukta normalization (`क़/ख़/ग़/ज़/ड़/ढ़/फ़/य़`), Candrabindu and word-final above-headline Anusvāra tilde nasalization (`hū̃`, `mẽ`, `haĩ`, `nahī̃`, `kỗ`, `ễ`), `ळ`/`ऴ` vs. vocalic `l̥`/`l̥̄` consistency, right-to-left Ohala schwa deletion (preserving monosyllables, consonant clusters, and final `y` after `i/u`), and `:sig[...]`/`:mark[...]` directive protection.
* **Script Mirror Language Profile (`scriptMirror.ts`, `PreviewPaneBar.vue`, `App.vue`):** Added **Auto / Sanskrit / Hindi** selection with `lang: hi|sa` YAML frontmatter auto-detection, per-block `::: hi` / `::: sa` switching, and language-isolated LRU cache keys (`${lang}:${dir}:${chunk}`).
* **Hindi Compose Keys (`sanskrit-compose.ts`):** Added shortcuts for velar nasal (`^n` → `ṅ`), tilde nasal vowels (`~a` → `ã`, `ā~` → `ā̃`, `ī~` → `ī̃`, `ū~` → `ū̃`), Nukta characters (`.g` → `ġ`, `.k` → `ḵ`), textbook vocalic r (`,r` → `r̥`), and loan vowels (`^o` → `ô`, `^e` → `ê`) with automatic suppression inside footnotes (`[^...]`), strikethrough (`~~`), KaTeX math (`$...$` / `$$...$$`), and inline/fenced code.

---

# Release Notes — ZenTauri v2.2.0

ZenTauri v2.2.0 is a minor release introducing a read-only **Deva ⇄ IAST Script Mirror** and **Left/Right Split-Pane Swap (`⇄`)** inside Mode 1 (Markdown Authoring), while preserving a single editable Markdown source of truth.

## Highlights & Improvements (v2.2.0)

* **Read-Only Script Mirror (`scriptMirror.ts`, `PreviewPaneBar.vue`, `App.vue`):** Added a compact preview pane toolbar switching between rendered **HTML** and a live, scroll-synchronized **Deva ⇄ IAST** transliteration view with automatic direction detection (**Auto / Deva → IAST / IAST → Deva**), mixed-text scoping (**Document** excluding `::: de ... :::` / `:de[...]` vs. **`《...》` / Blocks** for `《...》`, `⟪...⟫`, `::: sa`, `::: hi`, `::: iast`), protection for Markdown syntax, generic inline directives (`:name[...]`, `:br`, `:indent`), `markdown-it-attrs`, and HTML entities, cross-run LRU caching with parallel resolution, tab-switch invalidation, and clipboard copy.
* **Left/Right Split-Pane Swap (`⇄`) (`App.vue`, `PreviewPaneBar.vue`):** Toggle column order between Editor and Preview/Script Mirror in Mode 1 with automatic divider drag-direction reversal and persisted layout state.
* **Language & Script-Scope Containers (`containers.ts`, `payer-theme.css`, `typstConverter.ts`, `styles.css`):** Registered neutral `::: de`, `::: sa`, `::: hi`, and `::: iast` containers across Preview, Standalone HTML export, and Typst PDF output (`#block`), plus updated English and German user guides and release notes.

---

# Release Notes — ZenTauri v2.1.4

ZenTauri v2.1.4 is a patch release enabling multi-line and multi-paragraph Devanāgarī chevron rendering (`《...》` / `⟪...⟫`) across preview, HTML export, Typst PDF export, and CodeMirror live preview while restricting chevron styling strictly to Devanāgarī script.

## Improvements & Fixes (v2.1.4)

* **Multi-Line & Multi-Paragraph Chevron Rendering (`markdown.ts`, `typstConverter.ts`, `live-preview.ts`):** Added `multilineSanskritPlugin` (shared by Markdown Preview/HTML Export and Typst PDF Export) and multi-line/section-bounded span tracking in CodeMirror Live Preview so softbreak lines, inline formatting, and multi-paragraph `《...》` / `⟪...⟫` blocks render cleanly instead of leaving literal brackets.
* **Devanāgarī-Only Activation & Mixed-Script Segmentation (`devanagari.ts`, `markdown.ts`, `typstConverter.ts`, `live-preview.ts`):** Restricted chevron activation and `.sanskrit-dev` / Devanāgarī font styling strictly to Devanāgarī script (`splitDevanagariRuns`); non-Devanāgarī chevrons (such as `《rāmaḥ》`) remain untouched as literal text, and mixed blocks style only Devanāgarī runs while keeping Latin/IAST and Arabic numerals in the body font (preserving leading whitespace on outer Typst dandas).
* **Section-Scoped Bracket Auto-Repair (`auto-repair.ts`):** Updated `autoRepairMarkdown` to track `《...》` / `⟪...⟫` balance across multi-line and multi-paragraph sections (outside code fences and section boundaries) instead of closing every line individually while preserving CRLF line endings.

---

# Release Notes — ZenTauri v2.1.3

ZenTauri v2.1.3 introduces a 2-column Tolaria-style Settings dialog with Save/Cancel draft semantics, global `⌘,` / `Ctrl+,` Settings shortcut wiring, a labeled left-aligned AutoSave header switch, and updated philological/architecture backlog entries.

## Improvements & Fixes (v2.1.3)

* **2-Column Settings Dialog (`Settings.vue`):** Redesigned Settings into a 2-column split modal with left section navigation (`Appearance`, `Editor`, `Input & Philology`, `Export & Print`, `Updates & About`), scroll-spy synchronization (`relative` scroll container), grouped settings cards, `role="switch"` toggles, live theme/font preview, and explicit Save/Cancel/Escape draft revert semantics (syncing `syncMode` coherently).
* **Global `⌘,` / `Ctrl+,` Settings Shortcut (`App.vue`, `src-tauri/src/lib.rs`, `helpContent.ts`):** Added idempotent `Cmd+,` / `Ctrl+,` handling in `handleGlobalKeydown` (including inside editor/input elements), added `File > Settings...` on non-macOS platforms alongside the existing macOS app menu entry, and documented the shortcut in `helpContent.ts`.
* **Header AutoSave Label & Placement (`App.vue`):** Moved the Auto-Save pill switch to the left of the save status indicator with an `AutoSave` label separated by a hairline divider.
* **Backlog (`BACKLOG.md`):** Documented planned stages for Hindi-IAST / ISO 15919 support, optional Git integration, and Tolaria-inspired core architecture hardening.

---

# Release Notes — ZenTauri v2.1.2

ZenTauri v2.1.2 is a usability patch release adding a direct Auto-Save header toggle and replacing the wide scrolling Syntax Catalog dropdown with an always-visible searchable popover.

## Improvements & Fixes (v2.1.2)

* **Header Auto-Save Toggle (`App.vue`, `Settings.vue`):** Added a compact on/off switch (`role="switch"`) directly beside the centered Auto-Save indicator, synchronized with `zentauri-settings` and the Settings dialog; re-enabling Auto-Save immediately saves dirty file-backed tabs.
* **Fixed Searchable `+ Syntax ▾` Popover (`EditorRibbon.vue`):** Replaced the wide `<select>` inside the horizontally scrolling ribbon group with a fixed, always-visible `+ Syntax ▾` trigger opening a live-filtered popover with `ArrowUp`/`ArrowDown` (`scrollIntoView`), `Enter`, `Escape`, and click-outside support.

---

# Release Notes — ZenTauri v2.1.1

ZenTauri v2.1.1 is a usability patch release streamlining the Split Mode toolbar toggle and adding bundled KaTeX and Mermaid demo chapters to the Help manual.

## Improvements & Fixes (v2.1.1)

* **Split Mode Toolbar Toggle (`App.vue`):** Removed the redundant `<>` Source Mode button next to the Split Mode icon; the Split Mode button now directly toggles between `split` and `source` views (`aria-pressed`).
* **Bundled KaTeX & Mermaid Demo Chapters (`HelpSystem.vue`, `helpContent.ts`):** Added `src/assets/demos/katex-demo.md` and `src/assets/demos/mermaid-demo.md` (covering all 10 Pele-verified diagram types) into the Help dialog with **Copy Source** and **Open as Tab** actions.

---

# Release Notes — ZenTauri v2.1.0

ZenTauri v2.1.0 introduces desktop ergonomics and navigation enhancements for Markdown Authoring and Comparison workflows.

## Features & Improvements (v2.1.0)

* **Document Outline / TOC Sidebar (`OutlinePanel.vue`, `outline.ts`):** Added a Mode 1 Activity Bar toggle and sidebar panel displaying ATX headings (`H1`–`H6`) while skipping YAML frontmatter and fenced code blocks (respecting fence length), with 1-click jump-to-line in CodeMirror 6.
* **Open Recent (`File > Open Recent`):** Native dynamic submenu tracking up to 10 successfully loaded files (`localStorage` + Rust `update_recent_files` with `Path::is_file()` validation) plus *Clear Recent*.
* **Export Again (`File > Export Again`, `Cmd/Ctrl+Alt+E`):** Per-tab re-export of the last Typst PDF or standalone HTML target without re-opening the save dialog (falls back to the save dialog for tabs without a prior export).
* **Always on Top (`Window > Always on Top`):** Native `CheckMenuItem` in the Window menu to pin the main window above other applications.
* **Cleaner Comparison Mode Activity Bar:** Automatically hides the four document export/print buttons above Settings when `pdf-qa` comparison mode is active.
* **Backlog & Documentation:** Added `PDF -> Markdown Ingest` (`v2.1.0` target) to `BACKLOG.md` and `docs/` roadmaps, and updated the user guides and `README.md`.

---

# Release Notes — ZenTauri v2.0.2

ZenTauri v2.0.2 is a usability and stability patch release improving OS file-open routing, window geometry persistence, and comparison-mode reloading.

## Improvements & Fixes (v2.0.2)

* **Finder / OS File Opening in Authoring Mode:** Double-clicking `.md` / `.markdown` files or importing Office documents (`.docx`, `.odt`, `.rtf`, `.epub`) from Finder now switches automatically to Markdown Authoring (Mode 1) even when Mode 2 or Mode 3 was previously active, while preserving drag-and-drop into Mode 3.
* **Persistent Window Geometry:** Added `tauri-plugin-window-state` (excluding `StateFlags::VISIBLE` for macOS window-hide compatibility, with explicit disk flush on close/quit) to save and restore the last valid window position and size on startup.
* **Comparison Mode Reload Button (`PdfDualViewer.vue`):** Added a Reload button next to `Change...` on both left and right panes to re-read externally updated PDF or Markdown files while preserving the current PDF page.
* **Documentation & Roadmap Alignment:** Updated `BACKLOG.md` and `docs/` status entries for Mode 2/3 and documented the Reload button and window geometry persistence in the user guides.

---

# Release Notes — ZenTauri v2.0.1

ZenTauri v2.0.1 is a maintenance and performance patch release following a holistic architecture review, removing unused dependencies and legacy modules while optimizing live-preview rendering.

## Improvements & Fixes (v2.0.1)

* **Dependency & Bundle Cleanup:** Removed unused NPM dependencies (`highlight.js`, `@codemirror/autocomplete`, `@lezer/highlight`, unused `@codemirror/lang-*` packages, `autoprefixer`) and moved `@types/katex` to `devDependencies`. Removed unused Rust crates (`reqwest`, `pulldown-cmark`) and the retired `parse_outline` command.
* **Legacy Module Removal:** Retired unused legacy components and helpers (`QaReferencePane.vue`, `heading-sync.ts`, `markdown-outline.ts`) superseded by Mode 3 (`PdfDualViewer.vue` + `diffCollation.ts`).
* **Live Preview Hot-Path Optimization (`Preview.vue`):** Replaced per-keystroke string splitting with allocation-free line counting (`countLines()`) and coalesced preview updates via `requestAnimationFrame` with clean unmount cancellation.

---

# Release Notes — ZenTauri v2.0.0

ZenTauri v2.0.0 introduces the 3-Work-Modes architecture for scholarly digital humanities workflows: Markdown Authoring (`⌘1`), Synoptic Master-JSON Edition (`⌘2`), and Dual PDF & Markdown QA / Proofing (`⌘3`) with philological collation diffing, bounding-box annotations, and 1-click AI Review Prompts.

## Features & Enhancements (v2.0.0)

### 🏛️ 3-Work-Modes Architecture & Navigation
* **Dedicated Work-Mode Switcher (`⌘1` / `⌘2` / `⌘3`):** Cleanly separates Markdown Authoring, Synoptic Edition (`book.json`), and Dual QA / Proofing across the header switcher, ActivityBar, and StatusBar badge.
* **Persistent Split-Pane Ergonomics:** Preserves mode state cleanly without cross-mode keyboard shortcut leaks (`SynopticView` visibility guard and timer cleanup).

### 📜 Work-Mode 2: Synoptic Master-JSON Edition (`SynopticView`)
* **Split-Pane Scan Alignment:** Pairs historical reference PDF scans (`hayro_svg`) on the left with structured segment fields (Devanāgarī, IAST, translation, critical apparatus, commentary) on the right.
* **Keyboard Workflow & Sanskrit Transliteration:** Navigate segments via `⌘↑` / `⌘↓`, insert IAST/Danda snippets, run bidirectional Sanskrit transliteration, and save `book.json` via `⌘S`.

### 🔍 Work-Mode 3: Dual PDF & Markdown QA / Proofing (`PdfDualViewer`)
* **Dual Markdown & PDF Collation:** Compare two PDFs (`hayro_svg` vector rendering) or two Markdown files (toggleable between rendered scholarly preview and raw source) side-by-side, with full SWAP support and synchronized scrolling (`%` / `Page` / `Off`).
* **Philological Collation Diff (`diffCollation.ts`):** Highlights word substitutions, additions, deletions, and intra-word diacritic variations (e.g. `samskrtam` ⇄ `saṃskṛtam`) using semantic Birchville CSS classes while preserving Markdown block and inline syntax (`#`, `**`, etc.).
* **Bounding-Box Annotations & 1-Click AI Review Prompt:** Draw normalized bounding-box overlays on PDF pages, manage findings in the Proofing Drawer, export JSON annotations, or copy a structured AI Review Prompt (including collation diff stats) to the clipboard.
* **Security & Stability:** Added safe link interception in rendered Dual Markdown previews (`openUrl` / external browser target) and bounded Myers diff (`MAX_MYERS_D`) with single-pass word similarity calculation.

---

# Release Notes — ZenTauri v1.9.1

ZenTauri v1.9.1 is a high-performance rendering and scholarly authoring update delivering synchronous Mermaid diagram compilation via Pele, substantial bundle size reduction, full diagram embedding in standalone HTML exports, and in-editor Sanskrit compose-key shortcuts.

## Features & Enhancements (v1.9.1)

### ⚡ Synchronous Mermaid Diagram Rendering via Pele (`pele.run`)
* **Zero-Lag Diagram Compilation:** Replaced the external 2.5 MB `mermaid` library with the zero-dependency `pele` renderer (`^1.13.0`). Diagrams are now compiled synchronously directly inside the `markdown-it` pipeline without asynchronous DOM mutations, debounce delays, or preview flicker.
* **Bundle Reduction (~2.5 MB):** Removed over 80 sub-dependencies and 20+ asynchronous vendor chunks (`mermaid.core.js`, `cytoscape.esm.js`, `cynefin.js`, `architectureDiagram.js`), dramatically reducing memory footprint and build times.
* **Instant Birchville Theming via CSS Custom Properties:** Mapped `--pele-*` diagram styling variables (`--pele-bg`, `--pele-fg`, `--pele-surface`, `--pele-border`, `--pele-accent`, etc.) directly to Birchville Scholarly Synthesis palettes. Theme switching between Warm Ivory (`#fcf9f2`) and Candlelight Dark (`#0a1628`) is instantaneous without diagram recalculation.
* **Offline Standalone HTML Export Parity:** Fully resolved diagram export in `htmlExporter.ts`. Inline vector SVGs are embedded directly into generated HTML documents, rendering without script requirements under strict Content Security Policy (`script-src 'none'`).
* **VitePress Docs Integration:** Updated documentation portal (`docs/.vitepress/theme/index.ts`) to render all diagrams synchronously using Pele.

### 🕉️ In-Editor Sanskrit Compose-Key Shortcuts (CodeMirror 6)
* **Native Flow Transliteration:** Introduced a native CodeMirror 6 `EditorView.inputHandler` extension (`sanskrit-compose.ts`) allowing authors to type scholarly IAST diacritics in running text without switching OS keyboard layouts.
* **Intuitive Character Sequences:**
  * Macrons: `-a` => `ā`, `-A` => `Ā`, `-i` => `ī`, `-I` => `Ī`, `-u` => `ū`, `-U` => `Ū`
  * Underdots: `.r` => `ṛ`, `.R` => `Ṛ`, `.l` => `ḷ`, `.L` => `Ḷ`, `.m` => `ṃ`, `.M` => `Ṃ`, `.h` => `ḥ`, `.H` => `Ḥ`, `.t` => `ṭ`, `.T` => `Ṭ`, `.d` => `ḍ`, `.D` => `Ḍ`, `.n` => `ṇ`, `.N` => `Ṇ`, `.s` => `ṣ`, `.S` => `Ṣ`
  * Palatals & Special: `~n` => `ñ`, `~N` => `Ñ`, `'s` => `ś`, `'S` => `Ś`
  * Long vocalic liquids: `~r` => `ṝ`, `~l` => `ḹ`, `-ṛ` => `ṝ`, `-ḷ` => `ḹ`
* **Transactional Undo Support:** Integrated into CodeMirror's transaction history (`userEvent: "input.compose.sanskrit"`). Pressing `⌘Z` / `Ctrl+Z` immediately restores the raw characters (e.g. `.r`).
* **Settings & Dynamic Reconfiguration:** Added a toggle in Settings (*Sanskrit Compose-Keys*) backed by local storage persistence and dynamic CodeMirror compartment reconfiguration.

---

# Release Notes — ZenTauri v1.9.0

ZenTauri v1.9.0 is a major minor-feature release introducing bidirectional Sanskrit transliteration toggles with anti-nesting unwrap logic, Birchville Scholarly Synthesis 3-pillar fontstack harmonization, hardened inline formatting for symmetrical and asymmetrical delimiters, and institutional-grade secret & credential guards.

## Features & Enhancements (v1.9.0)

### 🕉️ Bidirectional Transliteration Toggles & Anti-Nesting Logic
* **Smart Citation & Formatting Toggles:** The formatting ribbon's Sanskrit chevrons (`《Skt》`), signal red highlights (`:sig[...]`), math formulas (`$...$`), and text styling (`**bold**`, `*italic*`) now feature intelligent toggle-and-unwrap capabilities. Clicking on an already wrapped selection or with a collapsed cursor inside formatted text cleanly removes delimiters without creating nested duplicates (e.g. preventing `《《text》》`).
* **Balanced Line Delimiter Scanner:** Implemented a robust left-to-right paired line scanner for symmetrical delimiters (`**`, `$`, `` ` ``, `~~`), ensuring reliable toggling and unwrapping across multiple formatted segments on the same line.
* **Non-Closing Snippet Guard:** Explicitly restricted inline toggle logic to paired wrappers (`after.length > 0`), ensuring prefixes such as headings (`# `), quotes (`> `), and tables are cleanly inserted without triggering inadvertent word-level unwraps.

### 🏛️ Birchville Scholarly Synthesis 3-Pillar Fontstack
* **STIX Two Text Standardization:** Elevated `STIX Two Text` as the canonical primary serif and IAST font across ZenTauri, replacing legacy or inconsistent fonts (*Source Serif 4*, *EB Garamond*, *Gentium Plus*). Bundled `@fontsource/stix-two-text` weights (400, 400i, 600, 600i, 700, 700i) in the core bundle for offline standalone execution.
* **3-Pillar Typographic Hierarchy:** Aligned all editor panes, markdown previews, VitePress documentation portals, and standalone HTML exports to Birchville's official 3-pillar standard:
  1. *UI Chrome:* `Inter`, system UI font fallback.
  2. *Scholarly Edition / IAST / Devanāgarī:* `STIX Two Text`, `Murty Sanskrit`, `Noto Serif Devanagari`, `Kohinoor Devanagari`, `serif`.
  3. *Code / Metrik:* `ui-monospace`, `SFMono-Regular`, `Menlo`, `Monaco`, `monospace`.
* **Typst PDF Export Parity:** Updated font definitions in `typstConverter.ts` to prioritize `STIX Two Text` and modern Devanāgarī fallbacks.

### 🛡️ Institutional Secret & Credential Protection
* **Standardized .gitignore Guards:** Enforced repository-level exclusion for environment files (`.env`, `.env.*`), private keys (`*.pem`, `*.key`, `*.p12`, `id_rsa*`), and auth credentials (`credentials.json`, `secrets.json`).
* **Client-Side Pre-Commit Hook & GitHub Push Protection:** Integrated global client-side secret guards with `gitleaks` and activated GitHub Secret Scanning & Push Protection across the Birchville organization.

---

# Release Notes — ZenTauri v1.8.2

ZenTauri v1.8.2 is a reliability and authoring refinement release delivering macOS Option shortcut resilience, isolated undo/redo scoping, robust transliteration nested bracket handling, and VitePress container syntax alignments.

## Fixes & Enhancements (v1.8.2)

### ⌨️ macOS Option Shortcut Resilience
* **Physical Keycode Fallback:** Checked physical keyboard event codes (`KeyP`, `KeyD`, `KeyH`) in `handleGlobalKeydown`, preventing macOS Option diacritic symbol mapping (e.g. `π`, `∂`) from dropping `⌘⌥P`, `⌘⌥D`, and `⌘⌥H`.

### 🛡️ Undo / Redo Scoping & State Reset
* **Input-Aware Global Keymap:** Global undo/redo and repeat shortcuts are strictly suppressed when focus resides within active `<input>`, `<textarea>`, or CodeMirror instances, preventing unintentional buffer rollbacks.
* **Deterministic Tab Cache Invalidation:** Editor tab switches and buffer updates deterministically reset `lastHistoryStatus` to eliminate stale history synchronization.

### 🕉️ Transliteration Engine Hardening
* **Nested Bracket Depth Scanner:** Replaced lazy regular expressions in `transformPreservingDirectives` with a depth counter to parse nested directives like `:sig[dharma [kṛṣṇa] vidyā]` without corrupting inner tags or outer text.
* **Unified Transliteration Wrapper:** Consolidated IAST and Harvard-Kyoto transliteration into a single internal handler and added non-silent `console.warn` diagnostics for Tauri IPC fallback scenarios.
* **Word Boundary Detection:** Automatic Sanskrit word detection under the cursor for instant bidirectional transliteration in Vim and standard editing modes.

### 📦 Container Alignment & Snippet Bar
* **VitePress Container Parity:** Aligned custom container tokens with standard VitePress containers and eliminated duplicated `.custom-block` class inheritance.
* **Automatic Bracket Insertion:** Container snippet insertions from the editor ribbon and markdown cheat sheet automatically insert title brackets `[]`.

### 📄 Typst PDF Export Parity
* **Exact Container Token Matching:** Scoped info-box style mappings in `typstConverter.ts` to exact name tokens, preventing unintended styling of compound container names.

---

# Release Notes — ZenTauri v1.8.1

ZenTauri v1.8.1 is an authoring and usability release adding native file duplication across context menus, the application menu, and keyboard shortcuts (`⌘⇧D`), command repetition (`⌘Y` / `Ctrl+Y`), and high-contrast accessibility enhancements in the software update dialog.

## Fixes & Enhancements (v1.8.1)

### 📄 Duplicate File Workflow & Native Tauri Integration
* **Multi-Entry Context & Menu Integration:** Added „Duplicate File“ to the file explorer tree context menu, editor tab header context menu, and the native Tauri `File` application menu.
* **Keyboard Shortcut (`⌘⇧D` / `Ctrl+Shift+D`):** Instantly duplicates the currently active file buffer.
* **Auto-Save Buffer Flush:** Any unwritten editor modifications in dirty tabs (`isDirty: true`) are flushed to disk before duplicating.
* **Pure-Rust File Duplication Engine:** Native Rust IPC handler `duplicate_file_item` with incremental collision resolution (`<name>_copy.<ext>`, `<name>_copy_2.<ext>`), strict system/root path protection (`is_system_or_user_root`), workspace SQLite index sync, and automatic file tree reload.

### ⌨️ Repeat Last Command & Redo (`⌘Y` / `Ctrl+Y`)
* **Dual-Action Command Repeat:** Pressing `⌘Y` / `Ctrl+Y` or clicking the toolbar repeat button executes `redo(view)` if previous actions were undone; otherwise repeats the last explicit wrap, snippet insertion, or transliteration action with recursion guards.
* **Formatting Hotkeys:** Added native CodeMirror keymap bindings for `⌘B` / `Ctrl+B` (Bold) and `⌘I` / `Ctrl+I` (Italic).

### 🎨 Software Update Dialog High-Contrast Accessibility
* **Theme-Semantic Color Tokens:** Replaced fixed amber and light-yellow text tokens with semantic tokens `text-app-text` and `text-app-text-muted`, guaranteeing WCAG AAA contrast across all light/dark themes and OS appearance combinations.
* **Version Badge Styling:** Restyled version chips with clean borders and high-contrast amber accents.

### 🛡️ System Path Guarding
* **Path Sanitization:** Added non-string type guards to `isProtectedSystemPath` in `src/App.vue`.

---

# Release Notes — ZenTauri v1.8.0

ZenTauri v1.8.0 integrates a native pure-Rust document ingest engine powered by `docling-rs`, enabling direct conversion of Microsoft Word (`.docx`), OpenDocument Text (`.odt`), and rich text formats into clean, archivable Markdown with window drag-and-drop, import notice dialogues, and the STIX Two Text scholarly fontstack.

## Fixes & Enhancements (v1.8.0)

### 📄 Native Office Document Ingest (`docling-rs`)
* **Pure-Rust Ingest Pipeline:** Integrated `docling` (v2.55) without Python, Pandoc, or LibreOffice dependencies. Directly parses and converts `.docx`, `.odt`, `.rtf`, `.epub`, `.pptx`, and `.xlsx` into clean, standard-compliant Markdown.
* **Safe Import Buffer & Original File Safety:** Converted documents open in a new editor tab (`<filename>.md`) marked as unsaved (`isDirty: true`), ensuring the original binary file on disk is never overwritten.
* **Pre-Import Confirmation Dialog:** Added native dialog prompts notifying users about Markdown conversion specifics, omission of complex proprietary page layouts, and markdown-only storage.
* **Window-Wide Drag & Drop:** Wired `getCurrentWebview().onDragDropEvent` in `src/App.vue` for direct drag-and-drop from macOS Finder into ZenTauri.
* **Unicode NFC & Control Character Sanitizing:** Automatic Unicode NFC normalization (essential for Sanskrit IAST diacritics and Devanāgarī ligatures) and stripping of soft hyphens (`\u{00ad}`), zero-width spaces (`\u{200b}`), and BOM (`\u{feff}`).

### 🏛️ Typography & Scholarly Standards
* **Birchville Scholarly Fontstack (Böhtlingk Standard):** Adopted `STIX Two Text` across Typst export and CSS for native OpenType small caps with IAST diacritics.
* **Workspace Indexing & File Associations:** Added `.docx` and `.odt` indexing to embedded SQLite database (`src-tauri/src/db.rs`) and registered macOS `fileAssociations` in `tauri.conf.json`.
* **Toolbar Balloon Tooltip De-duplication:** Removed redundant native HTML `title` attributes on toolbar buttons to eliminate duplicate overlapping tooltips on hover.

---

# Release Notes — ZenTauri v1.7.1

ZenTauri v1.7.1 upgrades the markdown rendering engine to `markdown-it-extensible` v1.4.2, adding support for table linebreaks adjacent to word characters and preceding numbers/classes, and synchronizes the native Typst PDF converter with identical table-scoped formatting rules.

## Fixes & Enhancements (v1.7.1)

### 🧩 Markdown Engine & Typst PDF Parity
* **markdown-it-extensible v1.4.2 Upgrade:** Relaxed `:br` lookbehind in tables so linebreaks directly adjacent to text (e.g. `Wurzel:br⟪धाtu⟫`) and directly preceding numbers or verb classes (`:br5 P`) are parsed into `<br>`. Negative lookarounds ensure that words (`:breakfast`, `:br_var`) and multi-colons (`::br`) are never converted.
* **Typst Table Linebreak & Indent Parity:** Aligned `src/lib/typstConverter.ts` with the extensible parser standard. Substitutions for `:br` (`\ `) and `:indent` (`#h(2em)`) are now strictly scoped to table environments (`inTable`), preventing unintended transformations in standard paragraphs and preserving Typst escape rules.

---

# Release Notes — ZenTauri v1.7.0

ZenTauri v1.7.0 introduces external PDF CLI argument and macOS Finder context menu ("Open With...") launch integration, automatic comparison slot assignment, system file associations for PDF documents, and batched cold-start IPC synchronization.

## Fixes & Enhancements (v1.7.0)

### 📄 External PDF Launch & Slot Assignment
* **CLI & Argument Routing:** Passing PDF paths as arguments to ZenTauri automatically activates Dual PDF QA Mode (`pdf-qa`) and populates the comparison slots: 1 PDF loads directly into the left reference slot (`[1] Ref`), 2 PDFs load into left (`[1] Ref`) and right (`[2] Comp`) slots respectively, and additional PDFs (>2) are ignored.
* **macOS Finder Context Menu ("Open With..."):** Added `.pdf` (`com.adobe.pdf`) to macOS application bundle `fileAssociations` with role `Viewer`, enabling direct multi-file selection and opening from the Finder and Dock drag-and-drop.
* **Cold-Start IPC Synchronization:** Implemented `open-files-batch` in the Rust backend with atomic `frontend_ready` tracking in `PendingOpenFiles`, preventing duplicate tab creation and race conditions between macOS `RunEvent::Opened` and initial Vue mounting.
* **Targeted PDF Slot Re-render Prevention:** `loadPdfPair` verifies path and error state per slot, preserving scroll position and rendered SVG cache when only one slot changes.

---

# Release Notes — ZenTauri v1.6.1

ZenTauri v1.6.1 is a stability and bugfix release hardening bidirectional scroll synchronization across the Markdown split view and the Dual PDF QA viewer, ensuring strictly monotonic line-mapping, and stabilizing page navigation.

## Fixes & Enhancements (v1.6.1)

### 🔄 Bidirectional Scroll Synchronization
* **Active Scroller Ownership:** Re-architected scroll ownership (`setActiveScroller`) with 200ms debouncing across `Editor.vue`, `Preview.vue`, and `PdfDualViewer.vue`. Echo events from programmatic scrolling are completely blocked from feeding back to the initiator.
* **Immediate RAF Cancellation:** Switching active panes immediately cancels any pending animation frame (`editorSyncRaf` or `previewSyncRaf`) of the counterpart, preventing late frame overrides.
* **Strict Monotonic Line Mapping:** Filtered duplicate block tags and excluded trailing footnote sections (`.footnotes`) in `Preview.vue` to ensure strictly ascending source-line progression, mathematically guaranteeing binary search stability in `scrollToFractionalLine`.
* **Smooth End-of-Document Interpolation:** Symmetrized fractional line calculation past the final document heading up to `sourceLineCount`, preventing scroll drift in the bottom section.
* **True Percentage Mode Execution:** Correctly routes to `scrollToRatio` in both panes when percentage mode (`%`) is active.
* **Deterministic Dual PDF Page Navigation:** Aligned `scrollToPageCard` with instant container offset scroll, eliminating asynchronous smooth-scroll races that corrupted current page counters.

---

# Release Notes — ZenTauri v1.6.0

ZenTauri v1.6.0 introduces the dedicated **Dual PDF QA Mode** (Modus 3) for vector synchronous PDF comparison and proofing, deep file explorer integration for multi-document workflows, complete alignment with the strategic 3-Work-Modes architecture, consistent filename handling between tabs and tree views, and critical typing and input-handling hardening across the editor.

## Fixes & Enhancements (v1.6.0)

### 📄 Dual PDF QA Mode (Vector PDF Proofing Suite)
* **Synchronized Dual PDF Viewer (`PdfDualViewer.vue`):** High-performance side-by-side vector PDF proofing suite rendering crisp vector graphics via `hayro_svg`. Supports both single-page flip layout and vertical continuous scroll view.
* **Intelligent Scroll Synchronization:** Selectable lockstep sync modes: *Percentage (%)* for proportionally aligned scrolling across documents with different lengths, *Page (P)* for synchronized page-by-page stepping, or *Off* for independent exploration.
* **Zoom & Pane Controls:** Interactive zoom scaling (40% to 250%), fit-to-width mode, document swap (SWAP), and fluid draggable split-pane divider.
* **Keyboard Navigation Isolation:** Global shortcut stepper (`ArrowLeft`/`PageUp` and `ArrowRight`/`PageDown`/`Space`) strictly scoped to the active PDF viewer without interfering with CodeMirror text editing.

### 📁 File Explorer & Workspace Integration
* **Dedicated Open PDFs Section:** Added an "Open PDFs" group to the file explorer sidebar displaying loaded comparison slots (`[1] Ref` and `[2] Comp`), file names, directory badges, and direct actions (reveal in Finder, unload slot).
* **Direct PDF File Opening:** Selecting or dragging any `.pdf` file in the workspace file tree automatically opens it in the Dual PDF QA viewer.
* **Consistent Filename Display:** File tree nodes strictly render actual file names on disk (`node.name`) instead of replacing them with document H1 headings, ensuring 100% optical consistency with editor tabs.
* **Real-Time Rename & Delete Synchronization:** Renaming or moving files in the explorer immediately updates matching open tabs (`path` and `title`). Deleting a file detaches the tab into a safe untitled buffer without discarding editor contents.

### 🏛️ Strategic 3-Work-Modes Architecture Alignment
* **Focused Mode Switcher:** Streamlined view navigation to the 3 canonical work modes: `Source (<>)`, `Split ([ | ])` with heading scroll synchronization, and `Dual PDF QA ([ 📄 ])`.
* **Cleaned Native Menus:** Updated native macOS menu shortcuts (`Cmd+3` directly activates Dual PDF QA Mode) and archived legacy text-only reference comparison (`qa-2col`) into the backlog.
* **Pure English App UI:** Standardized all UI components, buttons, tooltips, and status bar indicators to English, maintaining bilingual (DE/EN) editions for documentation and user guides.

### 🔒 Code Integrity & Type Hardening
* **Safe Auto-Repair Dispatch:** Corrected `auto_repair` menu handler to safely unwrap `AutoRepairResult.repaired` and set tab dirty state.
* **Type-Safe Standalone HTML Export:** Synchronized `generateStandaloneHtml` options across Save As and export commands.
* **Universal Portability:** Eliminated machine-specific absolute path references in session recovery fallback.

---

# Release Notes — ZenTauri v1.5.0

ZenTauri v1.5.0 is a feature-rich minor release introducing a comprehensive formatting ribbon above the editor (`EditorRibbon.vue`), offline-ready standalone HTML export with embedded Birchville Scholarly Synthesis styles, multi-MIME HTML clipboard copy, Typst PDF export hardening for math variables and currencies, and a clean separation between view controls and export workflows.

## Fixes & Enhancements (v1.5.0)

### 🎀 Dedicated Editor Formatting Ribbon
* **Structured Tool Groups:** Added an interactive editor ribbon providing one-click insertion for headings (`H1`-`H3`), typography (bold, italic, strikethrough, inline code), structure (blockquotes, bullet lists, numbered lists, task lists, tables), scholarly didactic boxes (`grammar-box`, `warning-box`, `verse-box`, `note-box`), Sanskrit citation chevrons (`《...》`), signal highlights (`:sig[...]`), and KaTeX inline math (`$...$`).
* **Complete Syntax Reference Dropdown:** Integrated categorized dropdown select providing instant access to all containers and directives from `markdown-it-extensible`.
* **Transliteration Toggles:** Quick-action ribbon triggers for IAST ⇄ Devanāgarī (`Cmd+Alt+D` / `F4`) and Harvard-Kyoto ⇄ Devanāgarī (`Cmd+Alt+H` / `Shift+F4`).

### 🌐 Standalone HTML Export & Multi-MIME Clipboard Copy
* **Offline-Ready Standalone HTML Export (`Cmd/Ctrl+Shift+H`):** Generates self-contained HTML5 documents with embedded Birchville Scholarly Synthesis CSS and KaTeX stylesheets (`generateStandaloneHtml`) for portable offline viewing and archiving.
* **HTML to Clipboard (`Cmd/Ctrl+Shift+C`):** Multi-MIME clipboard support (`copyHtmlToClipboard`) writing both `text/html` (for rich-text pasting into Word, Mail, or CMSs) and `text/plain` (raw source) with automatic fallback and floating toast feedback.
* **Activity Bar Actions:** Dedicated bottom action buttons for HTML export and clipboard copying.

### 📄 Typst Native PDF Export (Math & Currency Hardening)
* **Typst Math Built-in Whitelist:** Comprehensive catalog of Typst functions, operators, relations, and Greek letters (`TYPST_MATH_BUILTINS`).
* **Automatic Identifier Quoting:** Auto-quotes multi-letter units and currencies (`USD`, `EUR`, `CHF`, `Total`, `kg`) outside quotes in math mode, completely eliminating fatal Typst `unknown variable: <ID>` errors.
* **LaTeX Text & Font Macro Normalization:** Resolves `\text`, `\mathrm`, `\operatorname`, `\mbox`, `\textbf`, and `\textit` before fraction expansion, preventing nested curly brace collision in `\frac`.
* **Delimiter & Fraction Cleanup:** Automatically removes obsolete `\left` and `\right` delimiter prefixes (handled natively by Typst) and iteratively resolves nested fractions.

### 🧹 UI Streamlining & Cheatsheet Alignment
* **Focused View Mode Header:** Removed export controls from the top header toolbar, keeping it strictly dedicated to view and presentation options (Source, Split, 2-Col QA, 3-Col QA, Scroll-Sync, SWAP, Vim Mode).
* **Cheatsheet & Snippet Alignment:** Synchronized cheatsheet catalog and snippets with `markdown-it-extensible` v1.4.0, removing obsolete legacy containers and aligning callout names with VitePress defaults.

---

# Release Notes — ZenTauri v1.4.0

ZenTauri v1.4.0 introduces the didactic v2 standard and core containers from `markdown-it-extensible` v1.4.0, including `warning-box` (scholarly terracotta) and `verse-box` (metrical texts/Ślokas), seamless graceful aliasing for legacy containers, a single-source-of-truth container architecture, and robust Typst PDF export enhancements.

## Fixes & Enhancements (v1.4.0)

### 🎨 Didactic v2 Standard & Scholarly Containers
* **`::: warning-box` Container:** Added official didactic warning callout for traps and guidance styled in Birchville Scholarly Terracotta (`#ea580c` border, `#fff7ed` warm peach / `#361e04` dark).
* **`::: verse-box` Container:** Added specialized container for Ślokas, Mantras, reading texts, and metrical schemas with centered text flow and preserved line breaks (`white-space: pre-line`).
* **Graceful Aliasing:** Transparent backward compatibility for existing documents: `important` renders as `.warning-box`, `compact` renders as `.verse-box`, and `literatur-box` / `literatur` renders as `.note-box`.
* **Theme Styling:** Full Light Mode, Candlelit Dark Mode, Solarized Dark, Dracula, and TokyoNight styling in `src/payer-theme.css`.

### 🏗️ Architecture & Single Source of Truth
* **Central Container Registry (`containers.ts`):** Created `src/lib/containers.ts` as the single source of truth for all container definitions, eliminating quadruple redundancy across parser, auto-repair, and Typst converter.
* **Dead Code Cleanup:** Cleaned up unused legacy containers (`gaga-box`) across the entire codebase.

### 📄 Typst Native PDF Export
* **Flexible Container Bracket Parsing:** Added robust matching for containers with and without spaces before bracket titles (`::: box [Title]` and `::: box[Title]`).
* **Length-based Sorting:** Sorted container matchers descending by name length to prevent prefix shadowing (`grammar-box` shadowing `grammar-box2`).
* **Visual Palette Alignment:** Matched Typst background and stroke colors to Birchville palette for `warning-box` and `verse-box`.

### ⚡ Performance & Editor UI
* **Rendering Pipeline Optimization:** Disabled redundant container nesting passes in `extensiblePlugin` (`autoNesting: false`), leveraging the pre-render auto-repair pass and render cache.
* **Quick-Insert Toolbar & Cheatsheet:** Added `::: warning-box` and `::: verse-box` directly to the quick-insert toolbar in `App.vue` and the syntax cheatsheet modal.

---

# Release Notes — ZenTauri v1.3.4

ZenTauri v1.3.4 is a reliability and error-recovery patch release introducing a dual-track download mechanism with resilient manual fallback links, updater error-state recovery, Settings version binding fixes, repository URL alignment, and CI/CD pre-flight asset verification.

## Fixes & Enhancements (v1.3.4)

### 🔄 Dual-Track Updater & Error Recovery
* **Dual-Track Download Mechanism:** Added dedicated browser download buttons (`openReleasePage`) linking to GitHub Releases in both `UpdateNotification.vue` and `Settings.vue`. If the in-app Tauri updater encounters an installation or permission failure, users are never trapped and can immediately download the installer/DMG in their browser.
* **Updater Error State Recovery:** Display a prominent recovery button ("Im Browser herunterladen ↗") whenever update checks or installations encounter network errors or filesystem permissions issues.
* **Settings Version Variable Binding:** Resolved missing `updateVersion` ref binding in Settings template, ensuring version strings render reliably in the release notes view.

### 🌐 Links & CI/CD Hardening
* **Repository & Documentation Links:** Updated all VitePress documentation and social links from deprecated `marcodem/zentauri` to `birchville-org/zentauri`.
* **CI/CD Manifest Pre-flight Verification:** Added automated pre-flight URL verification (`curl -fsIL`) to the release workflow's `manifest` job, ensuring all platform asset URLs exist before uploading `latest.json`.

---

# Release Notes — ZenTauri v1.3.3

ZenTauri v1.3.3 is a security and stability maintenance release featuring strict workspace boundary enforcement, SQL wildcard query protection, XSS and UI spoofing sanitization, Typst PDF relative image path resolution, and graceful tray application shutdown.

## Fixes & Enhancements (v1.3.3)

### 🔒 Security & Sandbox
* **Workspace Boundary Verification:** Enforced strict workspace boundaries (`is_within_known_workspace`) for all filesystem mutations (`move_file_item`, `duplicate_file_item`, `delete_file_item`), preventing path traversal outside mounted workspaces.
* **Cross-Device Move Error Propagation:** Refactored cross-device move operations to ensure atomic behavior and robust error propagation upon cleanup.
* **SQL LIKE Wildcard Escaping:** Escaped LIKE query wildcards (`_` and `%`) in directory synchronization and search routines to prevent unintended pattern matches.
* **XSS & Phishing Prevention:** Configured DOMPurify with strict `FORBID_TAGS` (`style`, `form`, `input`, `button`, `textarea`, `select`) to eliminate UI spoofing and phishing vectors.
* **CSP Streamlining:** Removed deprecated custom URI schemes (`zen:`, `zen-asset:`) from Content Security Policy and link resolvers.

### ⚡ Core Functionality & PDF Export
* **Typst PDF Image Path Resolution:** Passed active document's base directory to Typst converter, correctly resolving relative image paths into absolute paths for reliable PDF compilation.
* **Graceful Tray Shutdown:** Wired system tray quit menu to dispatch `request-app-quit`, flushing debounced auto-saves and saving modified tabs before process exit.
* **File Explorer Validation:** Added path separator and collision validation for file renaming operations, preventing accidental file overwrites.
* **CI/CD Quality Gate:** Added automated pre-release quality gate (`check` job) to validate linter, type checks, unit tests, and backend tests prior to building release binaries.

---

# Release Notes — ZenTauri v1.3.2

ZenTauri v1.3.2 is a security and stability patch release upgrading the shared `markdown-it-extensible` engine to v1.3.2, introducing AST token streaming for Sanskrit markup, container title XSS sanitization, nesting stack protection, and directive parsing enhancements.

## Fixes & Enhancements (v1.3.2)

### 🔒 Security & Sandbox
* **Container Title Escaping:** Container titles in brackets (`::: box [Title]`) are strictly sanitized via `md.utils.escapeHtml()`, eliminating XSS vectors on AST level.
* **Sanskrit Token Streaming:** Converted Sanskrit brackets (`《...》` / `⟪...⟫`) from raw HTML injection (`html_inline`) to native token streaming (`span_open`, `text`, `span_close`), ensuring enclosed text is escaped safely.
* **Attribute & Tag Injection Protection:** Custom inline directives and containers validate CSS class names and HTML tags against strict whitelists (`ALLOWED_INLINE_TAGS`).

### 🧩 Core Rendering & Syntax Hardening
* **Engine Update:** Upgraded shared `markdown-it-extensible` engine to v1.3.2 and `markdown-it-container` to v4.0.0.
* **Directive False-Positive Prevention:** Added lookbehind protection `(?<![\w:-])` and letter prefix `:[a-zA-Z]` to prevent false-positive directive matches on time expressions (e.g. `10:30[Uhr]`) or code accesses (`data:field[0]`).
* **Nested Bracket Directives:** Inline directives now fully support nested brackets in payload (e.g. `:[sig][Reference [42]]`).
* **Nesting Stack Protection:** Unknown container openers are isolated so they no longer prematurely close outer known scholarly containers.
* **Single-Line Code Fences:** Fixed code-fence toggling on single-line code blocks.

### ⚡ Performance & Platform
* **Webview Optimization:** Passed `configFile: false` to disable synchronous `markdown-it-extensible.json` filesystem probing in the UI thread.
* **Repository Alignment:** Harmonized all documentation, download, and update endpoints with the `birchville-org` organization.

---

# Release Notes — ZenTauri v1.3.1

ZenTauri v1.3.1 is a patch release focusing on UI/UX refinements in the File Explorer, ensuring a cleaner layout on ultra-wide screens and robust handling of long filenames.

## Fixes & Enhancements (v1.3.1)

### 📂 File Explorer Layout Refinements
* **Constrained Sidebar Width:** Implemented a sensible maximum width for the sidebar (clamped at 480px), preventing layout breakage on ultra-wide displays while still allowing manual resizing up to the maximum limit.
* **Horizontal Scrolling for Long Filenames:** Enabled horizontal scrolling for file tree entries and open tabs, ensuring that long filenames and deep folder hierarchies are fully legible without wrapping or breaking the layout.
* **Sticky Action Headers:** Folder headers and action icons (such as "New File" and "Refresh") now use sticky positioning, ensuring they remain visible and accessible even when scrolling horizontally through deeply nested trees.

---

# Release Notes — ZenTauri v1.3.0

ZenTauri v1.3.0 brings scholarly markdown enhancements including **academic footnotes** with bidirectional anchor navigation, **definition lists** for domain glossaries, syntax reference updates, full bilingual documentation with roadmap separation, and Birchville portal navigation integration.

## Highlights & Key Features (v1.3.0)

### 📝 Scholarly Markdown Extensions
* **Academic Footnotes (`markdown-it-footnote`):** Support for numeric citations (`[^1]`), named keys (`[^ref]`), footnote divider styling, and bidirectional anchor jumping back to text (`↩`).
* **Definition Lists (`markdown-it-deflist`):** Semantic `<dl>`, `<dt>`, and `<dd>` structures for clean terminology definitions and scholarly glossaries.
* **Syntax Cheatsheet Integration:** Quick-insert snippet buttons and reference guide entries in `syntax-cheatsheet.ts`.
* **Welcome Document Demonstration:** Built-in default document showcases footnotes and definition lists out of the box.

### 🌐 Bilingual Documentation & Ecosystem
* **English & German VitePress Docs:** Full English default documentation and German (`/de/`) localization with synchronized navigation.
* **Roadmap & Backlog Delineation:** Clean separation between currently implemented features and future architectural roadmap items.
* **Birchville Portal Linkage:** Top-left tree crest links directly to `https://birchville.org` across all portal pages.

---

# Release Notes — ZenTauri v1.2.0

ZenTauri v1.2.0 is a major minor-feature release introducing the **QA Reference Dual-Document Mode** with intelligent heading-based scroll synchronization, automatic bilingual corpus detection, bidirectional **Harvard-Kyoto (HK) & IAST Sanskrit transliteration**, tag-safe directive conversions, an interactive Birchville status bar, and deep visual polish aligned with the Birchville „Scholarly Synthesis“ standard.

## Highlights & Key Features (v1.2.0)

### 📖 QA Reference Dual-Document Mode & Heading Sync
* **Side-by-Side Reference Pane (`QaReferencePane.vue`):** Dedicated dual-pane comparison view supporting 2-column (Reference vs. Editor) and 3-column layouts (Reference, Editor, Live Preview) for comparative scholarly reading, translation, and editorial review.
* **Intelligent Heading Scroll Synchronization (`heading-sync.ts`):** Matches Markdown headings (`#`, `##`, `###`) between source and reference documents to prevent scroll drift across asymmetrical translations (e.g. Sanskrit root verses vs. elaborated commentary). Modes: *Sync: Header*, *Sync: Percentage*, *Sync: Off*.
* **Instant Column Swap:** One-click SWAP control to interchange reference and editor documents without resetting scroll coordinates or editor cursor state.
* **Automatic Language Version Matching (`language-detector.ts`):** Heuristic detector that discovers matching language siblings across directory conventions (`/de/` ↔ `/en/`) and file naming suffixes (`_de.md` ↔ `_en.md`).

### 🕉️ Harvard-Kyoto & IAST Sanskrit Transliteration
* **Harvard-Kyoto Scheme Support:** Full bidirectional transliteration between Harvard-Kyoto (HK) and Devanāgarī alongside existing IAST workflows.
* **Dedicated Global Shortcuts:** Keyboard bindings `⌥⌘H` (HK ⇄ Devanāgarī) and `⌥⌘D` (IAST ⇄ Devanāgarī) for cursor words or active text selections.
* **Tag-Safe Directive Protection:** Custom parser preserving structural container directives (`:sig[...]`, `:mark[...]`), transliterating both internal payload and surrounding text safely without corrupting directive syntax.
* **Hybrid Input Architecture:** Formalized 3-stage input roadmap (`docs/scholarly-input-architecture.md`) ensuring unhindered OS input passthrough while preparing future in-editor live IME scopes.

### 📊 Birchville Status Bar & Interface Polish
* **Interactive Status Bar (`StatusBar.vue`):** Bottom status bar displaying cursor coordinates (line/column), document metrics (character and word count), real-time heading synchronization status, and instant transliteration schema triggers.
* **Scholarly Synthesis Design Standard:** Harmonized frosted-glass headers, ivory/deep ink light mode, and candlelit dark mode across all editor panes and documentation pages.

---

# Release Notes — ZenTauri v1.1.23

ZenTauri v1.1.23 delivers advanced tab lifecycle management with native unsaved confirmation dialogs and context menus, an asynchronous Rust-first filesystem watcher for live workspace synchronization, enhanced Typst PDF export featuring a robust Sanskrit/Devanagari font cascade and configurable paper formats, Finder double-click tab replacement, and major frontend bundle optimizations.

## Highlights & Key Features (v1.1.23)

### 📑 Tab Lifecycle Management & Context Menus
* **Unsaved Changes Prompt on Close:** Closing a modified tab with Auto-Save disabled prompts a native 3-way dialog (Save, Don't Save, Cancel) via Tauri Dialog to prevent data loss.
* **Tab Bar Context Menu:** Right-clicking any tab opens a native context menu with actions: Close, Close Others, Close to the Right, Copy Path, and Reveal in Finder.
* **Clear Save State Indication:** Unsaved tabs display an amber dot when Auto-Save is disabled, while the global save button reflects dirty document status accurately.
* **Untitled Tab Replacement:** Opening an existing file (via Finder double-click, CLI, or File Explorer) replaces an untouched, pristine untitled draft instead of leaving an empty tab behind.

### ⚡ Rust-First Live File Watcher (`notify`)
* **Real-Time Workspace Sync:** Integrated the native Rust `notify` crate to watch mounted workspace directories recursively.
* **Tauri Event Streaming:** Emits debounced `workspace-fs-changed` events to the frontend whenever files or folders are added, deleted, or renamed externally.
* **Smart Noise Filtering:** Automatically filters out noise such as `.git/`, `.DS_Store`, and `node_modules/`.

### 📄 Typst PDF Export: Sanskrit Typography & Page Settings
* **Devanagari Font Cascade:** Configured Typst font fallback hierarchy (`Kohinoor Devanagari`, `Noto Sans Devanagari`, `Noto Serif Devanagari`, `Devanagari MT`) ensuring seamless rendering of complex Sanskrit ligatures and Vedic accents.
* **Configurable Paper Formats:** Added PDF page format selection (A4 and US Letter) to Settings (`Settings.vue`), passed dynamically to the Typst compilation engine.
* **Standardized Margins & Pagination:** Applied 2.2 cm margins and centered page numbers (`1 / N`) in native Typst export.

### 🚀 Performance & Code-Splitting
* **Bundle Size Optimization:** Code-split secondary views, KaTeX, Cytoscape, and Mermaid diagram components, reducing the main entry chunk from 2.2 MB to 491 kB.
* **Biome Linter Optimization:** Excluded generated Tauri schema files from formatting sweeps for faster builds.

---

# Release Notes — ZenTauri v1.1.18

ZenTauri v1.1.18 introduces standalone single-file editing mode, protected system directory isolation (eliminating macOS TCC permission dialogs), automatic project CWD detection, CLI folder handling, multi-tab stability enhancements, and the complete migration of the technical documentation to VitePress on GitHub Pages.

## Highlights & Key Features (v1.1.18)

### 🛡️ macOS System Directory Protection & Standalone File Mode
* **Standalone File Mode:** Opening an external file no longer auto-promotes its parent directory (e.g. `~/Desktop`) to a workspace. Only the selected file is read, eliminating macOS TCC permission alerts.
* **Protected System Folder Filtering:** Special paths (`/`, user home `~`, `~/Desktop`, `~/Downloads`) are strictly guarded against recursive SQLite indexing.
* **Rust Ancestor Crawl Guard:** `find_workspace_root()` halts recursive checks for `.git` or `.zentauri` when encountering system or user root directories.

### 📂 Automatic Project CWD & CLI Detection
* **Terminal CWD Auto-Mounting:** When Zentauri is launched from a terminal or dev environment, it automatically registers the working directory as the active workspace.
* **Automatic `README.md` Loading:** If a project contains a `README.md` and no existing tabs are restored, Zentauri automatically opens `README.md`.
* **Folder Path Arguments:** Passing directory paths (e.g. `zentauri .`) accurately mounts them as workspace folders instead of attempting to parse them as text files.

### 📑 Tab & Workspace State Persistence
* **Decoupled Tabs:** Standalone file tabs and untitled drafts are preserved even when no workspace folder is open.
* **Selective Folder Removal:** Removing a workspace folder closes only tabs residing inside that directory, keeping all other tabs intact.

### 📚 Documentation Migration & Birchville Design Polish
* **VitePress on GitHub Pages:** Technical documentation and guides published at `https://birchville-org.github.io/zentauri/`.
* **Sidebar Caret Alignment:** Cleaned up heading margins, flex layout, and caret alignment in the VitePress documentation sidebar.

---

# Release Notes — ZenTauri v1.1.0

ZenTauri v1.1.0 is a major feature release introducing seamless **Tauri v2 In-App Auto-Updates**, **Silent Auto-Repair on Save** for Markdown syntax, full integration of the shared **`markdown-it-extensible`** rendering engine, and modern code formatting with Biome.

## Highlights & Key Features (v1.1.0)

### 🚀 In-App Software Updates (Tauri v2 Auto-Updater)
* **One-Click Update Checker:** Added a dedicated **Software Updates** section to the Settings modal (`Settings.vue`), allowing users to check for new Zentauri releases directly inside the application.
* **Seamless Download & Installation:** Download and install updates with a single click without manually visiting GitHub Releases.
* **Signed Automated Releases:** GitHub Actions workflows build and sign releases automatically, generating `latest.json` manifests for seamless desktop updates.

### 🛠️ Silent Auto-Repair on Save (QA Viewer Standard)
* **Unclosed Container Fences (`:::`):** Automatically detects and auto-closes unclosed container block fences upon save, preventing layout breakage in complex grammar documents.
* **Unclosed Sanskrit Brackets:** Automatically fixes unclosed Sanskrit brackets (`《...》` and `⟪...⟫`) upon saving.
* **Non-Intrusive Execution:** Runs silently on file save without disruptive popups or alerts.

### 🧩 Shared `markdown-it-extensible` Integration
* **Unified Rendering Engine:** Replaced legacy remark plugins with the shared `markdown-it-extensible` core engine across Zentauri, Payer, and VS Code.
* **Full Directive & Container Support:** Native rendering for custom container blocks (`::: grammar-box`, `::: grammar-box2`, `::: note-box`, `::: important`, `::: center`, `::: media`, `::: indent`, `::: deleteme-box`, `::: no-header`, `::: compact`, `::: laut-table`, `::: metrik-schema`) and inline directives (`:sig[...]`, `:mark[...]`, `:br`, `:indent`).
* **Robust CJS/ESM Interop:** Hardened module resolution for Vite and Rollup to ensure clean production builds across all platforms.

### 🧹 Developer Tooling & Quality Assurance
* **Biome Code Formatting:** Adopted Biome as the ultra-fast Rust-powered linter & formatter (`npm run format`).
* **Vitest Test Suite:** Integrated automated unit tests for Markdown parsing and auto-repair pipelines (`auto-repair.test.ts`, `markdown.test.ts`).

---

# Release Notes — ZenTauri v1.0.6

This release introduces an Obsidian-inspired file management experience built on a native Rust-First IPC architecture, enables MultiMarkdown table cell merging (`rowspan` and `colspan`), fixes dark-mode cursor visibility, repairs container box vector icons, and dynamically links the Snippet Dropdown with the complete Syntax Reference.

## Features & Enhancements (v1.0.6)

### 📂 Obsidian-Style File Explorer (Rust-First Architecture)
* **Native Rust File System IPC:** Directory traversal, file metadata extraction, sorting, Drag & Drop file moves, note duplication, and system Finder/Explorer reveals are executed directly in the Rust backend (`src-tauri`), strictly adhering to our Rust-First File-Explorer architecture rule.
* **Real-time Quick Filter Bar:** Added a dedicated search & filter input at the top of the File Explorer sidebar for instant live filtering of files and folders by name.
* **Flexible File Tree Sorting:** Easily toggle between sorting modes: A–Z (Name Ascending), Z–A (Name Descending), and Date Modified (Newest/Oldest).
* **Drag & Drop Note Moving:** Drag files or folders within the file tree to move them seamlessly on disk with instant visual drop-target feedback.
* **Note Duplication:** Right-click any note to instantly create a duplicate (`_copy.md`).
* **System File Manager Reveal:** Native right-click action ("Reveal in Finder / Explorer") opens the system file manager at the exact location of the selected file.
* **Markdown Link Copying:** Right-click menu action to copy relative Markdown links (`[Title](relative/path.md)`) directly into the clipboard.

### 📊 MultiMarkdown Table Cell Merging (`rowspan` & `colspan`)
* **MultiMarkdown Table Plugin Integration:** Integrated `markdown-it-multimd-table` into the core renderer pipeline (`markdown.ts`), allowing complex Markdown table layouts.
* **Vertical Cell Merging (`rowspan`):** Full support for `| ^^ |` syntax across consecutive table rows.
* **Horizontal Cell Merging (`colspan`):** Support for both leading-pipe syntaxes (`|| text |`, `||| 3-Spalten |`) and standard MultiMarkdown trailing-pipe syntaxes (`| text |||`).
* **Automated Centering & Alignment:** Merged cells are cleanly centered vertically (`vertical-align: middle`) and horizontally (`text-align: center`) across all themes.

### 🎨 Visual Refinements & Theme Improvements
* **Dark Mode CodeMirror Caret Visibility:** Replaced subtle or invisible text cursors with a sharp, high-contrast 2.5px solid caret that dynamically adopts the active theme's primary text color across light, dark, and custom themes.
* **Repaired `::: important` Vector Icon:** Replaced a corrupted SVG base64 string in `payer-theme.css` with a clean inline SVG path, restoring the warning exclamation mark icon inside important container boxes.
* **Dynamic & Adaptive Snippet Dropdown:** The Snippet Toolbar dropdown selector is now dynamically populated directly from `CHEAT_SHEET` categories (Standard Markdown, Extensions, Container Blocks, Diagrams & Math), featuring `<optgroup>` groupings and descriptive labels.

### 🧹 Code Hygiene & Compatibility
* **Standardized Plugin Imports:** Cleaned up references from legacy `extensible-markdown-plugin` names to `markdown-it-extensible`.
* **Cleaned Regex Pipelines:** Removed destructive legacy `.replace(/\|\|/g, '| |')` patterns that previously stripped `colspan` syntax before parser execution.

---

# Release Notes — ZenTauri v1.0.5


This release introduces high-fidelity PDF export and printing capabilities. It implements an offline client-side PDF compiler that works on all platforms (bypassing macOS WKWebView print dialog limitations) and formats document prints with dedicated print stylesheets.

## Features & Enhancements (v1.0.5)

### 🖨️ PDF Export & Native Save Dialogs
* **Offline PDF Compiler:** Replaced the browser native `window.print()` handler with a custom client-side PDF generator using `jsPDF` and `html2canvas`. This captures the live preview canvas at 2x resolution to maintain crisp fonts, math equations, and flowcharts.
* **Native Save File Dialog:** Prompts user to select the destination file path using Tauri's native dialog, auto-suggesting a filename derived from the active tab's title.
* **Multi-Page A4 Segmentation:** Automatically sections long pages of Markdown preview into separate A4 sheets.
* **Toolbar Progress Indicator:** Shows a pulsating orange dot and "Exporting PDF..." status in the app header during compilation.
* **Native Window Menu & Shortcuts:** Added "Print..." to the OS native "File" menu (bound to `CmdOrCtrl+P`) and wired global keyboard listeners to trigger export.

### 🎨 Print Styles & Webview Resiliency
* **High-Contrast Print Theme:** Forces a clean print theme (black text on white background) under `@media print` even if dark themes (e.g. Gruvbox, Nord, Solarized) are active, saving printer ink.
* **Mermaid SVG Scaling:** Mermaid diagrams automatically scale to `max-width: 100%` on print to prevent cropping.
* **Page-Break Control:** Prevents elements like code blocks, quotes, tables, and custom boxes from breaking inside (`break-inside: avoid`), and disables orphans after headings (`h1` - `h6`).
* **Browser Sandbox Resiliency:** Safely checks `isTauri` before initializing Tauri event listeners (`listen`), preventing frontend initialization crashes when loading the application outside of Tauri.

---

# Release Notes — ZenTauri v1.0.4

This release fixes title parsing for container blocks that do not use brackets, and adds the correct visual container title styling to the live preview.

## Fixed Issues & Enhancements (v1.0.4)

### ✍️ Custom Container Block Titles
* **Auto-Bracket Title Parsing:** Added support for raw text titles written directly after custom container directive names without brackets (e.g. `::: note-box Version 1.5` is automatically transformed to `:::note-box[Version 1.5]`). This guarantees that classic Payer-style container titles parse correctly and render the styled block instead of falling back to raw plain text paragraphs.
* **Proper Container Title Styles (.md-box__title):** Container titles defined in brackets (either manually or via auto-bracketing) are now correctly rendered as `<div class="md-box__title">` elements in the preview panel, applying the intended bold title styles from `custom-boxes.css`.

---

# Release Notes — ZenTauri v1.0.3

This release addresses case-sensitivity and title parsing issues for custom container blocks (such as `::: note-box`) in the live preview, and refines the default text weights inside `grammar-box2`.

## Fixed Issues & Enhancements (v1.0.3)

### ✍️ Container Blocks & Markdown Parsing
* **Case-Insensitive Container Matching:** Custom container blocks (like `::: note-box`, `::: grammar-box`, etc.) are now matched case-insensitively. Typing `::: Note-Box` or `::: Note-box` will successfully render the styled box in the live preview.
* **Smart Space Normalization for Titles:** Normalized spaces between custom container names and the title/label brackets (e.g. `::: note-box [Title]` is automatically normalized to `:::note-box[Title]`). This ensures standard Payer-style container headers with spaces parse successfully and render headers inside the preview instead of showing raw Markdown markup.
* **Standardized Text Weight in grammar-box2:** Removed default `font-weight: 600` styling on the `grammar-box2` container. Regular text inside `grammar-box2` is now rendered with standard font weight, and bold styling is only applied when using explicit Markdown `**` formatting, aligning its behavior with the standard `grammar-box`.

---

# Release Notes — ZenTauri v1.0.2

This release resolves navigation and sidebar state issues when opening/loading files, refines prompt naming conventions to match English standards, and optimizes the workspace layout structure for single-file editing.

## Fixed Issues & Enhancements (v1.0.2)

### 📂 Active Explorer Navigation & Focus
* **Automatic Sidebar Explorer Activation:** Opening or loading a file (via the open file dialog, creating a new file, or loading a workspace) now automatically switches the active sidebar panel to the File Explorer view.
* **Immediate Menu Creation Focus:** Creating a new file via the top application menu now automatically loads and focuses the new document in the editor.
* **Seamless State Transitions:** Fixed a state transition where the sidebar view would remain stuck on the "Cheatsheet", "Settings", or "Search" screens after opening a file, requiring users to manually toggle back to the explorer. The interface now dynamically switches to the File Explorer so users see their newly loaded file in context immediately.

### 💼 Workspace Layout & Usability
* **Workspace Independent File Explorer:** When files are loaded but no workspace folder is opened, the File Explorer sidebar now successfully renders the "Open Editors" list, allowing users to view and switch between open documents.
* **No Folder Opened Prompt:** A clean, non-obtrusive "No Folder Opened" panel with a button is displayed underneath the open editors list to encourage folder loading without cluttering the interface.

### ✍️ Prompt & Inline Creation Enhancements
* **Default Prompt Placeholders in English:** The prompts for creating a new file now default to `new_file.md` (instead of `neue_datei.md`) and directory creation defaults to `new_folder` (instead of `neuer_ordner`).
* **Smart Inline Input Selection:** When creating a new file inline, the cursor selection automatically spans only the filename base (`new_file`) and excludes the `.md` extension, allowing for quick typing and overriding.

---

# Release Notes — ZenTauri v1.0.1

This release addresses file system permission constraints and refines explorer behaviors to deliver a more stable user experience.

## Fixed Issues & Enhancements (v1.0.1)

### 📂 File System Permissions & Resiliency
* **Global File System Access:** Extended the workspace filesystem scope to allow access to the entire disk (`**`). This ensures folders and workspaces located on external volumes (such as `/Volumes/...`) or other system directories can be loaded seamlessly.
* **Graceful Missing Workspace Recovery:** If a previously saved workspace directory no longer exists (e.g., external drive disconnected), the application recovers gracefully and displays a clear error state in the sidebar explorer with an option to reopen a directory instead of crashing.
* **File Dialog Fallbacks:** Added an "All Files" (`*`) filter to file open/save dialogs to resolve a macOS-specific issue where Markdown documents were occasionally disabled or grayed out.

### 🔄 Synchronized Tab Transitions
* **Smart Explorer Selection:** Clicking files in the explorer tree or "Open Editors" list first checks if the document is already open in one of the active editor tabs. If so, it switches directly to that tab instead of reloading it from disk, safeguarding unsaved changes and correctly resolving virtual `untitled://` tabs.

### ✍️ Enabled Explorer Tools
* **Save All:** Enabled the Save All action icon within the "Open Editors" panel to save all modified files concurrently.
* **Expanded Context Menu:** "New File" and "New Folder" context actions are now active when right-clicking files, creating items in the same directory as the target file.
* **Auto-Open:** Newly created files are immediately opened in the editor upon confirmation.

---

# Release Notes — ZenTauri v1.0.0

We are excited to announce the official release of **ZenTauri v1.0.0**! This release ports the rich, scholarly Markdown capabilities from our ZenNotes heritage onto a lightweight, native Tauri foundation, complete with modern IDE utilities for Sanskrit scholars and linguists.

## Features & Highlights

### 📂 Premium IDE-Style File Explorer
* **Inline File Operations:** Create files, folders, or rename nodes inline using smooth text inputs that confirm on `Enter`/`Blur` and cancel on `Escape`.
* **File-Type Specific Icons:** Dedicated styling indicators for Markdown, PDFs, image assets, and configuration files.
* **Directory Utilities:** Toolbar shortcuts to collapse all directories and manually refresh the workspace tree.
* **Active Document Tracking:** Clicking an active tab automatically expands parent directories and highlights the corresponding file in the explorer.

### 🔍 Search in File Panel
* **Document-Level Search:** Accessible via the search icon in the Activity Bar.
* **Real-time Previews:** Displays matching lines with line numbers and highlights the query.
* **Case-Sensitivity Filter:** Toggle precise case matching.
* **Quick-Jump Integration:** Clicking a search result instantly scrolls CodeMirror 6 and anchors the cursor to that line.

### ✍️ Custom Scholarly Markdown Rendering
* **Sanskrit Devanagari Highlighting:** Automatically detects text wrapped in CJK double brackets `《Sanskrit-Word》` and highlights it in Sanskrit-Red.
* **Structural Containers:** Native support for standard Payer-compatible layout styles (`:::grammar-box`, `:::grammar-box2`, `:::important`, `:::note-box`) without header titles.
* **Scientific Extensions:** Full support for LaTeX math (via KaTeX), Mermaid diagrams, and GFM tables.
* **Local Asset Support:** Direct preview rendering of local images, videos, and PDFs.

### 🚀 CI/CD Builds & Distribution
* **Automated Packaging:** GitHub Actions automatically builds target installers on every version tag (`v*`):
  * **macOS:** Universal `.dmg` / `.app` (compatible with M1/M2/M3 and Intel).
  * **Windows:** Standalone `.msi` installers and `.exe` binaries.
  * **Linux:** Debian packages (`.deb`) and portable `AppImage` files.
* Compiled binaries are automatically uploaded as draft releases on GitHub.
