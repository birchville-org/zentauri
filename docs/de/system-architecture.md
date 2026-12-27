---
title: System-Architektur
---

# 📐 System-Architektur

Zentauri basiert auf einem strikten **Rust-First**- und **Tauri-Native**-Ansatz. Dies garantiert maximale Performance, Speichersicherheit und Zukunftssicherheit für WebAssembly und moderne Rust-Toolchains.

---

## 1. Grundprinzipien

- **Kein schweres Node.js-Ökosystem:** Wir vermeiden schwere Node.js-Libraries (wie Playwright oder Electron) für Backend-Operationen.
- **Rust Backend (`src-tauri`):** Sämtliche Dateisystem-Operationen, Workspace-Indexierungen und Datenextraktionen erfolgen nativ in Rust.
- **Dumb UI (`src`):** Das Vue 3 Frontend fungiert als reine Präsentationsschicht und kommuniziert über schlanke Tauri IPC-Befehle mit dem Backend.

---

## 2. Komponenten-Topologie

```mermaid
flowchart TB
    subgraph Frontend["Vue 3 Frontend (src)"]
        UI["CodeMirror 6 Editor & Vue UI"]
        MD["markdown-it-extensible (Typst AST)"]
        GRAPH["v-network-graph (Knowledge Map)"]
    end

    subgraph Backend["Rust Backend (src-tauri)"]
        IPC["Tauri IPC Command Handlers"]
        DB["rusqlite (index.db)"]
        FS["Native File System Manager"]
        TYPST["typst-as-lib (PDF Engine)"]
    end

    subgraph Storage["Workspace"]
        ZENT["/.zentauri/index.db"]
        MD_FILES["Markdown Files (*.md)"]
    end

    %% Interactions
    UI <-->|Tauri IPC| IPC
    MD <-->|Tauri IPC| IPC
    GRAPH <-->|Tauri IPC| IPC
    
    IPC --> DB
    IPC --> FS
    IPC --> TYPST
    
    DB <--> ZENT
    FS <--> MD_FILES
    TYPST -->|Write native .pdf| FS
```

---

## 3. Datenbank & Indexierung

Zentauri verwaltet eine lokale SQLite-Datenbank (`.zentauri/index.db`) innerhalb jedes geöffneten Workspaces:

- **`files`**: Speichert Dateipfade, Ordnerstrukturen, Zeitstempel und Dateigrößen.
- **`markdown_metadata`**: Speichert extrahiertes YAML-Frontmatter wie `title`, `tags`, `iast` und `devanagari`.
- **`markdown_links`**: Bildet `[[Wiki-Links]]` und Standard-Links als Indexbasis ab (interaktive Graph-Oberfläche geparkt auf der [Roadmap](./roadmap)).

---

## 4. Nativer Typst PDF-Export (Aktiv)

Zentauri verzichtet vollständig auf Headless-Chromium-Engines oder Node.js-DTP-Werkzeuge zugunsten eines nativen Rust-Satzes. Über **Typst** (`typst-as-lib`, `typst-pdf`) im Tauri-Backend (`export_pdf`-IPC-Kommando, Tastaturkürzel `⌘P`) wird aus dem Markdown-Quelltext ein Typst-Dokument generiert und in Millisekunden direkt zu einem druckfertigen PDF mit STIX Two Text und Noto Serif Devanagari kompiliert – ohne externe CLI-Abhängigkeiten.

---

## 5. Sanskrit-Eingabesteuerung (Hybrid-Architektur)

Für indologische Mischtexte (Deutsch/Englisch + IAST/Devanāgarī) verfolgt Zentauri ein dreistufiges Hybrid-Konzept auf Applikationsebene statt fehleranfälliger OS-Tastaturlayouts oder reinem ASCII-Harvard-Kyoto:

1. **Kanonische Speicherung (Aktiv):** Persistenz im Markdown-Quelltext immer in standardkonformem IAST (`kṛṣṇaḥ`) oder Devanāgarī (`कृष्णः`).
2. **In-Editor IME (Teils aktiv / Roadmap v2.4.0+):** Compose-Sequenzen im Fliesstext für Sanskrit (v1.10.0) und Hindi (v2.3.0) aktiv; automatische Scope-basierte Live-Transliteration aus Harvard-Kyoto innerhalb von `《...》` und `⟪...⟫` im Backlog für v2.4.0+.
3. **Post-Hoc Tooling & Script-Spiegel (Aktiv):** Globale Tastaturkürzel (`⌥⌘D`, `⌥⌘H`, `⌥⌘S`), Toolbar-Schalter mit tag-sicherem Parsing sowie schreibgeschützter **Deva ⇄ IAST**-Script-Spiegel in Modus 1 (`《...》 / Blöcke` Standard-Scope, Sanskrit & Hindi).

Ausführliche Spezifikation und Entscheidungsmatrix siehe: [Sanskrit-Eingabearchitektur](./scholarly-input-architecture.md) und [Roadmap & Backlog](./roadmap).

---

## 6. Work-Modes Architektur (Philologische Desktop-Suite)

Um Feature-Creep im Kern-Editor zu vermeiden und gleichzeitig den vielfältigen Anforderungen von Editionsprojekten gerecht zu werden, gliedert sich Zentauri in drei zuschaltbare **Work-Modes** in der Activity-Bar:

1. **Modus 1: Markdown Authoring (Aktiv)**
   - Einzelfenster- und Split-Pane-Textverfassung (CodeMirror 6), spaltentauschbarer **Deva ⇄ IAST**-Script-Spiegel, KaTeX-Formeln, synchrone Pele-Diagramme und nativer Typst-PDF-Export.
2. **Modus 2: Synoptische Master-JSON Edition (Aktiv Kern / Roadmap v2.4.0+)**
   - Spezialisierter Split-Pane-Editor (`SynopticView.vue`) für historische Editionen (`book.json` / AST-Format wie in `brhadaranyaka`).
   - Kopplung von Scan-PDFs mit segmentierten Eingabefeldern (Devanāgarī, IAST, Übersetzung, Apparat); automatische Kompilierung nach TEI-P5 XML und Typst-PDF geplant für v2.4.0+.
3. **Modus 3: Dual PDF QA & Proofing (Aktiv / Roadmap v2.4.0+)**
   - 2-spaltiger Vektor-PDF- (`hayro_svg`) und Markdown-Vergleich (`diffCollation.ts`) mit synchronem Scroll-Lockstep, SWAP-Seitenwechsel, Reload und CLI-/Finder-Integration.
   - Visuelle Bounding-Box-Annotationen und 1-Klick-Review-Prompt für KIs (aktiv); annotierter PDF-Export geplant für Version 2.4.0+.

---

## 7. Datensicherheit & WebView-Hygiene

- **Atomare Datei-Persistenz (`save_file_atomic` & `export_pdf`):** Sämtliche Schreibvorgänge des Frontends (`src/lib/fileSave.ts`) sowie native PDF-Exporte laufen off-thread im Rust-Backend über eine eindeutige temporäre Datei (`.zentauri-tmp-*`) im Zielverzeichnis mit anschliessendem `sync_all` und atomarem Umbenennen (`tempfile::NamedTempFile::persist`), gefiltert im Workspace-Watcher.
- **Pfad-Boundary & Capabilities:** `src-tauri/capabilities/default.json` sperrt direkte Frontend-Datei-Schreibbefehle (`fs:allow-mkdir`/`remove`/`rename` statt `fs:write-all`). Rust validiert absolute Pfade, verhindert `..`-Traversierung, System-/Konfigurationsverzeichnisse und Symlink-Ausbrüche und prüft registrierte Workspaces bzw. freigegebene Tauri-`fs_scope`-Ziele.
- **Shortcut- & Vollbild-Hygiene:** `tauri-plugin-prevent-default` unterbindet kollidierende Browser-Shortcuts selektiv. Unter macOS fängt ein lokaler `NSEvent`-Monitor (`src-tauri/src/macos_escape.rs`) unmodifiziertes `Escape` im nativen Vollbildmodus nur für das Hauptfenster und nur bei aktiven UI-Overlays (`src/lib/dismissableSurface.ts`) ab.
