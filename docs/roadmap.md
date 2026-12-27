---
title: Roadmap & Feature Backlog
---

# 🗺️ Roadmap & Feature Backlog

This document tracks deployed milestones, architectural plans, and features parked in the backlog for upcoming releases (current release: **ZenTauri v2.3.1**, target: **v2.4.0+**).

---

## 📌 Implementation Status Overview

| Capability | Current Status | Target Milestone | Description |
| :--- | :--- | :--- | :--- |
| **Native Typst PDF Export** | ✅ **Active (v1.7.0+)** | v1.7.0 | Pure Rust Typst compilation in `src-tauri` (`typst-as-lib`, `typst-pdf`, STIX Two Text fontstack) |
| **Office & DOCX Ingest** | ✅ **Active (v1.8.0)** | v1.8.0 | Pure-Rust ingest (`docling-rs`) for `.docx`, `.odt`, `.rtf`, `.epub` with Unicode NFC sanitization |
| **Dual PDF QA Vector Viewer** | ✅ **Active (v1.7.0+)** | v1.7.0 | Rust-first vector PDF synchron-viewer (`hayro_svg`, %/page lockstep, SWAP, file associations) |
| **Editor Splitter & Soft-Wrap** | ✅ **Active (v1.8.2)** | v1.8.2 | Draggable vertical editor/preview split-divider (50/50 reset) & CodeMirror 6 soft line wrapping |
| **Duplicate File & Repeat Command** | ✅ **Active (v1.8.1)** | v1.8.1 | Native file duplication (`⌘⇧D`) and command repetition (`⌘Y` / `Ctrl+Y`) with undo sync |
| **Harvard-Kyoto & IAST Hotkeys** | ✅ **Active (v1.2.0–v2.3.1)** | v2.3.1 | Bidirectional shortcuts `⌥⌘D`, `⌥⌘H` & `⌥⌘S` (`《...》`) including uppercase IAST fix |
| **Academic Footnotes & Deflists** | ✅ **Active (v1.2.0)** | v1.2.0 | Standard `[^1]` footnotes and `Term\n: Definition` lists via markdown-it |
| **Synchronous Diagrams (Pele)** | ✅ **Active (v1.10.0+)** | v1.10.0 | Zero-lag synchronous Mermaid-compatible renderer via `pele.run` (~2.5 MB bundle reduction) |
| **Dual PDF QA Annotations & AI** | ✅ **Active (v2.0.0)** | v2.0.0 | Bounding-box annotation overlay on SVG pages, JSON export & 1-click AI Review Prompt |
| **Dual Markdown & Collation Diff** | ✅ **Active (v2.0.0)** | v2.0.0 | Side-by-side Markdown comparison (rendered & source) with word/character diacritic diff |
| **Synoptic Master-JSON (Mode 2)** | ✅ **Active (Core, v2.0.0)** | v2.0.0 | Split-pane editor for `book.json` editions alongside PDF scans (`⌘S`, `⌘↑`/`⌘↓`) |
| **Settings Modal, AutoSave & `+ Syntax` Popover** | ✅ **Active (v2.1.2–v2.1.3)** | v2.1.3 | 2-column Settings modal (`⌘,` / `Ctrl+,`), header AutoSave switch & searchable `+ Syntax` popover |
| **Script Mirror (`Deva ⇄ IAST`), `《...》` & Mobile UI** | ✅ **Active (v2.1.4–v2.3.1)** | v2.3.1 | Read-only `Deva ⇄ IAST` mirror (default `《...》 / Blocks` scope, `⇄`), delimiter-free IAST output & responsive toolbars |
| **Hindi-IAST (Textbook Rules & Compose Keys)** | ✅ **Core Active (v2.3.0) / 📋 Remaining** | v2.3.0 / v2.4.0+ | 1:1 Rust/JS Hindi-IAST transliteration & compose shortcuts active; `lang="hi"` tagging & ISO 15919 remaining |
| **In-Editor Live IME (Stage 2)** | 📋 **Backlog / Conceived** | v2.4.0+ | CodeMirror live Harvard-Kyoto conversion inside `《...》` (compose keys active since v1.10.0) |
| **Knowledge Graph & Wikilinks** | 📋 **Backlog / Parked** | v2.4.0+ | Re-integration of interactive graph, `[[` fuzzy autocomplete, and `Cmd+Click` navigation |
| **DOCX Export & CriticMarkup** | 📋 **Backlog / Conceived** | v2.4.0+ | Scholarly `.docx` export template and CodeMirror CriticMarkup track-changes visualization |
| **TEI-P5 Export (Mode 2)** | 📋 **Backlog / Conceived** | v2.4.0+ | Automated Rust compilation from `book.json` Master-JSON to TEI-P5 XML and Typst-PDF |
| **PDF -> Markdown Ingest** | 📋 **Backlog / Conceived** | v2.4.0+ | Dedicated text-PDF conversion into a new `.md` editor tab (File menu, Dual Viewer & context menu) |
| **Git Integration** | 📋 **Backlog** | v2.4.0+ | Centrally toggleable Git features, provider test, status/diff/history, local commits without auto-push |
| **Core Architecture Hardening (Tolaria Patterns)** | ✅ **Stage 1 implemented** / 📋 **Stages 2–3 Backlog** | v2.4.0+ | Stage 1 (atomic save, `prevent-default`, fullscreen `Escape`) active; Rust module split, composables, app config & Command Palette open |
| **QA Reference Dual-Pane** | 📋 **Backlog / Parked (v1.3.0)** | Backlog | Text-based dual-pane comparison (parked in v1.3.0 in favor of Mode 3: Dual PDF QA) |

---

## 1. Native Typst PDF Compilation

- **Status:** ✅ **Active / Deployed** (`src-tauri` via `typst-as-lib` & `typst-pdf`; STIX Two Text standard in v1.8.0)
- **Goal:** Completely replaces web-based HTML/WebKit print rendering with instantaneous, publication-grade academic PDF typesetting powered directly by the native Typst compiler in Rust (`⌘P`).

### Key Milestones & Remaining Work:
1. **Direct AST Mapping (✅ Active):** Compiles Markdown AST elements, Payer container boxes, KaTeX formulas, balanced `《...》`/`⟪...⟫` spans (including `:sig`/`mark` parity since `v2.3.1`), and metadata into semantic Typst markup.
2. **Academic Layouts & Font Cascades (✅ Active):** Automated page numbering, margins, and the Birchville Scholarly Fontstack (*STIX Two Text*, *Gentium Plus*, *Noto Serif Devanagari*).
3. **No Heavy Chromium/Node Dependencies (✅ Active):** Zero-overhead binary builds without Playwright or headless browsers.
4. **Future Enhancements (📋 Target: v2.4.0+):** User-configurable Typst template selection (monograph, article, synoptic edition), multi-column critical apparatus, and proper handling of Markdown footnote definitions (`[^1]: ...`) in Typst output.

---

## 2. In-Editor Live IME (Stage 2 of Sanskrit Hybrid Framework)

- **Status:** Partially Active (`Compose keys` Sanskrit `v1.10.0`, Hindi `v2.3.0`, `⌥⌘S` wrapping & Script Mirror `v2.3.1`) / 📋 Scope-based live IME in backlog (**v2.4.0+**)
- **Goal:** Context-aware real-time transliteration directly inside the CodeMirror 6 editor without switching operating system keyboard layouts.

### Planned & Active Stages:
- **Stage 1 (Canonical Storage):** ✅ *Active* — Markdown source always persists standard IAST or Unicode Devanāgarī.
- **Stage 2 (In-Editor Live IME):**
  - **Compose Sequences (✅ Active):** Fast inline character sequences in running prose for Sanskrit (`.r` => `ṛ`, `-a` => `ā`, `~n` => `ñ`, etc.) and Hindi (`^n`, nasal vowels `~a`, Nuktas `.g`/`.k`, `,r`, `^o`/`^e`) with context guards for footnotes, KaTeX math, and code.
  - **Scope-Based Live IME (📋 Backlog, Target: v2.4.0+):** While typing inside Sanskrit brackets (`《...》` or `⟪...⟫`), ASCII Harvard-Kyoto (`kRSNaH`) is converted to IAST (`kṛṣṇaḥ`) or Devanāgarī (`कृष्णः`) in real time.
- **Stage 3 (Post-Hoc Transliteration & Script Mirror):** ✅ *Active* — Global shortcuts `⌥⌘D`, `⌥⌘H`, and `⌥⌘S`, plus the read-only `Deva ⇄ IAST` Script Mirror (default scope `《...》 / Blocks`).

> [!NOTE]
> **OS Keyboard Compatibility:** Direct input via OS keyboards (such as EasyUnicode or Mac Option-keys) is always passed through unmodified and will never be constrained by Stage 2.

---

## 3. Knowledge Graph & Bidirectional Wikilinks

- **Status:** 📋 Backlog (temporarily deactivated in active UI to reduce bundle size by ~600 kB)
- **Components:** `src/components/GraphView.vue`, `src-tauri/src/db.rs` (SQLite Workspace Indexer)

### Planned Enhancements upon Re-Activation:
1. **Editor Autocomplete for Wikilinks (`[[`):** Fuzzy document search popup when typing `[[` in CodeMirror.
2. **Direct Source Code Navigation (`Cmd+Click`):** Instant jumping to linked target files.
3. **Backlinks Inspector:** Dedicated sidebar panel for incoming cross-references.
4. **Graph Filters & Orphan Detection:** Isolate unlinked notes and filter by tags or folders.

---

## 4. Dual PDF & Markdown QA / Proofing (Work-Mode 3)

- **Status:** ✅ **Active (Vector Viewer, Dual Markdown, Collation Diff, Bounding-Box Annotations & AI Prompt)** / 📋 **Flattened PDF Export & LLM Automation in Backlog (v2.4.0+)**
- **Goal:** Comprehensive side-by-side collation and AI-assisted proofing of re-typeset editions against historical reference PDFs or Markdown sources.

### Active Features:
- **High-Fidelity Vector Rendering:** Direct SVG rendering of PDF pages via `hayro_svg` in Rust with ID isolation and sharp zooming.
- **Synchronous Dual-Viewer:** Percentage-based and page-lockstep synchronized scrolling, SWAP toggle, and fit-width modes.
- **Dual Markdown & Philological Collation Diff:** Side-by-side Markdown comparison (rendered & raw source) with word- and character-level diacritic highlighting (`diffCollation.ts`).
- **Normalized Overlay & Bounding Boxes:** Click-and-drag box annotations on rendered SVG vector pages with Proofing Drawer and JSON export.
- **Web-First AI Prompt Generator:** 1-click clipboard prompt containing document metadata, bounding-box findings, and collation diff stats for Claude/ChatGPT/Gemini.
- **System Launch & File Associations:** Direct file launch from macOS Finder and CLI (`open -a ZenTauri --args file1.pdf file2.pdf`).

### Planned Proofing Extensions:
1. **Annotated PDF Export & Automation (📋 Target: v2.4.0+):** Direct export of flattened PDF with embedded visual annotations (`<name>_annotated.pdf`) and optional local Ollama diff-patching.

---

## 5. Synoptic Master-JSON Editor (Work-Mode 2)

- **Status:** ✅ **Active Core Split-Pane Editor (`SynopticView.vue`)** / 📋 **TEI-P5 & Typst Export Pipeline Planned (v2.4.0+)**
- **Goal:** Segmented, split-pane editing of scanned historical editions (`book.json` / AST format) without requiring error-prone manual TEI-XML markup.

### Active Features:
1. **Split-Pane Scan Alignment:** Historical PDF scan on the left, structured segment entry on the right (`⌘S` save, `⌘↑`/`⌘↓` segment navigation).
2. **Field-Based Segments:** Dedicated inputs for Devanāgarī, IAST, translations, and philological apparatus with bidirectional Sanskrit transliteration.

### Planned Features (Target: v2.4.0+):
1. **Automated Export Pipeline:** Native Rust compilation from Master-JSON into standard TEI-P5 XML (`<ab>` parallelism) and Typst-PDF.
2. **Silent Auto-Repair & Validation:** Automatic normalization of quotation marks, dandas, and JSON structure on save.

---

## 6. DOCX Interoperability & CriticMarkup (Word Bridge)

- **Status:** ✅ **Ingest Active (v1.8.0 via `docling-rs`)** / 📋 **Export & CriticMarkup on Roadmap (v2.4.0+)**
- **Goal:** Lossless bridge to Microsoft Word-centric academic publishers and reviewers under a strict **Plain Text First** doctrine.

### Implemented Ingest Architecture (v1.8.0):
- **Plain Text as Canon:** Markdown is the persistent Single Source of Truth. `.docx` is strictly an ingest and export format.
- **Pure-Rust Office Ingest:** Direct native parsing of `.docx`, `.odt`, `.rtf`, `.epub`, `.pptx`, and `.xlsx` via `docling-rs` without Python or Pandoc dependencies.
- **Safe Import Buffer:** Converted documents open in a new unsaved tab (`<file>.md`), ensuring original files are never overwritten.
- **Sanitization & Unicode NFC:** Strips invisible control characters (soft hyphens, zero-width spaces, BOM) and enforces Unicode NFC normalization for IAST diacritics.

### Planned Scholarly Extensions (Target: v2.4.0+):
1. **Scholarly Export Template:** Compilation to `.docx` using a pre-configured reference template guaranteeing correct academic font hierarchies (*STIX Two Text*, *Gentium Plus*, *Noto Serif Devanagari*) plus native Word footnotes.
2. **In-Editor CriticMarkup:** Converting Word Track Changes/comments and visually rendering inline edits/comments in CodeMirror 6 (`{++inserted++}`, `{--deleted--}`, `{>>comment<<}`) with 1-click accept/reject controls.

---

## 7. Synchronous Diagram Engine via Pele (`pele.run`)

- **Status:** ✅ **Active / Deployed** (since v1.10.0)
- **Goal:** Replaces asynchronous Mermaid (v11/12) with a zero-dependency synchronous renderer to eliminate rendering lag and reduce bundle size.

### Key Advantages:
1. **Zero-Lag Synchronous Rendering:** Eliminates debounce timers and async DOM mutation in the preview by rendering diagrams directly in `markdown-it`.
2. **Bundle Size Reduction:** Reduces distribution bundle size by ~2.5 MB by eliminating Mermaid's heavy chunk graph.
3. **Birchville Theming:** Direct styling through standard CSS custom properties (`--pele-bg`, `--pele-fg`, `--pele-accent`), supporting instant light/dark theme switching.
4. **Vector Embedding in HTML Export:** Direct embedding of vector SVGs into standalone HTML exports under a strict `script-src 'none'` Content Security Policy.

---

## 8. Hindi-IAST & ISO 15919 Support (Remaining Scope)

- **Status:** ✅ **Compose keys, textbook transliteration & language profile active (v2.3.0)** / 📋 **`lang="hi"` tagging & strict ISO 15919 option (Target: v2.4.0+)**
- **Already Deployed (`v2.3.0`):** Deterministic Hindi-IAST engine across Rust and JS (`hindi_transliteration.rs` / `hindiTransliteration.ts`) with Nuktas, Candrabindu tilde nasalization, and Ohala schwa deletion, Hindi compose shortcuts (`^n`, `~a`, `.g`, `.k`, `,r`, `^o`, `^e`), and the `Auto | Sanskrit | Hindi` selector in the Script Mirror.
- **Remaining Milestones:**
  1. **Language Tagging (`lang="hi"` / `lang="hi-Latn"`):** End-to-end language tagging across HTML preview, HTML export, and Typst PDF (`locl` OpenType localization) without modifying the read-only `markdown-it-extensible` plugin.
  2. **Strict ISO 15919 Option & Font Stacks:** Optional switch between textbook convention and strict ISO 15919 (`ē`/`ō`, `m̐`), expanded Latin OpenType font stacks (*Gentium Plus*, *Noto Serif*), and language-neutral UI labels in `Settings.vue` and `SynopticView`.

---

## 9. PDF -> Markdown Ingest

- **Status:** 📋 **Backlog / Conceived (Target: v2.4.0+)**
- **Goal:** Dedicated extraction of text-layer PDFs (scanned image-only PDFs without OCR remain out of scope) into a new, unsaved `.md` editor tab (`isDirty = true`).
- **Entry Points:** File menu (`Import PDF as Markdown...`), Dual Viewer (`PdfDualViewer.vue` alongside `Reload` / `Change...`), and FileTree context menu.

---

## 10. Git Integration (Workspace Versioning & Sync)

- **Status:** 📋 **Backlog (Target: v2.4.0+)**
- **Planned Stages:**
  1. **Master Toggle & Provider Test:** Centrally toggleable "Enable Git Features" switch in Settings with provider choice (system `git` / optional `git2`) and a pre-save environment check button.
  2. **Status, Diff & History:** Branch and dirty-state indicators in `StatusBar`/`FileTree`, plus diff and commit-history views for the active document.
  3. **Local Commits Without Auto-Push:** UI staging and local commits respecting pre-commit hooks (`gitleaks`), optional pull/fetch interval, and strict no-auto-push semantics.

---

## 11. Core Architecture Hardening (Tolaria Patterns)

- **Status:** ✅ **Stage 1 implemented** / 📋 **Stages 2–3 in Backlog (Target: v2.4.0+)**
- **Implemented & Planned Stages (excluding telemetry, AI agent runners, or WYSIWYG bloat):**
  1. **Stage 1 (Data Integrity & WebView Hygiene — implemented):** Atomic saving (`save_file_atomic` and `export_pdf` via temp file + `rename`) with server-side workspace, FS-scope, and symlink boundary checks in Rust plus tightened FS capabilities; `tauri-plugin-prevent-default` and macOS fullscreen `Escape` handling via active dismissable-surface tracking.
  2. **Stage 2 (Modularization & Native App Config):** Split `src-tauri/src/lib.rs` into domain modules (`menu.rs`, `watcher.rs`, `typst_export.rs`, `pdf_render.rs`, `transliteration.rs`, `ingest.rs`, `settings.rs`); slim down `App.vue` via `src/composables/`; persist app settings as JSON in OS config directory with one-time `localStorage` migration.
  3. **Stage 3 (UX & Large Payloads):** Command Palette (`Cmd+K` / `Ctrl+K`) including explicit "Reload from disk" and streaming/binary IPC for very large scan PDFs and `book.json` editions.
