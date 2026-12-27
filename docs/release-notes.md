---
title: Release Notes
---

# 🚀 Zentauri Release Notes

### ZenTauri v2.4.0
- **Atomic Persistence & Path-Boundary Hardening (`src-tauri/src/lib.rs`, `src/lib/fileSave.ts`, `capabilities/default.json`):** Replaced all direct frontend `writeTextFile` calls with the off-thread Rust command `save_file_atomic` (`.zentauri-tmp-*` temp file + `sync_all` + atomic `persist`, preserving file permissions), unified `validate_save_destination` and `authorize_write_destination` checks across both `save_file_atomic` and `export_pdf` (blocking non-absolute paths, `..` traversal, protected OS directories, sensitive dotfiles, and symlink escapes), removed `fs:write-all` from capabilities, filtered temp files in the workspace watcher, and registered server-side scope for workspaces, CWD, duplication, and drag-and-drop.
- **WebView Shortcut & macOS Fullscreen `Escape` Hygiene (`lib.rs`, `macos_escape.rs`, `dismissableSurface.ts`):** Integrated `tauri-plugin-prevent-default` without colliding with editor/app shortcuts and added a scoped AppKit local `NSEvent` monitor on macOS so bare `Escape` dismisses active overlays (`Settings`, `HelpSystem`, `UpdateNotification`, `ContextMenu`, syntax catalog, inline tree edits, PDF QA surfaces, Vim mode focus) before exiting native fullscreen.
- **Compose-Keys Documentation & Suppression Guards (`sanskrit-compose.ts`, `helpContent.ts`, `Settings.vue`, `user-guide.md`):** Added the complete Sanskrit & Hindi IAST Compose-Key table and custom OS keyboard layout (`IAST-CH`) opt-out note across In-App Help, Settings, and the User Guides, and suppressed Compose triggers inside `--`/`..`, Markdown link targets, HTML tags, URLs, and filesystem paths.

---

### ZenTauri v2.3.1
- **Rust Uppercase IAST Fix (`src-tauri/src/lib.rs`, `test_features.rs`):** Lowercase `Scheme::Iast` input before calling `vidyut-lipi` so capitalized Sanskrit/IAST words (`Chandas` → `छन्दस्`, `Gāyatrī` → `गायत्री`, `Śikhariṇī` → `शिखरिणी`) convert cleanly without leaking Latin initials, while keeping `Scheme::HarvardKyoto` strictly case-sensitive.
- **Explicit `《...》` Chevrons for IAST & Marked-Scope Script Mirror (`scriptMirror.ts`, `PreviewPaneBar.vue`, `App.vue`, `markdown.ts`, `typstConverter.ts`):** Switched the Mode 1 Script Mirror (`Deva ⇄ IAST`) default scope to **`《...》` / Blöcke** (`marked`) so mixed-language Markdown prose stays untouched and `Auto` direction detection evaluates only marked runs (`《...》`, `⟪...⟫`, `::: sa|hi|iast`). Balanced non-Devanāgarī chevrons strip delimiters in HTML preview, Standalone HTML, Script Mirror, `:sig[...]`/`:mark[...]`, and Typst PDF without altering Latin body fonts, while remaining visible in the editor. Added `⌥⌘S` (`CmdOrCtrl+Alt+S`) to wrap/unwrap script chevrons.
- **Responsive Toolbars & Mobile Split Layout (`App.vue`, `PreviewPaneBar.vue`, `EditorRibbon.vue`):** Removed overlapping `absolute` header positioning, added CSS container queries so ribbon and preview controls wrap cleanly down to `320 px` iPhone widths without clipping popovers or colliding buttons, and stacked editor/preview vertically below `768 px`.

---

### ZenTauri v2.3.0
- **Textbook Hindi-IAST Engine (`hindi_transliteration.rs`, `hindiTransliteration.ts`, `transliteration.ts`):** Added deterministic Devanāgarī ⇄ Hindi-IAST transliteration with identical Rust and JS behavior covering Nuktas (`क़/ख़/ग़/ज़/ड़/ढ़/फ़/य़`), Candrabindu / above-headline tilde vowels (`hū̃`, `mẽ`, `haĩ`, `nahī̃`, `kỗ`), `ळ`/`ऴ` vs. `l̥`/`l̥̄` round-tripping, Ohala schwa deletion, and `:sig[...]`/`:mark[...]` wrapper safety.
- **Script Mirror Language Profile (`scriptMirror.ts`, `PreviewPaneBar.vue`, `App.vue`):** Choose **Auto / Sanskrit / Hindi** in Mode 1 with `lang: hi|sa` frontmatter detection, per-block `::: hi` / `::: sa` overrides, and language-isolated caching.
- **Hindi Compose Shortcuts (`sanskrit-compose.ts`):** Added compose sequences for `ṅ` (`^n`), nasal vowels (`~a`, `ā~`, `ī~`, `ū~`), Nuktas (`.g`, `.k`), vocalic `r̥` (`,r`), and loan vowels (`^o`, `^e`) with context guards for footnotes, strikethrough, KaTeX math, and code.

---

### ZenTauri v2.2.0
- **Read-Only Script Mirror (`Deva ⇄ IAST`) in Mode 1 (`scriptMirror.ts`, `PreviewPaneBar.vue`, `App.vue`):** Switch the preview pane between rendered **HTML** and a live, scroll-synchronized **Deva ⇄ IAST** transliteration mirror with **Auto / Deva → IAST / IAST → Deva** direction detection, mixed-text scope filtering (**Document** excluding `::: de ... :::` and `:de[...]` vs. **`《...》` / Blocks** for `《...》`, `⟪...⟫`, `::: sa`, `::: hi`, `::: iast`), protection for Markdown syntax / generic inline directives (`:name[...]`, `:br`, `:indent`) / `markdown-it-attrs` / HTML entities, and clipboard copy.
- **Left/Right Split-Pane Swap (`⇄`):** Swap editor and preview/mirror columns in Mode 1 via `PreviewPaneBar` with automatic divider drag-direction adjustment and persisted layout preferences.
- **Language Scope Blocks (`containers.ts`, `payer-theme.css`, `typstConverter.ts`):** Added neutral `::: de`, `::: sa`, `::: hi`, and `::: iast` containers across Preview, Standalone HTML export, and Typst PDF output.

---

### ZenTauri v2.1.4
- **Multi-Line & Multi-Paragraph Devanāgarī Chevrons (`markdown.ts`, `typstConverter.ts`, `live-preview.ts`):** Softbreak-separated lines, inline bold/italic spans, and multi-paragraph `《...》` / `⟪...⟫` blocks now render reliably across Preview, Standalone HTML, Typst PDF export (with consistent outer danda spacing), and CodeMirror Live Preview.
- **Devanāgarī-Only Activation & Script Splitting (`devanagari.ts`):** Chevrons without Devanāgarī (such as `《rāmaḥ》`) remain literal text including brackets; mixed-script blocks apply `.sanskrit-dev` and Devanāgarī font stacks exclusively to Devanāgarī runs.
- **Section-Scoped Auto-Repair (`auto-repair.ts`):** Preserves balanced multi-line and multi-paragraph `《...》` / `⟪...⟫` blocks instead of appending spurious closing brackets to the first line.

---

### ZenTauri v2.1.3
- **2-Column Settings Dialog (`Settings.vue`):** Redesigned Settings with sidebar section navigation, scroll-spy (`relative` scroll container), grouped cards, pill switches, live theme/font preview, and explicit Save/Cancel draft semantics.
- **Global `⌘,` / `Ctrl+,` Settings Shortcut (`App.vue`, `src-tauri/src/lib.rs`, `helpContent.ts`):** Added global `Cmd+,` / `Ctrl+,` handling across editor focus states plus non-macOS `File > Settings...` native menu integration.
- **Header AutoSave Switch & Label (`App.vue`):** Positioned the Auto-Save switch to the left of the save status indicator with a dedicated `AutoSave` label.
- **Backlog Updates (`BACKLOG.md`):** Recorded roadmap proposals for Hindi-IAST / ISO 15919 support, Git integration, and core architecture hardening.

---

### ZenTauri v2.1.2
- **Header Auto-Save Toggle (`App.vue`, `Settings.vue`):** Added a compact on/off switch directly next to the centered Auto-Save status indicator, synchronized with `zentauri-settings` and the Settings modal.
- **Always-Visible `+ Syntax ▾` Popover (`EditorRibbon.vue`):** Replaced the scrolling `<select>` dropdown with a fixed `+ Syntax ▾` trigger and searchable popover supporting keyboard navigation (`ArrowUp`/`ArrowDown` with `scrollIntoView`, `Enter`, `Escape`).

---

### ZenTauri v2.1.1
- **Split Mode Toolbar Toggle (`App.vue`):** Removed the redundant `<>` Source Mode button; the Split Mode button now directly toggles between `split` and `source` views with `aria-pressed` state.
- **Bundled KaTeX & Mermaid Demo Chapters (`HelpSystem.vue`, `helpContent.ts`):** Integrated `katex-demo.md` and `mermaid-demo.md` (all 10 Pele-verified diagram types) into the Help dialog with **Copy Source** and **Open as Tab** actions.

---

### ZenTauri v2.1.0
- **Document Outline / TOC Sidebar (`OutlinePanel.vue`, `outline.ts`):** New Activity Bar panel in Mode 1 listing `H1`–`H6` headings (skipping frontmatter and fenced code blocks) with direct jump-to-line navigation.
- **Native `File > Open Recent` Submenu:** Tracks up to 10 successfully opened files across sessions with `Path::is_file()` verification and *Clear Recent*.
- **Per-Tab `File > Export Again` (`⌘⌥E` / `Ctrl+Alt+E`):** Repeats the active tab's last Typst PDF or HTML export directly without prompting again.
- **Window Pinning (`Window > Always on Top`):** Native `CheckMenuItem` to keep ZenTauri above other windows.
- **Focused Comparison Mode Sidebar:** Hides the four document export/print buttons above Settings while in `pdf-qa` mode.
- **Backlog & Docs:** Recorded `PDF -> Markdown Ingest` in `BACKLOG.md` / roadmaps and updated the user guides.

---

### ZenTauri v2.0.2
- **Finder / OS File-Open Routing:** Opening `.md` / `.markdown` files from Finder or importing Office documents (`.docx`, `.odt`, `.rtf`, `.epub`) now reliably switches to Markdown Authoring (Mode 1) even if Mode 2 or Mode 3 was active previously, while keeping in-app drag-and-drop into Mode 3 intact.
- **Persistent Window Geometry:** Added `tauri-plugin-window-state` (excluding `StateFlags::VISIBLE` for macOS hide-on-close compatibility, with explicit save on close/quit) to restore the last valid window position and size on launch.
- **Comparison Mode Reload Button (`PdfDualViewer.vue`):** Added a Reload button next to `Change...` in both comparison panes to refresh externally modified PDF or Markdown files while keeping the active PDF page.
- **Documentation & Roadmap Sync:** Aligned `BACKLOG.md` and `docs/` status milestones (`v2.0.0+` active vs. `v2.1.0` roadmap) and updated the user guides.

---

### ZenTauri v2.0.1
- **Dependency & Dead-Weight Cleanup:** Removed unused NPM packages (`highlight.js`, `@codemirror/autocomplete`, `@lezer/highlight`, unused `@codemirror/lang-*` packages, `autoprefixer`), moved `@types/katex` to `devDependencies`, and dropped unused Rust crates (`reqwest`, `pulldown-cmark`) along with `parse_outline`.
- **Legacy Module Retirement:** Removed unused legacy files (`QaReferencePane.vue`, `heading-sync.ts`, `markdown-outline.ts`) superseded by Mode 3 (`PdfDualViewer.vue` + `diffCollation.ts`).
- **Live Preview Hot-Path Optimization (`Preview.vue`):** Replaced `split("\n")` line counting with an allocation-free loop and coalesced `renderMarkdown()` updates per animation frame (`requestAnimationFrame`).

---

### ZenTauri v2.0.0
- **3-Work-Modes Architecture (`⌘1` / `⌘2` / `⌘3`):** Introduced dedicated mode switching between Markdown Authoring (Mode 1), Synoptic Master-JSON Edition (Mode 2), and Dual PDF & Markdown QA / Proofing (Mode 3) with StatusBar indicator and isolated keyboard shortcuts.
- **Synoptic Master-JSON Editor (`SynopticView.vue`, Mode 2):** Split-pane editing of `book.json` editions alongside historical PDF scans (`hayro_svg`), featuring segment navigation (`⌘↑`/`⌘↓`), IAST/Devanāgarī fields, snippet toolbar, and `⌘S` persistence.
- **Dual Markdown Comparison & Philological Collation Diff (`diffCollation.ts`, Mode 3):** Side-by-side Markdown comparison (rendered scholarly preview & raw source) with word- and character-level diacritic diff highlighting that preserves Markdown structure, bounded Myers diff (`MAX_MYERS_D`), and safe link interception.
- **Bounding-Box Annotations & AI Review Prompt (Mode 3):** Draw normalized bounding-box overlays on PDF pages, manage them in the Proofing Drawer, export as JSON, or copy a structured 1-click AI Review Prompt (including collation stats).

---

### ZenTauri v1.9.1
- **Synchronous Mermaid Diagram Rendering via Pele (`pele.run`):** Replaced the 2.5 MB `mermaid` library with Steph Ango's zero-dependency `pele` renderer (`^1.13.0`). Diagrams are compiled synchronously in the `markdown-it` pipeline without asynchronous DOM races, render flakiness, or debounce delays.
- **Bundle Reduction & Performance:** Removed over 80 sub-dependencies and 20+ asynchronous vendor chunks, saving ~2.5 MB in distribution bundles and optimizing preview responsiveness.
- **Birchville Theming via CSS Custom Properties:** Native `--pele-*` variables automatically style diagrams for Warm Ivory (`#fcf9f2`) and Candlelight Dark (`#0a1628`) themes without diagram re-rendering.
- **Standalone HTML Export Parity:** Complete inline vector SVGs are embedded directly into generated HTML files, rendering without client JavaScript under strict Content Security Policy (`script-src 'none'`).
- **In-Editor Sanskrit Compose-Key Shortcuts:** Native CodeMirror 6 `inputHandler` for fluent scholarly IAST input in running prose (`-a` => `ā`, `.r` => `ṛ`, `.m` => `ṃ`, `.h` => `ḥ`, `~n` => `ñ`, `'s` => `ś`, `~r` => `ṝ`, etc.) with full `⌘Z` undo support and dynamic toggle in Settings.

---

### ZenTauri v1.9.0
- **Bidirectional Transliteration Toggles & Anti-Nesting Logic:** The ribbon commands for Sanskrit citations (`《Skt》`), signal highlights (`:sig[...]`), math formulas (`$...$`), and inline styling (`**bold**`, `*italic*`) now support smart toggling. Applying a format to already wrapped text or with a collapsed cursor inside the delimiters cleanly unwraps the content without duplicate nestings.
- **Balanced Delimiter Scanner:** Built a left-to-right paired line scanner for symmetrical delimiters (`**`, `$`, `` ` ``, `~~`), ensuring reliable unwrapping and cursor detection across multiple formatted blocks on a single line.
- **Non-Closing Snippet Guard:** Restricted inline toggle unwrapping strictly to paired containers (`after.length > 0`), ensuring prefixes such as `# `, `> `, and tables insert cleanly at cursor position without accidental word unwrapping.
- **Birchville Scholarly Synthesis 3-Pillar Fontstack:** Fully harmonized font hierarchies across editor panes, previews, documentation portals, and standalone HTML exports using `STIX Two Text` for IAST and running text, paired with `Murty Sanskrit` and `Noto Serif Devanagari` fallbacks, `Inter` for UI, and monospace for code.
- **Bundled Offline Fonts:** Integrated `@fontsource/stix-two-text` weights (400, 400i, 600, 600i, 700, 700i) directly into the app bundle for full offline readability.
- **Security & Secret Guards:** Added standard `.gitignore` credential filters (`.env*`, `*.pem`, `*.key`, `*.token`, `credentials.json`, `id_rsa*`) and connected client-side Gitleaks pre-commit validation.

---

### ZenTauri v1.8.2
- **macOS Option Shortcut Resilience:** Hardened global keyboard shortcuts (`⌘⌥P`, `⌘⌥D`, `⌘⌥H`) by checking physical keycodes (`KeyP`, `KeyD`, `KeyH`) alongside `e.key`, preventing macOS Alt/Option character mapping (e.g. `π`, `∂`) from breaking PDF-QA toggle and Sanskrit transliteration shortcuts.
- **Isolated Undo/Redo & History State:** Restricted global `⌘Z` / `⌘⇧Z` / `⌘Y` shortcuts to fire only when focus is outside active text inputs, textareas, and the CodeMirror instance. Tab switching and buffer reloads now reset history tracking deterministically.
- **Transliteration Directive Parser Hardening:** Replaced greedy regular expressions in `transformPreservingDirectives` with a balanced bracket scanner. Sanskrit annotations with nested brackets (e.g. `:sig[dharma [kṛṣṇa] vidyā]`) are parsed without boundary destruction.
- **Unified Transliteration Engine & Error Logging:** Consolidated IAST and Harvard-Kyoto transliteration wrappers into a single core handler with transparent `console.warn` logging on Tauri IPC fallbacks.
- **Word-Level Sanskrit Selection in Vim/Normal Mode:** Improved cursor word boundary detection to support instantaneous bidirectional transliteration of the current Sanskrit word without manual visual highlighting.
- **Container Cleanup & Auto-Brackets:** Aligned container definitions with VitePress defaults, resolved redundant `.custom-block` class duplication, and enabled automatic bracket `[]` insertion for custom container snippets in ribbon and cheat sheet.
- **Typst PDF Export Parity:** Constrained container style matching in `typstConverter.ts` to exact name tokens, preventing false-positive styling on composite container names.

---

### ZenTauri v1.8.1
- **Duplicate File Workflow & Native Integration:** Added „Duplicate File“ in the file explorer context menu, tab header context menu, and desktop application `File` menu, mapped to `⌘⇧D` / `Ctrl+Shift+D`. Pending buffer edits are flushed before duplicating.
- **Pure-Rust Duplication Engine:** Backend handler `duplicate_file_item` with automatic sequential suffixing (`_copy`, `_copy_2`), system/root safeguards (`is_system_or_user_root`), SQLite index updates, and automatic file tree reload.
- **Repeat Last Command / Redo (`⌘Y` / `Ctrl+Y`):** Prioritizes redo after undo; otherwise repeats formatting wrap, snippet insert, or transliteration with recursion protection. Added `⌘B` and `⌘I` keymaps.
- **Software Update Dialog High-Contrast Accessibility:** Semantic tokens `text-app-text` and `text-app-text-muted` replace low-contrast amber text in the update modal for full contrast across light and dark modes.
- **System Path Guarding:** Hardened `isProtectedSystemPath` against non-string arguments.

---

### ZenTauri v1.8.0
- **Native DOCX & ODT Document Ingest (`docling-rs`):** Integrated the pure-Rust `docling` engine (v2.55, without Python/Pandoc/LibreOffice dependencies). Existing manuscripts from Microsoft Word (`.docx`), OpenDocument Text (`.odt`), and `.rtf`, `.epub`, `.pptx`, `.xlsx` are parsed and converted directly into clean, archivable Markdown in the Rust backend (`src-tauri`).
- **Safe Import Buffer & Source Preservation:** Ingested documents open in a new editor tab (`<filename>.md`) marked as unsaved (`isDirty: true`). The original file on disk is never modified or overwritten.
- **Import Confirmation Notice Dialog:** Native dialog upon opening or dropping office files detailing Markdown conversion limits (omission of complex page margins and absolute frames) and markdown-only persistence.
- **Window-Wide Drag & Drop:** Connected `getCurrentWebview().onDragDropEvent` in `src/App.vue` for native macOS Finder file drops (`.md`, `.pdf`, `.docx`, `.odt`).
- **Unicode NFC & Control Character Sanitizing:** Automatic Unicode NFC normalization (essential for Sanskrit IAST diacritics and Devanāgarī ligatures) and stripping of soft hyphens (`\u{00ad}`), zero-width spaces (`\u{200b}`), and BOM (`\u{feff}`).
- **Scholarly Fontstack (Böhtlingk Standard):** Adopted `STIX Two Text` across Typst export (`typstConverter.ts`) and CSS for native OpenType small caps with IAST diacritics (e.g. PĀṆINI, MAHĀBHĀṢYA).
- **Workspace Indexing & File Associations:** Added `.docx` and `.odt` indexing in `db.rs` and registered macOS `fileAssociations` in `tauri.conf.json`.
- **Toolbar Balloon Tooltip De-duplication:** Removed redundant native HTML `title` attributes in toolbar buttons to eliminate duplicate overlapping tooltips on hover.

---

### ZenTauri v1.7.1
- **markdown-it-extensible v1.4.2 Upgrade:** Updated parsing engine to support table linebreaks (`:br`) directly adjacent to word characters and Sanskrit Unicode delimiters (e.g. `Wurzel:br⟪धाtu⟫`), as well as immediately preceding numbers and verb class designations (`:br5 P`). Word-internal substrings (`:breakfast`, `:br_var`) and multi-colon tags (`::br`) are preserved as literal text.
- **Typst PDF Export Table Linebreak Parity:** Synchronized the native Typst PDF converter with the HTML table linebreak specification. Linebreaks (`\ `) and horizontal indentation (`#h(2em)`) are scoped exclusively to table cells, maintaining literal representations in normal body text and escaping special characters cleanly.

---

### ZenTauri v1.7.0
- **External PDF Launch & Slot Assignment:** Launch ZenTauri with PDF file paths via command line arguments or macOS Finder context menu ("Open With..."). 1 PDF loads directly into the left reference slot (`[1] Ref`), 2 PDFs populate reference (`[1] Ref`) and comparison (`[2] Comp`) slots simultaneously, and additional PDFs (>2) are ignored.
- **Finder & File Association Integration:** Registered `.pdf` (`com.adobe.pdf`) in macOS bundle file associations with role `Viewer` for seamless drag-and-drop and context menu execution.
- **Batched IPC & Cold-Start Synchronization:** Implemented `open-files-batch` in the Rust backend with atomic `frontend_ready` tracking in `PendingOpenFiles`, preventing duplicate tab creation and race conditions between `RunEvent::Opened` and initial mounting.
- **Targeted PDF Slot Re-render Prevention:** `loadPdfPair` compares existing paths and error states per slot, preserving scroll position and rendered SVG cache when only one slot changes.

---

### ZenTauri v1.6.1
- **Hardened Scroll Synchronization:** Implemented active scroller ownership with 200ms debounce in split view and Dual PDF QA, eliminating programmatic echo ping-pong loops.
- **Strict Monotonic Line Progression:** Excluded trailing footnotes and filtered duplicate wrapper tags in Preview source elements to guarantee binary search stability.
- **End-of-Document Interpolation:** Proportional fractional line progression from the last heading to `sourceLineCount`, preventing scroll drift in concluding paragraphs.
- **True Percentage Scroll Routing:** Split view percentage mode (`%`) now executes `scrollToRatio` directly across both editor and preview panes.
- **Deterministic PDF Page Jumps:** Replaced asynchronous smooth-scroll in `PdfDualViewer.vue` with deterministic offset scroll, preventing race conditions on active page counters.

---

### ZenTauri v1.6.0
- **Dual PDF QA Mode (Modus 3):** Integrated side-by-side vector PDF proofing suite (`PdfDualViewer.vue`) powered by `hayro_svg` with percentage and page-lockstep scroll synchronization, continuous scroll vs. single-page flip mode, zoom scaling, and document swap.
- **File Explorer Open PDFs Group:** Added dedicated comparison slot management (`[1] Ref`, `[2] Comp`) with quick-reveal, slot unload, and automatic activation when clicking `.pdf` files.
- **Consistent Filename Display:** Replaced H1 heading substitution in the file explorer with real disk filenames (`node.name`), matching editor tabs exactly.
- **Bidirectional Explorer Synchronization:** Renaming or deleting files in the workspace tree immediately synchronizes open editor tabs and detaches deleted files safely into untitled buffers.
- **Strategic 3-Work-Modes Toolbar:** Streamlined view navigation to `Source`, `Split`, and `Dual PDF QA`, archiving legacy text-reference QA into the backlog.
- **Type Safety & Portability Hardening:** Fixed auto-repair markdown mutation, typed HTML export options, isolated global keyboard listeners, and eliminated hardcoded machine paths.

---

### ZenTauri v1.5.0
- **Dedicated Editor Formatting Ribbon:** Added an interactive editor ribbon (`EditorRibbon.vue`) providing direct tool groups for headings (H1-H3), typography (bold, italic, strike, inline code), structure (lists, tables, quotes), scholarly callouts (`grammar-box`, `warning-box`, `verse-box`, `note-box`), Sanskrit citation markers (`《...》`), signal highlights, and KaTeX math.
- **Syntax Catalog Dropdown & Transliteration Toggles:** Integrated categorized dropdown select for full cheatsheet access alongside quick-toggle buttons for IAST and Harvard-Kyoto transliteration.
- **Standalone HTML Export (`Cmd/Ctrl+Shift+H`):** Generates self-contained, offline-ready HTML5 documents with embedded Birchville Scholarly Synthesis styles and KaTeX CSS.
- **HTML Multi-MIME Clipboard Copy (`Cmd/Ctrl+Shift+C`):** Copies rendered HTML as rich formatted text (`text/html`) and source (`text/plain`) with graceful fallback and floating toast feedback.
- **Typst PDF Export Math Hardening:** Implemented `TYPST_MATH_BUILTINS` whitelist and automatic text-quoting for multi-letter currency and unit identifiers (`USD`, `EUR`, `CHF`), resolving fatal `unknown variable` compilation errors.
- **LaTeX Macro Normalization:** Resolves `\text`, `\mathrm`, `\operatorname`, and `\sqrt` before fraction parsing, resolving nested brace collisions in `\frac`.
- **Top Header Streamlining:** Removed export controls from the top header to dedicate it strictly to presentation and layout options (Source, Split, 2-Col QA, 3-Col QA, Scroll-Sync, SWAP, Vim Mode).

---

### ZenTauri v1.4.0
- **Didactic v2 Standard & New Containers:** Full integration of the minimal v2 container set from `markdown-it-extensible` v1.4.0 featuring `::: warning-box` (didactic guidance, pitfalls; Birchville Scholarly Terracotta `#ea580c`) and `::: verse-box` (Ślokas, Mantras, metrical texts).
- **Graceful Aliasing for Legacy Containers:** Seamless backward compatibility with automatic aliasing for existing documents (`important` → `.warning-box`, `compact` → `.verse-box`, `literatur-box` / `literatur` → `.note-box`).
- **Single Source of Truth (`containers.ts`):** Consolidated all block container definitions into a central architecture module (`src/lib/containers.ts`), completely eliminating 4-way redundancy across parser, auto-repair, and Typst converter.
- **Typst Native PDF Export:** Robust matching for containers with and without spacing before bracket titles (`::: box [Title]` and `::: box[Title]`), automatic descending length sorting preventing prefix shadowing, and typographical color matching for `warning-box` (Terracotta) and `verse-box`.
- **Performance & Rendering:** Eliminated duplicate container nesting passes in the rendering pipeline for noticeably faster live preview updates.
- **Editor UI & Quick-Snippets:** Added `::: warning-box` and `::: verse-box` directly to the quick-snippet toolbar (`App.vue`) and syntax cheatsheet.

---

### ZenTauri v1.3.4
- **Dual-Track Download & Manual Fallback:** Added resilient direct browser download buttons linking directly to GitHub Releases in both `UpdateNotification.vue` and `Settings.vue`. If the in-app updater fails or encounters permission/sandbox issues, users can immediately download the installer/DMG with one click.
- **Updater Error State Recovery:** Prominent recovery button ("Im Browser herunterladen ↗") rendered whenever update checks or installations encounter errors, preventing users from being locked out.
- **Settings Version Binding:** Fixed `updateVersion` ref binding in Settings template, ensuring version strings render reliably in the release notes view.
- **Repository URL Alignment:** Updated all VitePress documentation and social links from deprecated `marcodem/zentauri` to `birchville-org/zentauri`.
- **CI/CD Manifest Pre-flight Verification:** Added automated pre-flight URL verification (`curl -fsIL`) to the release workflow's `manifest` job, ensuring all platform asset URLs exist before uploading `latest.json`.

---

### ZenTauri v1.3.3
- **Workspace-Boundary & Sandbox Protection (Rust Backend):** Strict workspace boundary verification (`is_within_known_workspace`) for move, duplicate, and delete operations preventing path traversal outside mounted workspaces. Atomic cross-device move with proper error propagation.
- **SQL Wildcard & Query Escaping:** Escaped LIKE query wildcards (`_` and `%`) in directory sync and search queries to prevent unintended pattern matching.
- **XSS & Content Security Sanitization:** Explicitly prohibited `<style>`, `<form>`, `<input>`, `<button>`, `<textarea>`, and `<select>` in DOMPurify configuration to prevent UI spoofing and phishing. Cleaned obsolete custom protocols from CSP.
- **Typst PDF Export (Relative Image Resolution):** Resolved relative image paths against the active document's base directory, fixing broken image embeds in exported Typst PDFs.
- **Graceful Shutdown & Data Integrity:** Controlled application shutdown via system tray (`request-app-quit`), flushing active auto-save debounces and persisting dirty tabs before process exit.
- **File Tree Validation:** Path separator and collision validation for file renaming operations, preventing unintentional file overwrites.
- **CI/CD Quality Gate:** Integrated automated pre-release quality gate (`check`-Job) validating linter, typecheck, unit tests, and backend tests before building release binaries.

---

### ZenTauri v1.3.2
- **Markdown Rendering Engine Upgrade:** Upgraded `markdown-it-extensible` to 1.3.2 and `markdown-it-container` to 4.0.0 from npm registry for robust builds and cross-platform compatibility.
- **XSS Sanitization & Token Streaming:** Automatic HTML-escaping for container titles (`::: box [Title]`) and full Markdown-It token-streaming for Sanskrit brackets (`《...》` / `⟪...⟫`), eliminating raw HTML injection vectors.
- **Inline Directive Hardening:** Added lookbehind protection (`(?<![\w:-])`) and letter-prefix constraints (`:[a-zA-Z]`) to prevent false-positive parsing on time strings (`10:30[Uhr]`) and object/array code accesses (`obj:key[0]`). Added full support for nested brackets in directive payload (`:[sig][Note [1]]`).
- **Nesting Stack & Code-Fence Protection:** Protected nesting parser stack from unclosed external/unknown containers, preventing premature closure of known scholarly blocks. Single-line code fences are accurately tracked.
- **Webview Performance & Stabilität:** Disabled synchronous filesystem lookups (`configFile: false`) in the UI render loop.

---

### ZenTauri v1.3.1
- **File Explorer Layout Refinements:** Constrained sidebar width up to 480px, preventing layout breakage on ultra-wide screens.
- **Horizontal Scrolling:** Clean horizontal scrolling for file tree items and open tabs with long filenames.
- **Sticky Headers:** Action icons and folder headers remain visible during horizontal scrolling.

---

### ZenTauri v1.3.0
- **Academic Footnotes Support:** Full bidirectional footnote navigation (`markdown-it-footnote`) with numerical markers, named citations (`[^ref]`), footnote separator styling, and return backlink jumps (`↩`).
- **Definition Lists Support:** Standards-compliant term definition parsing (`markdown-it-deflist`) for scholarly glossaries, grammatical terminology, and lexicons using `<dl>`, `<dt>`, and `<dd>` semantics.
- **Syntax Cheatsheet Integration:** Dedicated footnote snippet template added to the quick-insert snippet bar and syntax reference (`syntax-cheatsheet.ts`).
- **Bilingual Documentation:** Full English documentation with dedicated German localization (`/de/`), structured roadmap/backlog separation, and Birchville portal navigation integration.
- **Default Editor Showcase:** Updated interactive welcome document demonstrating scholarly footnotes and definition lists out of the box.

---

### ZenTauri v1.2.0
- **QA Reference Dual-Document Mode:** Dedicated side-by-side workspace comparison view (`QaReferencePane.vue`). Offers 2-column (Reference vs. Editor) and 3-column layouts (Reference, Editor, Live Preview) with instant SWAP functionality.
- **Intelligent Heading Scroll Synchronization (`heading-sync.ts`):** High-precision scroll alignment based on Markdown headings (`#`, `##`, `###`), preventing scroll drift across asymmetric translations (e.g. Sanskrit verse vs. expanded English/German commentary). Modes: *Sync: Header*, *Sync: Percentage*, *Sync: Off*.
- **Automatic Language Version Matching (`language-detector.ts`):** Heuristic detector that discovers matching language siblings across directory conventions (`/de/` ↔ `/en/`) and file naming suffixes (`_de.md` ↔ `_en.md`).
- **Harvard-Kyoto & IAST Sanskrit Transliteration:** Bidirectional conversion between Harvard-Kyoto (HK) and IAST with Devanāgarī. Global keyboard shortcuts `⌥⌘H` (HK) and `⌥⌘D` (IAST) plus toolbar triggers.
- **Tag-Safe Directive Transliteration:** Custom directive isolation for `:sig[...]` and `:mark[...]`, preserving markup containers while safely converting enclosed payload and surrounding prose.
- **Interactive Status Bar (`StatusBar.vue`):** Live indicators for line/column, character/word count, active scroll-sync mode, and one-click transliteration toggles.
- **Birchville "Scholarly Synthesis" Design:** Harmonized warm ivory & deep ink light mode, candlelit dark mode, and frosted-glass headers.

---

### ZenTauri v1.1.23
- **Tab Management & Unsaved Changes Protection:** Closing modified tabs with auto-save disabled opens a native 3-way dialog (Save, Don't Save, Cancel) via Tauri Dialog. New tab bar context menu on right-click (Close, Close Others, Close to the Right, Copy Path, Reveal in Finder).
- **Filesystem Synchronization (Rust-First Watcher):** Integrated the native Rust `notify` crate to recursively watch mounted workspaces. Streams debounced `workspace-fs-changed` events to keep the file tree in sync.
- **Typst PDF Export & Sanskrit Typography:** Robust Devanagari font cascade (`Kohinoor Devanagari`, `Noto Sans Devanagari`, `Noto Serif Devanagari`, `Devanagari MT`) for seamless ligatures and accents. Configurable page formats (A4 / US Letter) in Settings.
- **Finder & CLI Integration:** Double-clicking files in Finder or launching via CLI automatically replaces untouched empty drafts.
- **Performance & Code-Splitting:** Code-split heavy diagram and rendering libraries (Mermaid, KaTeX, Cytoscape), reducing the entry chunk from 2.2 MB to 491 kB.

---

### ZenTauri v1.1.22
- **Security & Path Validation (PDF Export):** Strict hardening of `export_pdf` against directory traversal and arbitrary writes. Validates null bytes, `.pdf` extension, sensitive directories (`.ssh`, `.gnupg`), and system roots.
- **Data Integrity & SQLite Cleanup on Deletion:** Native Rust command `delete_file_item` atomic deletion of files, folders, and SQLite records. Recursive directory synchronization with pruning.
- **Tauri Capabilities Cleaned:** Streamlined `fs:read-all` and `fs:write-all` capabilities.
- **Performance & LRU Caching:** Converted `markdownRenderCache` to true O(1) LRU eviction.
- **UX & Lifecycle State:** `autoSave.cancel()` and deterministic cleanup in `beforeunload` prevent dirty state drops or dangling timers.

---

### ZenTauri v1.1.21
- **Release Notes Display in Update Popup & Settings:** Interactive "What's new in vX.Y.Z?" accordion in update popup and Settings dialog, rendered with safe sanitization via DOMPurify.
- **CI/CD Hardening:** Updater manifest generation waits strictly on all release artifacts and cryptographic signatures across Darwin, Windows, and Linux.

---

### ZenTauri v1.1.20
- **Background Update Checks & 1-Click Installation:** Automatic check at launch (delayed by 4 seconds) and recurring every 4 hours. Frosted-glass notification banner with progress and 1-click relaunch.
- **Linux ARM64 Packaging:** Added native GitHub Actions packaging for `linux-aarch64` (AppImage and compressed archives).

---

### ZenTauri v1.1.19
- **Editor Data Integrity & Tab State:** Zero buffer drops on tab switching; autosave cleanly separated from auto-repair.
- **Security Sandbox:** Strict CSP without `unsafe-eval`; dynamically scoped filesystem access (`fs_scope().allow_directory`).
- **Typst PDF Math Formulae:** LaTeX math expressions translated into native Typst math syntax.
- **Live Preview Performance:** Migrated CodeMirror live preview to `ViewPlugin` with `view.visibleRanges` viewport virtualization.

---

### ZenTauri v1.1.18
- **macOS System Directory Protection:** Opening standalone files no longer mounts user home or Desktop as workspaces, eliminating TCC permission dialogs.
- **CLI & Working Directory Auto-Detection:** Automatically mounts current working directory when launched from terminal.
- **Birchville Design & Layout:** Cleaned up documentation layout, sidebar carets, and typography.
