---
title: ZenTauri Philological Workbench — User Manual
---

# 📖 ZenTauri Philological Workbench — User Manual

> **An integrated, native desktop workbench for digital humanities: Scholarly authoring (EN/DE/SA), synoptic Master-JSON critical editions, and dual-vector PDF collation.**

---

## 🏛️ Introduction & Product Philosophy

The **ZenTauri Philological Workbench** was born out of real-world editorial challenges in major digital humanities projects (such as the *Payer Sanskrit Course* and the synoptic critical edition of the *Bṛhadāraṇyaka-Upaniṣad*). It is neither a generic markdown notepad nor a bloated office suite, but a **specialized precision environment for scholarly textual editing**.

### The Conventional Word Processing Dilemma (MS Word & Co.)
In academic editing and translation, philologists frequently resort to Microsoft Word simply due to a lack of viable alternatives. However, when applied to critical edition workflows, traditional word processors fail consistently:
1. **Font Mixing & Script Chaos:** Mixing European languages with Sanskrit (IAST diacritics, Vedic accents, Devanāgarī script) causes jumping line heights, broken ligatures, and unpredictable font substitutions.
2. **Collation & Synoptic Fragility:** Multi-column alignments (e.g. Scan ⇄ Original text ⇄ Translation ⇄ Critical Apparatus) break across page boundaries.
3. **Multi-Tier Apparatus:** Managing manuscript variants, parallel testimonies, and philological commentary simultaneously overwhelms standard footnote engines.
4. **The TEI-XML Dilemma:** While standard TEI-P5 XML is universally required by research libraries and archives, manually authoring raw XML tags during drafting is painfully tedious and error-prone.

### The Four Core Principles of ZenTauri

ZenTauri addresses these challenges through four foundational principles:

1. **The 3 Work-Modes Architecture (Functional Separation):**
   Rather than cluttering the screen with every conceivable tool, the Activity Bar toggles between three distinct modes:
   - **Mode 1 (Authoring):** Fast, distraction-free writing in extended scholarly Markdown.
   - **Mode 2 (Synoptic Edition & Master-JSON):** Segmented editing of historical scanned editions (`book.json` / AST format) in split-pane (Scan PDF on the left ⇄ structured segment editor on the right).
   - **Mode 3 (Dual PDF QA & Proofing):** Dual-vector PDF comparison (original scan vs. re-typeset edition) with visual bounding-box annotations and 1-click AI correction prompts.

2. **Dual Data Architecture (The Two Philological Text Types):**
   - *Text Type A (Linear Running Prose: Lessons, notes, essays):* Stored canonically as pure **Markdown**.
   - *Text Type B (Segmented Corpora & Historical Editions like Böhtlingk or Bṛhadāraṇyaka):* Stored canonically as structured **Master-JSON (`book.json`)**.
   Each text type possesses its own natural, immutable *Single Source of Truth*.

3. **Plain Text First & Interoperability (Compilation over Manual Tagging):**
   Scholars never type raw TEI-P5 XML or unstable OOXML binary schemas by hand.
   - **DOCX files** are automatically ingested and sanitized into clean Markdown via a native Rust/Pandoc pipeline.
   - **Publisher DOCX manuscripts** (*STIX Two Text* / *Gentium Plus* / *Noto Serif Devanagari*), **standard TEI-P5 XML**, **Typst academic PDFs**, and **web synopses** are compiled on-demand as downstream distribution targets.

4. **Rust-First Desktop Core:**
   Zentauri ships as a lightweight ~30 MB native binary on macOS, launching instantaneously without heavy Node.js or Chromium runtime overhead. PDF rendering is vector-based SVG (`hayro_svg`), and workspace indexing runs on an embedded SQLite database.

---

## 🗺️ User Manual Chapter Outline

This manual is organized into six comprehensive parts. Active features are immediately available, while upcoming modules are clearly designated by their roadmap status:

### Part I: Fundamentals & Workspace
- **Chapter 1: Installation & Workspace Architecture** (System requirements, project folders, local SQLite index)
- **Chapter 2: User Interface & Navigation** (Activity Bar, File Explorer, document search, split-pane ergonomics)

### Part II: Work-Mode 1 — Scholarly Authoring (Markdown)
- **Chapter 3: Scholarly Markdown & Container Boxes** (Grammar boxes, Payer syntax, Danda punctuation, table line breaks via `:br`)
- **Chapter 4: Multilingual Input & Sanskrit Typography** (IAST, Devanāgarī brackets `《...》`, transliteration shortcuts `⌥⌘D` / `⌥⌘H`, live IME)
- **Chapter 5: Math, Diagrams & Hyperlinking** (KaTeX formulas, Mermaid diagrams, footnotes `[^1]`, definition lists)
- **Chapter 6: Compilation & Export** (Native Typst PDF compilation, standalone HTML export adhering to Modern Web Guidance)

### Part III: Work-Mode 2 — Synoptic Master-JSON Edition *(Active)*
- **Chapter 7: Master-JSON Concept (`book.json`)** (The Bṛhadāraṇyaka edition architecture as an AST Single Source)
- **Chapter 8: Split-Pane Collation Layout** (Historical PDF scan on the left ⇄ structured segment inputs on the right)
- **Chapter 9: Segment-Based Fields** (Devanāgarī, IAST, translations, critical variants, philological apparatus)
- **Chapter 10: Silent Auto-Repair & Validation** *(Planned)* (Background auto-repair of quotation marks, dandas, and JSON syntax on save)
- **Chapter 11: TEI-P5 XML & Synoptic HTML Compilation** *(Planned)* (Automated generation of `<ab>`-aligned TEI archives and web presentations)

### Part IV: Work-Mode 3 — Dual PDF & Markdown QA / Proofing *(Active)*
- **Chapter 12: Dual-Vector Synchronous Viewer & Markdown Comparison** (Loading parallel PDFs or Markdown files, one-click SWAP control)
- **Chapter 13: Scroll Synchronization Modes** (Percentage scroll, page lockstep, independent scrolling)
- **Chapter 14: Normalized Bounding-Box Annotations & Philological Collation Diff** (Click-and-drag overlays on vector SVGs and word/character-level diacritic diffing for Markdown)
- **Chapter 15: Web-First AI Correction Bridge** (1-click clipboard prompt for Claude, ChatGPT, and Gemini)
- **Chapter 16: Flattened Annotated PDF Export** *(Planned)* (Embedded markings for human reviewers and multimodal vision models)

### Part V: Interoperability & Word Workflows
- **Chapter 17: DOCX Ingest (Import & Sanitization)** *(Conceived)* (Stripping Word styling debris, Unicode NFC normalization)
- **Chapter 18: DOCX Export (Publisher Manuscripts)** *(Conceived)* (Scholarly Reference Template with *STIX Two Text* / *Gentium Plus* & footnotes)
- **Chapter 19: Track Changes & CriticMarkup** *(Conceived)* (Visual editorial reviews via `{++added++}`, `{--deleted--}`, `{>>notes<<}`)

### Part VI: Configuration & Reference
- **Chapter 20: Stylesheet Customization (`custom.css`)** (Birchville Scholarly Synthesis design tokens, custom containers)
- **Chapter 21: Keyboard Shortcuts & Productivity Cheatsheet** (Complete shortcut reference for macOS and Windows/Linux)

---

## 🛠️ Practical Guide to Active Features

### 1. User Interface & File Tree (Part I)
- **Activity Bar:** Quickly switch between File Explorer, Workspace Search, Document Outline (Mode 1 heading tree), Cheatsheet, and Settings. In Mode 3 (`pdf-qa`), the four document export/print buttons above Settings are automatically hidden.
- **File Menu Enhancements (`Open Recent`, `Export Again`, `Always on Top`):** Access up to 10 recently opened files via `File > Open Recent`, repeat the active tab's last Typst PDF or HTML export without a save dialog via `File > Export Again` (`⌘⌥E` / `Ctrl+Alt+E`), and pin the window above other applications via `Window > Always on Top`.
- **Split-Pane & Resizable Divider:** Synchronized live preview pairing CodeMirror 6 with the rendered HTML output or the read-only **Deva ⇄ IAST Script Mirror**. On desktop viewports (`>= 768 px`), drag the vertical divider to adjust pane widths (double-click resets to 50/50) and click **⇄** in the preview pane bar to swap the left and right columns; on narrow viewports (`< 768 px`), editor and preview stack vertically with the divider hidden (**⇄** swaps top and bottom panes).
- **Editor Line Wrapping (Soft-Wrap):** Editor text dynamically wraps to adapt to the pane width by default. Can be toggled on or off in Settings (⚙️).
- **Inline Renaming:** Rename notes and folders inline in the tree without popups (`Enter` commits, `Escape` cancels).

### 2. Scholarly Container Blocks (Mode 1)
Zentauri provides built-in Payer-compliant container boxes:

::: grammar-box
**Grammar Paradigm:**
devo viṣṇuḥ = ⟪देवो⟫ ⟪विष्णुः⟫ = "Viṣṇu is a god."
:::

- `::: grammar-box`: Golden border for morphological paradigms and sound laws.
- `::: warning-box`: Terracotta/red border for didactic alerts and linguistic pitfalls.
- `::: verse-box`: Indented block for Ślokas, mantras, and metrical schemas.
- `::: note-box`: Slate navy box for philological observations and citations.
- `::: indent`, `::: center`, `::: media`, `::: no-header`: Structural layout blocks.
- `::: de`, `::: sa`, `::: hi`, `::: iast`: Language & script-scope blocks for mixed-text control in the Script Mirror.
- `::: info`, `::: tip`, `::: warning`, `::: danger`, `::: details`: Standard VitePress alerts.
- Backward-compatibility aliases: `grammar-box2` (secondary paradigm), `important` (`warning-box`), `literatur-box` (`note-box`), `compact` (`verse-box`).

### 3. Sanskrit Typography & Hotkeys (Mode 1)
- **File Operations & Command Hotkeys:**
  - `⌘⇧D` / `Ctrl+Shift+D`: Duplicate active file (*Duplicate File*).
  - `⌘Y` / `Ctrl+Y`: Repeat last command or Redo after an Undo.
  - `⌘B` / `Ctrl+B`: Format selection as bold (`**...**`).
  - `⌘I` / `Ctrl+I`: Format selection as italic (`*...*`).
- **Script Chevrons (`《...》` / `⟪...⟫`):** Any Devanāgarī enclosed in `《धर्मक्षेत्रे कुरुक्षेत्रे》` or `⟪...⟫` is rendered in the Devanāgarī font stack with delimiter brackets hidden in HTML/PDF. Balanced chevrons containing pure IAST/Latin text (`《Chandas》`, `《Gāyatrī》`) also hide their delimiter brackets in HTML preview, Typst PDF export, and the Script Mirror while keeping the normal Latin body font unchanged (`《...》` stays visible in the editor).
- **Bidirectional Transliteration & Script Mirror (`Deva ⇄ IAST`):**
  - `⌥⌘D` (Option+Cmd+D): Toggle selection between **IAST** (`kṛṣṇaḥ`) and **Devanāgarī** (`कृष्णः`).
  - `⌥⌘H` (Option+Cmd+H): Toggle selection between **Harvard-Kyoto** (`kRSNaH`) and **Devanāgarī**.
  - `⌥⌘S` (Option+Cmd+S): Wrap or unwrap the current selection (or word under cursor) in `《...》` script chevrons.
  - **Script Mirror Pane (`Deva ⇄ IAST`):** Switch the preview pane between **HTML** and **Deva ⇄ IAST** to inspect the live read-only transliteration alongside the editor, choose the language profile (**Auto / Sanskrit / Hindi**, auto-detected from `lang: hi|sa` frontmatter and overridable per `::: hi` / `::: sa` block, supporting textbook Hindi-IAST with Nuktas, Candrabindu tilde vowels, and Ohala schwa deletion) and direction (**Auto / Deva → IAST / IAST → Deva**), toggle mixed-text scope between **`《...》` / Blocks** (default for mixed prose: converts only `《...》`, `⟪...⟫`, `::: sa`, `::: hi`, `::: iast`) and **Document** (1-click switch for pure Sanskrit/Hindi files, excluding `::: de ... :::` and `:de[...]`), copy the converted Markdown, or swap panes left/right (`⇄`).
- **Sanskrit & Hindi IAST Compose Shortcuts (`sanskrit-compose.ts`):** For systems without a dedicated IAST OS keyboard layout, typing two characters consecutively in the editor replaces them with Unicode IAST (uppercase letters work identically, e.g. `-A` => `Ā`, `.R` => `Ṛ`):

| Group | Sequences => Output |
| :--- | :--- |
| **Macrons (Long Vowels)** | `-a` => `ā`, `-i` => `ī`, `-u` => `ū` |
| **Underdots (Retroflex, Liquids, Anusvāra, Visarga)** | `.r` => `ṛ`, `.l` => `ḷ`, `.m` => `ṃ`, `.h` => `ḥ`, `.t` => `ṭ`, `.d` => `ḍ`, `.n` => `ṇ`, `.s` => `ṣ` |
| **Palatal, Velar & Long Vocalic Liquids** | `'s` => `ś`, `~n` => `ñ`, `^n` => `ṅ`, `~r` / `-ṛ` => `ṝ`, `~l` / `-ḷ` => `ḹ` |
| **Hindi Nasal Vowels (Candrabindu)** | `~a` => `ã`, `~i` => `ĩ`, `~u` => `ũ`, `~e` => `ẽ`, `~o` => `õ`, `ā~` => `ā̃`, `ī~` => `ī̃`, `ū~` => `ū̃` |
| **Hindi Nukta, Textbook `r̥` & Loan Vowels** | `.g` => `ġ`, `.k` => `ḵ`, `,r` => `r̥`, `^o` => `ô`, `^e` => `ê` |

  - *Automatic Suppression:* Compose sequences are suppressed inside fenced/inline code, KaTeX math, footnotes (`[^...]`), strikethrough (`~~`), `--`/`..`, Markdown link targets (`](...)`), URLs, filesystem paths, and HTML tags.
  - *Custom OS Layouts (e.g. `IAST-CH` or EasyUnicode):* If you already use a custom OS keyboard layout covering Sanskrit and Hindi, you can disable **Sanskrit Compose-Keys** under `⌘,` (**Settings -> Input & Philology**) and continue typing native Unicode directly.
- **Footnotes & Definition Lists:**
  - Standard footnotes using `[^1]` inline and `[^1]: Footnote body` at the bottom.
  - Lexical definition lists via `Term\n: Definition`.

### 4. Synoptic Edition (Mode 2) & Dual QA / Collation (Mode 3)
- **Work-Mode Switching:** Toggle between **Modus 1** (`⌘1`), **Modus 2** (`⌘2`), and **Modus 3** (`⌘3`) via the header switcher or keyboard shortcuts. ZenTauri automatically saves and restores your last valid window geometry (position and size) across launches.
- **Synoptic Master-JSON (`book.json`, Mode 2):** Open a `book.json` edition alongside a reference scan PDF. Navigate segments with `⌘↑` / `⌘↓`, edit Devanāgarī, IAST, translation, and apparatus fields directly, and save with `⌘S`.
- **Dual PDF & Markdown Collation (Mode 3):**
  - **PDF ⇄ PDF:** Pages are compiled as vector SVG via `hayro_svg` for sharp typography at any zoom level.
  - **Markdown ⇄ Markdown:** Load two `.md` files side-by-side and switch each pane between **Rendered** scholarly preview and **Source** view.
  - **Philological Collation Diff:** Toggle **Diff** in the toolbar to highlight word substitutions, additions, deletions, and intra-word diacritic changes (such as `samskrtam` ⇄ `saṃskṛtam`) while preserving Markdown structure.
  - **Bounding-Box Annotations & AI Review Prompt:** Draw normalized bounding-box annotations on PDF pages, manage them in the Proofing Drawer, export them as JSON, or copy a structured **AI Review Prompt** (including collation diffs) to the clipboard.
  - **Sync Modes, SWAP & Reload:** Synchronize scrolling by `% (Percentage)`, `Page (Lockstep)`, or `Off`, flip left/right documents with **SWAP**, and re-read an externally updated PDF or Markdown file from disk using the **Reload** button next to `Change...`.

### 5. Custom Styling (`custom.css`)
Override colors, fonts, and container styles via `~/.config/zentauri/custom.css` (macOS/Linux) or `%APPDATA%\zentauri\custom.css` (Windows):

```css
/* Custom styling for grammar boxes */
.vp-doc .custom-block.grammar-box,
.grammar-box {
  background-color: #fcf9f2 !important;
  border-left-color: #b45309 !important;
}
```

### 6. Office & Document Ingest (DOCX & ODT)

ZenTauri incorporates a native, pure-Rust ingest engine powered by `docling-rs`. Existing manuscripts and source documents from Microsoft Word (`.docx`) and LibreOffice/OpenOffice (`.odt`) can be imported directly into clean Markdown without external dependencies (no Python, no Pandoc, no LibreOffice).

#### Import Methods
- **Drag & Drop:** Drag any `.docx` or `.odt` file directly from macOS Finder / file manager into the active ZenTauri window.
- **Open File Menu:** Via `File > Open File...` (`Cmd+O` / `Ctrl+O`) or from the workspace file tree.

#### Conversion Notice & Behaviors
Upon selecting or dropping an office document, an informative confirmation prompt is presented:
1. **Conversion to Markdown:** Body text, heading hierarchies, standard formatting (bold, italic), lists, tables, and footnotes are cleanly mapped into standard Markdown.
2. **Layout Details:** Proprietary office layout specifics (such as multi-column desktop publishing layouts, floating text frames, absolute image offsets, WordArt, custom table cell widths, and non-standard page margins) cannot be represented in Markdown by design. All textual and semantic structures are completely preserved.
3. **Markdown-Only Persistence:** The ingested document opens in a new editor tab `<Filename>.md` marked as unsaved (`isDirty`). ZenTauri exclusively saves documents in Markdown format (`.md`).
4. **Source File Safety:** The original `.docx` or `.odt` binary file on disk remains untouched and will never be overwritten.
