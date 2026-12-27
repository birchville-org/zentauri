---
title: Roadmap & Feature-Backlog
---

# 🗺️ Roadmap & Feature-Backlog

Dieses Dokument erfasst umgesetzte Meilensteine, geplante Ausbau-Features und zurückgestellte Funktionen für künftige Versionen (aktueller Stand: **ZenTauri v2.3.1**, Ziel: **v2.4.0+**).

---

## 📌 Statusübersicht der Features

| Funktion | Aktueller Status | Zielversion | Beschreibung |
| :--- | :--- | :--- | :--- |
| **Nativer Typst-PDF-Export** | ✅ **Aktiv (v1.7.0+)** | v1.7.0 | Reiner Rust-Typst-Satz im Backend (`typst-as-lib`, `typst-pdf`, STIX Two Text Fontstack) |
| **Office- & DOCX-Ingest** | ✅ **Aktiv (v1.8.0)** | v1.8.0 | Pure-Rust Ingest (`docling-rs`) für `.docx`, `.odt`, `.rtf`, `.epub` mit Unicode NFC-Normalisierung |
| **Dual PDF QA Vektor-Viewer** | ✅ **Aktiv (v1.7.0+)** | v1.7.0 | Rust-First Vektor-Synchron-Viewer (`hayro_svg`, %/Seiten-Lockstep, SWAP, Dateiverknüpfungen) |
| **Editor-Trenner & Soft-Wrap** | ✅ **Aktiv (v1.8.2)** | v1.8.2 | Verschiebbare Split-Trennlinie (50/50-Reset) & CodeMirror 6 automatischer Zeilenumbruch |
| **Datei duplizieren & Befehl wiederholen** | ✅ **Aktiv (v1.8.1)** | v1.8.1 | Native Dateiduplizierung (`⌘⇧D`) und Befehlswiederholung (`⌘Y` / `Ctrl+Y`) mit Undo-Synchronisation |
| **Harvard-Kyoto & IAST Shortcuts** | ✅ **Aktiv (v1.2.0–v2.3.1)** | v2.3.1 | Bidirektionale Tastenkürzel `⌥⌘D`, `⌥⌘H` & `⌥⌘S` (`《...》`) inkl. IAST-Grossbuchstaben-Fix |
| **Wissenschaftliche Fussnoten & Deflists** | ✅ **Aktiv (v1.2.0)** | v1.2.0 | Standard `[^1]` Fussnoten und `Begriff\n: Definition` Definitionslisten |
| **Synchrone Diagramme (Pele)** | ✅ **Aktiv (v1.10.0+)** | v1.10.0 | Verzögerungsfreier, synchroner Mermaid-kompatibler Renderer via `pele.run` (~2,5 MB Ersparnis) |
| **Dual PDF QA Annotationen & KI** | ✅ **Aktiv (v2.0.0)** | v2.0.0 | Bounding-Box Overlays auf SVG-Seiten, JSON-Export & 1-Klick AI Review Prompt |
| **Dual Markdown & Kollations-Diff** | ✅ **Aktiv (v2.0.0)** | v2.0.0 | Paralleler Markdown-Vergleich (Gerendert & Quelltext) mit Wort-/Zeichen-Diff für Diakritika |
| **Synoptischer Master-JSON (Modus 2)** | ✅ **Aktiv (Kern, v2.0.0)** | v2.0.0 | Split-Pane-Editor für `book.json`-Editionen neben Scan-PDFs (`⌘S`, `⌘↑`/`⌘↓`) |
| **Settings-Dialog, AutoSave & `+ Syntax`-Popover** | ✅ **Aktiv (v2.1.2–v2.1.3)** | v2.1.3 | 2-Spalten-Settings (`⌘,` / `Ctrl+,`), Header-AutoSave-Switch & durchsuchbares `+ Syntax`-Popover |
| **Script-Spiegel (`Deva ⇄ IAST`), `《...》` & Mobil-Layout** | ✅ **Aktiv (v2.1.4–v2.3.1)** | v2.3.1 | Schreibgeschützter `Deva ⇄ IAST`-Spiegel (Standard-Scope `《...》 / Blöcke`, `⇄`), klammerfreie IAST-Ausgabe & responsive Toolbars |
| **Hindi-IAST (Lehrbuch-Konvention & Compose-Keys)** | ✅ **Kern aktiv (v2.3.0) / 📋 Restpunkte** | v2.3.0 / v2.4.0+ | 1:1 Rust/JS Hindi-IAST-Transliteration & Compose-Keys aktiv; `lang="hi"`-Tagging & ISO 15919 offen |
| **In-Editor Live-IME (Stufe 2)** | 📋 **Backlog / Konzipiert** | v2.4.0+ | CodeMirror-Echtzeitwandlung aus Harvard-Kyoto in `《...》` (Compose-Keys aktiv seit v1.10.0) |
| **Wissensgraph & Wikilinks** | 📋 **Backlog / Pausiert** | v2.4.0+ | Re-Integration des Graphen, `[[`-Autovervollständigung und `Cmd+Klick`-Navigation |
| **DOCX-Export & CriticMarkup** | 📋 **Backlog / Konzipiert** | v2.4.0+ | Akademisches `.docx`-Verlags-Exporttemplate und CodeMirror CriticMarkup Track-Changes |
| **TEI-P5-Export (Modus 2)** | 📋 **Backlog / Konzipiert** | v2.4.0+ | Automatisierte Rust-Kompilierung von `book.json` Master-JSON nach TEI-P5 XML und Typst-PDF |
| **PDF -> Markdown Ingest** | 📋 **Backlog / Konzipiert** | v2.4.0+ | Gezielte Konvertierung von Text-PDFs in einen neuen `.md`-Editor-Tab (File-Menü, Dual-Viewer & Kontextmenü) |
| **Git-Integration** | 📋 **Backlog** | v2.4.0+ | Abschaltbare Git-Funktionen, Provider-Test, Status/Diff/Verlauf, lokale Commits ohne Auto-Push |
| **Architektur-Härtung (Tolaria-Patterns)** | ✅ **Stufe 1 umgesetzt** / 📋 **Stufen 2–3 Backlog** | v2.4.0+ | Stufe 1 (atomares Speichern, `prevent-default`, Vollbild-`Escape`) aktiv; Rust-Module, Composables, App-Config & Command Palette offen |
| **QA Reference Dual-Pane** | 📋 **Backlog / Pausiert (v1.3.0)** | Backlog | Textbasierter 2-Spalten-Vergleich (in v1.3.0 zugunsten von Modus 3: Dual PDF QA zurückgestellt) |

---

## 1. Nativer Typst-PDF-Compiler

- **Status:** ✅ **Aktiv / Implementiert** (`src-tauri` via `typst-as-lib` & `typst-pdf`; STIX Two Text Standard in v1.8.0)
- **Ziel:** Vollständige Ablösung der WebKit-basierten Druckfunktion durch blitzschnellen, nativen PDF-Satz direkt über die Typst-Compiler-Engine in Rust (`⌘P`).

### Umgesetzte Meilensteine & Restpunkte:
1. **Direktes AST-Mapping (✅ Aktiv):** Übersetzung von Markdown-Elementen, Payer-Containerboxen, KaTeX-Formeln, Tabellen und balancierten `《...》`/`⟪...⟫`-Spans (inkl. `:sig`/`mark`-Parität seit `v2.3.1`) in semantischen Typst-Code.
2. **Akademisches Satzlayout & Fontstacks (✅ Aktiv):** Automatische Paginierung, Ränder und der Birchville Scholarly Fontstack (*STIX Two Text*, *Gentium Plus*, *Noto Serif Devanagari*).
3. **Plattformunabhängig & leicht (✅ Aktiv):** Keine Chromium- oder Node.js-Abhängigkeiten.
4. **Zukunftserweiterungen (📋 Ziel: v2.4.0+):** Konfigurierbare Typst-Vorlagenauswahl (Monografie, Aufsatz, synoptische Edition), mehrstufige textkritische Apparate sowie korrekte Behandlung von Markdown-Fussnotendefinitionen (`[^1]: ...`) im Typst-Export.

---

## 2. In-Editor Live-IME (Stufe 2 des Sanskrit-Hybridkonzepts)

- **Status:** Teilweise aktiv (`Compose-Keys` Sanskrit `v1.10.0`, Hindi `v2.3.0`, `⌥⌘S`-Klammerung & Script-Spiegel `v2.3.1`) / 📋 Scope-basierter Live-IME im Backlog (**v2.4.0+**)
- **Ziel:** Kontextbezogene Echtzeit-Transliteration direkt im CodeMirror-Editor ohne Wechsel des Betriebssystem-Tastaturlayouts.

### Gliederung der Stufen:
- **Stufe 1 (Kanonische Speicherung):** ✅ *Aktiv* — Markdown-Dateien speichern immer standardkonformes IAST oder Unicode Devanāgarī.
- **Stufe 2 (In-Editor Live-IME):**
  - **Compose-Sequenzen (✅ Aktiv):** Schnelle Tastenkürzel im Fliesstext für Sanskrit (`.r` => `ṛ`, `-a` => `ā`, `~n` => `ñ`, etc.) und Hindi (`^n`, Nasalvokale `~a`, Nuktas `.g`/`.k`, `,r`, `^o`/`^e`) mit Kontext-Guard gegen Fussnoten, KaTeX-Math und Code.
  - **Scope-basierter Live-IME (📋 Backlog, Ziel: v2.4.0+):** Beim Tippen innerhalb von Sanskrit-Klammern (`《...》` oder `⟪...⟫`) wird 7-Bit Harvard-Kyoto (`kRSNaH`) in Echtzeit zu IAST (`kṛṣṇaḥ`) oder Devanāgarī (`कृष्णः`) transformiert.
- **Stufe 3 (Post-Hoc Transliteration & Script-Spiegel):** ✅ *Aktiv* — Globale Shortcuts `⌥⌘D`, `⌥⌘H` und `⌥⌘S` sowie der schreibgeschützte Script-Spiegel `Deva ⇄ IAST` (Standard-Scope `《...》 / Blöcke`).

> [!NOTE]
> **Kompatibilität mit OS-Tastaturlayouts:** Direkte Eingaben über installierte OS-Layouts (z. B. EasyUnicode) werden transparent durchgereicht und zu 100 % unterstützt.

---

## 3. Wissensgraph & Bidirektionale Wikilinks

- **Status:** 📋 Backlog (zur Verschlankung des Editors und Reduktion der Bundle-Grösse um ~600 kB vorläufig aus der UI entfernt)
- **Komponenten:** `src/components/GraphView.vue`, `src-tauri/src/db.rs` (SQLite Workspace Indexer)

### Geplante Ausbaustufen bei Wiederaufnahme:
1. **Editor-Autovervollständigung für Wikilinks (`[[`):** Fuzzy-Suche beim Tippen von `[[` im CodeMirror-Editor.
2. **Quelltext-Navigation (`Cmd+Klick`):** Direktes Öffnen verlinkter Dateien per Tastaturklick.
3. **Backlinks-Inspektor:** Einblendung eingehender Referenzen in der Sidebar.
4. **Graph-Filter & Orphan-Erkennung:** Isolierung verwaister Notizen.

---

## 4. Dual PDF & Markdown QA / Proofing (Work-Mode 3)

- **Status:** ✅ **Aktiv (Vektor-Viewer, Dual-Markdown, Kollations-Diff, Bounding-Box-Annotationen & KI-Prompt)** / 📋 **Export annotierter PDFs & LLM-Automation im Backlog (v2.4.0+)**
- **Ziel:** Synchronisierter 2-Spalten-Vergleich von PDF-Ausgaben und Markdown-Fassungen mit philologischem Kollations-Diff und KI-gestützter Korrekturführung.

### Aktive Funktionen:
- **Hochpräzises Vektor-Rendering:** Direkter SVG-Satz von PDF-Seiten via `hayro_svg` in Rust mit ID-Scoping und randscharfem Zoom.
- **Synchroner Dual-Viewer:** Prozentuales Scrollen und Seiten-Lockstep, SWAP-Seitentausch und Breitenanpassung.
- **Dual-Markdown & Philologischer Kollations-Diff:** Paralleler Vergleich zweier Markdown-Dateien (Gerendert & Quelltext) mit Wort- und Zeichen-Diff für Diakritika (`diffCollation.ts`).
- **Normalisiertes Bounding-Box Overlay:** Klick- und Zieh-Markierungen auf gerenderten SVG-Vektorseiten mit Proofing-Drawer und JSON-Export.
- **Web-First KI-Prompt-Generator:** 1-Klick-Übernahme eines strukturierten Prompts (Metadaten, Annotationen und Kollationsstatistik) ins Clipboard für Claude, ChatGPT und Gemini.
- **Systemintegration:** Dateiverknüpfungen und Direktstart via macOS Finder („Öffnen mit...“) sowie Terminal-CLI.

### Geplante Proofing-Erweiterungen:
1. **Annotierter PDF-Export & Automation (📋 Ziel: v2.4.0+):** Export als visuell eingebranntes PDF (`<name>_annotated.pdf`) sowie optionale lokale Ollama-Diff-Korrektur im Editor.

---

## 5. Synoptischer Master-JSON Editor (Work-Mode 2)

- **Status:** ✅ **Aktiver Kern-Split-Pane-Editor (`SynopticView.vue`)** / 📋 **TEI-P5 & Typst-Export-Pipeline geplant (v2.4.0+)**
- **Ziel:** Segmentierte Split-Pane-Bearbeitung historischer Scanausgaben (`book.json` / AST-Format) ohne fehleranfälliges manuelles TEI-XML-Taggen.

### Aktive Funktionen:
1. **Split-Pane Scan-Synchronisation:** Historischer PDF-Scan links, strukturierte Segment-Eingabe rechts (`⌘S` Speichern, `⌘↑`/`⌘↓` Segmentnavigation).
2. **Segmentbasierte Felder:** Isolierte Eingaben für Devanāgarī, IAST, Übersetzungen und textkritischen Apparat inkl. bidirektionaler Sanskrit-Transliteration.

### Geplante Funktionen (Ziel: v2.4.0+):
1. **Automatisierte Export-Pipeline:** Native Rust-Kompilierung aus dem Master-JSON nach standardkonformem TEI-P5 XML (`<ab>`-Parallelität) und Typst-PDF.
2. **Silent Auto-Repair & Validierung:** Automatische Normalisierung von Anführungszeichen, Dandas und JSON-Struktur beim Speichern.

---

## 6. DOCX-Interoperabilität & CriticMarkup (Word-Brücke)

- **Status:** ✅ **Ingest Aktiv (v1.8.0 via `docling-rs`)** / 📋 **Export & CriticMarkup auf Roadmap (v2.4.0+)**
- **Ziel:** Verlustfreie Brücke zu Microsoft Word-zentrierten Verlagen und Gutachtern unter dem strikten Prinzip **Plain Text First**.

### Implementierte Ingest-Architektur (v1.8.0):
- **Plain Text als Kanon:** Markdown ist die persistente *Single Source of Truth*. `.docx` dient ausschliesslich als Ingest- und Exportformat.
- **Reine Rust-Pipeline ohne Pandoc:** Nativer Parser via `docling-rs` für `.docx`, `.odt`, `.rtf`, `.epub`, `.pptx` und `.xlsx`.
- **Sicherer Import-Puffer:** Konvertierte Dokumente öffnen in einem neuen ungespeicherten Tab (`<name>.md`), sodass Originaldateien niemals überschrieben werden.
- **Sanitization & Unicode NFC:** Bereinigung unsichtbarer Steuerzeichen (weiche Trenner, Zero-Width Spaces, BOM) und NFC-Normalisierung für IAST-Diakritika.

### Geplante Verlags-Erweiterungen (Ziel: v2.4.0+):
1. **Scholarly Export-Template:** Kompilierung nach `.docx` über eine konfigurierte Vorlage mit festen Schriftarten (*STIX Two Text*, *Gentium Plus*, *Noto Serif Devanagari*) inkl. nativer Word-Fussnoten.
2. **In-Editor CriticMarkup:** Übernahme von Word Track Changes und Kommentaren sowie visuelles Rendering in CodeMirror 6 (`{++eingefügt++}`, `{--gelöscht--}`, `{>>Hinweis<<}`) mit 1-Klick Accept/Reject-Steuerung.

---

## 7. Synchroner Diagramm-Renderer via Pele (`pele.run`)

- **Status:** ✅ **Aktiv / Implementiert** (seit v1.10.0)
- **Ziel:** Ersetzt asynchrones Mermaid (v11/12) durch einen abhängigkeitsfreien, synchronen Renderer zur Beseitigung von Render-Verzögerungen und Einsparung von Bundle-Grösse.

### Kernvorteile:
1. **Verzögerungsfreier synchroner Satz:** Beseitigt Debounce-Timer und asynchrone DOM-Mutationen in der Vorschau durch direktes Rendern in `markdown-it`.
2. **Bundle-Verschlankung:** Reduktion des Anwendungs-Bundles um ~2,5 MB durch Wegfall des Mermaid-Chunk-Graphen.
3. **Birchville-Theming:** Steuerung über native CSS-Custom-Properties (`--pele-bg`, `--pele-fg`, `--pele-accent`) für verzögerungsfreien Hell/Dunkel-Wechsel.
4. **Vektor-Embedding im HTML-Export:** Einbettung nativer Vektor-SVGs in Standalone-HTML-Dateien unter Beibehaltung einer strikten `script-src 'none'` Content Security Policy.

---

## 8. Hindi-IAST & ISO 15919 Unterstützung (Restpunkte)

- **Status:** ✅ **Compose-Keys, Lehrbuch-Transliteration & Sprachprofil aktiv (v2.3.0)** / 📋 **`lang="hi"`-Tagging & ISO-15919-Option (Ziel: v2.4.0+)**
- **Bereits umgesetzt (`v2.3.0`):** Deterministische Hindi-IAST-Engine in Rust und JS (`hindi_transliteration.rs` / `hindiTransliteration.ts`) inkl. Nuktas, Candrabindu-Nasalvokalen und Ohala-Schwa-Tilgung, Compose-Kürzel (`^n`, `~a`, `.g`, `.k`, `,r`, `^o`, `^e`) sowie `Auto | Sanskrit | Hindi`-Umschalter im Script-Spiegel.
- **Offene Ausbaustufen:**
  1. **Sprach-Tagging (`lang="hi"` / `lang="hi-Latn"`):** Durchgängiges Sprach-Tagging in HTML-Vorschau, HTML-Export und Typst-PDF-Export zur Aktivierung lokalisierter Devanāgarī-Ligaturen (`locl`), ohne das Read-Only-Plugin `markdown-it-extensible` zu verändern.
  2. **Strenge ISO-15919-Option & Fontstacks:** Optionaler Schalter zwischen Lehrbuch-Konvention und ISO 15919 (`ē`/`ō`, `m̐`), erweiterte Latein-Fontstacks (*Gentium Plus*, *Noto Serif*) sowie sprachneutrale UI-Beschriftungen in `Settings.vue` und `SynopticView`.

---

## 9. PDF -> Markdown Ingest

- **Status:** 📋 **Backlog / Konzipiert (Ziel: v2.4.0+)**
- **Ziel:** Gezielte Extraktion von Text-PDFs (mit Text-Layer; reine Scan-PDFs ohne OCR bleiben ausserhalb des Scopes) in einen neuen, ungespeicherten `.md`-Editor-Tab (`isDirty = true`).
- **Einstiegspunkte:** File-Menü (`Import PDF as Markdown...`), Vergleichsmodus (`PdfDualViewer.vue` neben `Reload` / `Change...`) und FileTree-Kontextmenü.

---

## 10. Git-Integration (Workspace-Versionierung & Sync)

- **Status:** 📋 **Backlog (Ziel: v2.4.0+)**
- **Geplante Stufen:**
  1. **Zentrale Steuerung & Provider-Test:** Master-Toggle „Git-Funktionen aktivieren“ in den Settings sowie Provider-Wahl (*Natives Git* / optional `git2`) inkl. Test-Schaltfläche.
  2. **Status, Diff & Verlauf:** Branch- und Dirty-Anzeige in `StatusBar`/`FileTree` sowie Diff- und Commit-Verlauf für die aktive Datei.
  3. **Lokale Commits ohne Auto-Push:** Staging und lokale Commits unter strikter Einhaltung lokaler Git-Hooks (`gitleaks`), optionales Pull-/Fetch-Intervall bei striktem No-Auto-Push-Prinzip.

---

## 11. Architektur-Härtung & Core-Refactoring (Tolaria-Patterns)

- **Status:** ✅ **Stufe 1 umgesetzt** / 📋 **Stufen 2–3 im Backlog (Ziel: v2.4.0+)**
- **Umgesetzt & geplante Stufen (ohne KI-Agent-Runner- oder Telemetrie-Ballast):**
  1. **Stufe 1 (Datensicherheit & WebView-Hygiene – umgesetzt):** Atomares Speichern (`save_file_atomic` und `export_pdf` via Tempfile + `rename`) mit serverseitiger Workspace-, Scope- und Symlink-Pfadprüfung in Rust sowie gehärteten FS-Capabilities; `tauri-plugin-prevent-default` und `Escape`-Verhalten im macOS-Vollbildmodus über aktive Surface-Verfolgung.
  2. **Stufe 2 (Modularisierung & native App-Config):** Aufteilung von `src-tauri/src/lib.rs` in Fachmodule (`menu.rs`, `watcher.rs`, `typst_export.rs`, `pdf_render.rs`, `transliteration.rs`, `ingest.rs`, `settings.rs`); Entlastung von `App.vue` über `src/composables/`; JSON-Konfigurationsdatei im OS-Config-Verzeichnis inkl. Migration aus `localStorage`.
  3. **Stufe 3 (Komfort & grosse Payloads):** Command Palette (`Cmd+K` / `Ctrl+K`) inkl. „Datei / Workspace von Disk neu laden“ sowie Binär-/Streaming-IPC für sehr grosse Scan-PDFs und `book.json`-Editionen.
