# Zentauri Feature Backlog & Architektur-Vision

Dieses Dokument erfasst die strategische Zielarchitektur und zukünftige Ausbau-Features für Zentauri als integrierte **Philologische Editions- und Proofing-Workbench**.

---

## 🏛️ Strategische Zielarchitektur: Das 3-Work-Modes Modell

Zentauri gliedert sich in drei klar abgegrenzte, zuschaltbare Arbeitsmodi in der ActivityBar. Alle Modi teilen sich denselben nativen Rust/Tauri-Unterbau (Dateiverwaltung, `hayro_svg` Vektor-Rendering, Sanskrit-Fontstacks, Transliteration):

1. **Modus 1: Markdown Authoring (Aktiv)**
   - Fokussiertes Schreiben von Lektionen (Payer-Kurs), Notizen und philologischen Essays.
   - CodeMirror 6, KaTeX, Sanskrit-Live-IME, Typst-PDF-Export.
2. **Modus 2: Synoptische Edition & Master-JSON (Kern aktiv / Export geplant)**
   - Segmentierte Bearbeitung alter gescannter Ausgaben (`book.json` / AST-Gliederung wie im Projekt `brhadaranyaka`).
   - Split-Pane: Scan-PDF links ⇄ strukturierter, feldorientierter JSON-Editor rechts.
3. **Modus 3: Dual PDF QA & Proofing (Aktiv / Export & Automation im Backlog)**
   - 2-spaltiger Vektor-PDF-Vergleich (Original vs. Neusatz).
   - Visuelle Bounding-Box-Annotationen, 1-Klick-Clipboard-Prompt für KIs und annotierter PDF-Export.

---

## 1. Knowledge Graph & Zettelkasten-Verknüpfung

- **Status:** Backlog (temporär deaktiviert zur Verschlankung des Kern-Editors)
- **Komponenten:** `src/components/GraphView.vue`, `src-tauri/src/db.rs` (SQLite Workspace Indexer)

### Hintergrund & Motivation
ZenTauri besitzt im Rust-Backend (`src-tauri/src/db.rs`) bereits eine performante SQLite-Indizierung von Wikilinks (`[[Dateiname]]`, `[[Dateiname|Alias]]`) und regulären Markdown-Links (`[Text](pfad.md)`). Die Visualisierung erfolgte über einen interaktiven Force-Directed-Graphen (`v-network-graph`). 

Um den Editor so schlank, fokussiert und ressourceneffizient wie möglich zu halten (Reduktion der Bundle-Größe um über 600 kB und Entlastung der Benutzeroberfläche), wurde das Feature vorläufig aus der aktiven Menüleiste und dem View-Routing entfernt.

### Geplante Ausbaustufen bei Wiederaufnahme:
1. **Editor-Autovervollständigung für Wikilinks (`[[`)**:
   - Beim Tippen von `[[` im CodeMirror-Editor soll ein Autocomplete-Popup mit Fuzzy-Suche über alle Dokumente des aktuellen Workspaces erscheinen.
2. **Direkte Quelltext-Navigation (`Cmd+Klick`)**:
   - Ermöglicht das direkte Anspringen und Öffnen verlinkter Zieldateien per Tastenkombination / Klick im Markdown-Quelltext.
3. **Backlinks & Referenzen-Inspektor**:
   - Einblendung von Dokumenten, die auf die aktuell geöffnete Notiz verweisen (eingehende Kanten).
4. **Graph-Filter & Orphan-Erkennung**:
   - Filtermöglichkeiten nach Verzeichnissen, Frontmatter-Tags sowie gezielte Isolierung verwaister Notizen zur Pflege wissenschaftlicher Wissenssammlungen.

---

## 2. Nativer Typst PDF-Export (Roadmap-Abgleich)

- **Status:** Aktiv implementiert (v1.7.0+) / Nativ im Rust-Backend (`src-tauri` via `typst-as-lib` & `typst-pdf`, Shortcut `⌘P`).
- **Implementierungsstand:** Vollständiger nativer Typst-Compiler-Durchlauf ohne Chromium- oder Node.js-Abhängigkeiten. STIX Two Text und Noto Serif Devanagari Fontstacks direkt eingebettet.
- **Geplante Ausbaustufen (v2.4.0+):** Konfigurierbare akademische Satz-Templates (Monografie, Aufsatz, synoptischer Editionstext), mehrstufige textkritische Fussnotenapparate (inkl. Fix für Markdown-Fussnotendefinitionen `[^1]: ...` im Typst-Export) und automatische YAML-Frontmatter-Metadatenübernahme in den Typst-Header.

---

## 3. Übersetzungs- & Text-QA-Vergleichsmodus (Dual-Document View & Heading-Sync)

- **Status:** Backlog (in v1.3.0 aus der aktiven UI ausgeblendet zur Fokussierung auf die 3 Kern-Work-Modes)
- **Komponenten:** `src/components/QaReferencePane.vue`, `src/lib/heading-sync.ts`, `src/lib/language-detector.ts`

### Hintergrund & Motivation
Im Payer-Projekt existiert im `qa_viewer.html` ein bewährter Side-by-Side-Modus für Lektoren und Übersetzer. Dieser erlaubt es, zwei Dokumente parallel nebeneinander zu öffnen (z. B. deutsches Original als Referenz und Zielsprache im Editor), um Übersetzungen synchron zu prüfen.

In Zentauri ist das primäre QA-Proofing-Konzept jedoch für Modus 3 (**Dual PDF QA & Proofing**) reserviert (visueller Vektor-PDF-Vergleich Originalscan vs. Neusatz). Um Feature-Creep und redundante Vergleiche im Kern-Markdown-Editor zu vermeiden, wurde die Text-Reference-Funktion (`qa-2col`, SWAP-Button, Referenzspalte) aus der aktiven Menü- und Toolbar-Oberfläche ausgeblendet. Die zugrundeliegenden Komponenten (`QaReferencePane.vue`) und Algorithmen (`heading-sync.ts`) bleiben modular im Repository erhalten und können bei Bedarf für spezialisierte Korpus-Vergleiche reaktiviert werden.

### Geplante Funktionen & Ausbaustufen bei Wiederaufnahme:
1. **Dual-Pane Dokumentenansicht (2-Col / 3-Col Layout):**
   - Paralleles Laden zweier Markdown-Dateien im Workspace (z. B. Referenzdatei links schreibgeschützt oder gerendert, Zieldatei rechts im CodeMirror-Editor).
   - Flexible Umschaltung: 2-Spalten-Vergleich (Original vs. Editor), 3-Spalten-Vergleich (Original, Editor, Live-Vorschau) sowie SWAP-Button zum Seitentausch.
2. **Kapitel- & Überschriften-basiertes Synchron-Scrollen (Heading-Matching):**
   - Intelligente Scroll-Synchronisation basierend auf übereinstimmenden Markdown-Headings (`#`, `##`, `###`) statt reinem Pixel-/Prozent-Scrollen.
   - Verhindert Desynchronisation bei unterschiedlich langen Sprachfassungen (z. B. Deutsch vs. Sanskrit/Englisch).
   - Wählbare Modi: *Sync: Header*, *Sync: Percentage*, *Sync: Off*.
3. **Parallele Workspace-Sprachnavigation:**
   - Schnellauswahl paralleler Dateien bei mehrsprachigen Korpora (z. B. automatische Zuordnung korrespondierender Sprachpfade wie `de/lektion01.md` ↔ `en/lektion01.md`).

---

## 4. Dreistufiges Hybridkonzept für Sanskrit-Eingabe (In-Editor IME & Live-Transliteration)

- **Status:** Teilweise implementiert (Stufe 1 & 3 inkl. `⌥⌘S` und Script-Spiegel aktiv; Stufe 2 Compose-Keys für Sanskrit in v1.10.0 und Hindi in v2.3.0 aktiv; Scope-basierter Live-IME geplant für v2.4.0+)
- **Komponenten:** `src/components/Editor.vue`, `src/lib/editor-extensions/sanskrit-compose.ts`, `src/lib/transliteration.ts`

### Hintergrund & Motivation
Sanskrit-Texte sind im wissenschaftlichen Alltag Mischtexte (deutscher/englischer Kommentar kombiniert mit IAST-Fachbegriffen oder Devanāgarī-Zitaten).
Ein reines OS-Tastaturlayout zwingt zu ständigen Unterbrechungen des Schreibflusses mitten im Satz; reine Harvard-Kyoto-ASCII-Speicherung entstellt den Quelltext typografisch und kollidiert mit Großbuchstaben am Satzanfang.

### Geplante Ausbaustufen:
1. **Stufe 1 (Kanonische Speicherung):**
   - Markdown-Dateien persistieren standardkonformes IAST (`kṛṣṇaḥ`) oder Devanāgarī (`कृष्णः`). Volle Interoperabilität mit externen Tools (Git, Typst, Pandoc).
2. **Stufe 2 (CodeMirror 6 In-Editor Live-IME):**
   - **Scope-basierter IME:** Innerhalb von Sanskrit-Klammern (`《...》` und `⟪...⟫`) tippt der Autor in flüssigem Harvard-Kyoto (`kRSNaH`); CodeMirror wandelt dies während des Tippens in Echtzeit in IAST (`《kṛṣṇaḥ》`) oder Devanāgarī (`《कृष्णः》`) um.
   - **Compose-Key Sequenzen im Fließtext:** Emulation schneller Compose-Kürzel ohne OS-Tastaturwechsel (z. B. `.r` => `ṛ`, `-a` => `ā`, `~n` => `ñ`, `'s` => `ś`, `.s` => `ṣ`, `.m` => `ṃ`, `.h` => `ḥ`).
3. **Stufe 3 (Post-Hoc Transliteration & Script-Spiegel - Bereits aktiv):**
   - Tastatur-Shortcuts `⌥⌘D` (IAST ⇄ Devanāgarī), `⌥⌘H` (Harvard-Kyoto ⇄ Devanāgarī) und `⌥⌘S` (`《...》`-Klammerung), Header-Buttons sowie schreibgeschützter Script-Spiegel (`Deva ⇄ IAST` mit Standard-Scope `《...》 / Blöcke` in Modus 1) für bestehende Dokumente und Korpus-Importe.

> [!NOTE]
> **Kompatibilität mit OS-Tastaturlayouts (inkl. lokalem `IAST CH`):** Das Hybridkonzept schränkt installierte OS-Layouts (z. B. `IAST CH`, EasyUnicode, Mac Option-IAST) nicht ein. Da Stufe 1 als Zielformat NFC-Unicode (IAST/Devanāgarī) nutzt, werden vom Betriebssystem gesendete Diakritika nativ in den Editor übernommen. Die App-Compose-Schicht (`sanskrit-compose.ts`) richtet sich primär an Benutzer ohne angepasstes IAST-OS-Layout und bleibt in den Einstellungen abschaltbar (URLs, Markdown-Links, Dateipfade, HTML-Tags sowie `--`/`..` sind bereits geschützt; offen bleiben isolierte Dateiendungen im freien Fliesstext wie `readme.md` sowie 1-Schritt-`Backspace`-Undo).

---

## 5. PDF-Vergleich: Visuelle Annotationen & KI-Korrektur-Bridge (Dual PDF QA)

- **Status:** Stufe 1 & 2 (Overlay, Review-Drawer, JSON-Export & KI-Prompt) aktiv (v2.0.0+); annotierter PDF-Export & Stufe 3 im Backlog
- **Komponenten:** `src/components/PdfDualViewer.vue`, `src-tauri/src/lib.rs` (PDF-Annotation/Export), optionale KI-Bridge-Module

### Hintergrund & Motivation
Beim visuellen PDF-Vergleich (z. B. Referenz-PDF vs. generiertes Dokument im rechten Viewer) entstehen Korrekturanmerkungen (Typografie, Layout, Übersetzungen, Textfehler). Ziel ist ein strukturierter Workflow, um Anmerkungen direkt auf den Seiten zu erfassen und entweder als annotiertes PDF / strukturierter Prompt an Web-KIs (Claude, ChatGPT, Gemini) weiterzugeben oder optional über eine In-App-Automation (lokale/externe LLMs) direkt in das Markdown-Quelldokument zurückzuführen.

### Geplante Ausbaustufen (3-Ebenen-Modell):

1. **Stufe 1 (Visuelle Erfassung im rechten Pane):**
   - **Werkzeug-Modus:** Umschaltbar zwischen *Hand/Pan* (Scrollen) und *Annotieren* (Bounding-Box aufziehen per Klick & Drag).
   - **Normalisiertes Koordinaten-Overlay:** Speicherung von Position und Dimension in relativen Prozentwerten (0.0 bis 1.0) auf Basis der gerenderten SVG-Seiten (`.pdf-page-card`), unabhängig von Zoomstufe und Fenstergröße.
   - **Inline-Kommentarfeld & Nummerierung:** Fortlaufende Badges (`[1]`, `[2]`, ...) mit Popover-Eingabefeld für Korrekturanweisungen direkt an der Bounding-Box.
   - **Review-Drawer:** Einklappbare Seitenleiste mit chronologischer Notizenübersicht je Seite und Klick-Navigation zur entsprechenden Fundstelle.
   - **Persistenz:** Lokale Zwischenspeicherung im Workspace (z. B. `.zentauri/reviews/<pdf-hash>.json`).

2. **Stufe 2 (Web-First Handoff & Export – Primärer Modus):**
   - **„Copy AI Review Prompt“ (1-Klick ins Clipboard):** Generiert einen strukturierten Markdown-Prompt bestehend aus System-Rolle, aktuellem Markdown-Quelltext aus dem Editor sowie einer tabellarischen Liste aller Anmerkungen (Seite, Kasten-ID, Textanker, Korrekturanweisung) für den direkten Web-Chat (Claude Projects, ChatGPT, Gemini Studio).
   - **„Export Annotated PDF“:** Erzeugt ein neues PDF (`<name>_annotated.pdf`) mit eingebrannten Boxen, Badge-Nummern und angehängter/eingebetteter Kommentartabelle zur manuellen Weitergabe an Lektoren oder Multimodal-KIs.

3. **Stufe 3 (Optionale Closed-Loop Automation):**
   - **Provider-Schnittstelle:** Modulare Anbindung an lokale Modelle via Ollama (`http://localhost:11434/api/generate`, z. B. `qwen2.5-coder`) oder Cloud-APIs (OpenAI, Anthropic, Gemini).
   - **Diff-Review & Apply im Editor:** Automatische Patch-Generierung aus den Annotationen mit visueller Diff-Vorschau im CodeMirror-Editor und schrittweiser Übernahme (Accept/Reject).

---

## 6. Synoptischer Master-JSON Editor für Alt-Ausgaben (`book.json` / Modus 2)

- **Status:** Kern-Split-Pane-Editor (`SynopticView.vue`) aktiv (v2.0.0+); Silent Auto-Repair & TEI/Typst-Export im Backlog
- **Komponenten:** `src/components/MasterJsonEditor.vue` (neu), `src/components/PdfDualViewer.vue`, `src-tauri/src/lib.rs` (JSON-I/O & AST-Validierung)
- **Referenz-Projekt:** [`/Volumes/SanDisk1TB/proj/brhadaranyaka`](file:///Volumes/SanDisk1TB/proj/brhadaranyaka) (Bṛhadāraṇyaka-Upaniṣad 1.4 Master-JSON & QA-Viewer)

### Hintergrund & Motivation (Die 2 Texttypen der Philologie)
Zentauri unterscheidet strikt zwischen zwei Texttypen:
1. **Texttyp A (Linearer Fließtext):** Payer-Lektionen, Grammatiknotizen, Aufsätze. Hier ist **Markdown (Modus 1)** das ideale, leichtgewichtige Format.
2. **Texttyp B (Segmentierte Korpora & historische Editionen):** Editionen historischer Drucke (z. B. Otto von Böhtlingk 1889, historische St. Petersburger Ausgaben, Handschriften-Scans) oder Korpora wie die *Bṛhadāraṇyaka-Upaniṣad*. Dies sind keine Fließtexte, sondern relationale Datenbanken von Sinneinheiten (Mantren, Verse, Wörterbucheinträge).

**Warum das direkte Editieren von `book.json` alternativlos ist:**
- In reinem Markdown müssten unlesbare, fehleranfällige Tabellen- oder Boxenkonstrukte erfunden werden.
- Jedes Segment im JSON hält diskrete Relationen: Vers-ID, Scan-Seitenzahl, Devanāgarī, IAST, Übersetzungen (z. B. Slaje vs. Böhtlingk), textkritischer Apparat und Lemmata.
- Die synoptische Kopplung (Klick auf Scan links springt exakt zum JSON-Segment rechts) funktioniert nur über diese IDs.
- Reines TEI-P5 XML ist im redaktionellen Alltag unergonomisch und fehleranfällig. Stattdessen dient das strukturierte **Master-JSON (`book.json` / `master.json`)** als Single-Source-of-Truth. Aus diesem werden TEI-XML, Typst-PDF, Synopse-HTML und EPUB 3 vollautomatisch nachgelagert kompiliert.

### Geplante Funktionen (Modus 2):
1. **Split-Pane Layout (Payer QA Standard):**
   - **Linke Spalte:** Originaler Scan (PDF via `hayro_svg` Vektor-Rendering mit synchroner Segmentnavigation).
   - **Rechte Spalte:** Wahlweise strukturierte, feldorientierte Eingabemaske für das aktive Textsegment (Abschnitt, Vers, Mantra) oder direkter JSON-CodeMirror-Editor mit Schemavalidierung und Folding.
2. **Feld- & Segmentbasierte Eingabe:**
   - Dedizierte, syntaktisch isolierte Felder je Segment:
     * Devanāgarī (mit automatischer Ligaturprüfung).
     * IAST (wissenschaftliche Umschrift mit Diakritika-Unterstützung).
     * Deutsche / Englische Übersetzung.
     * Textkritischer Apparat / Varianten (z. B. Slaje vs. Böhtlingk).
     * Philologischer Kommentar / Lemmata.
3. **Silent Auto-Repair & Validierung:**
   - Automatische Korrektur von typografischen Anführungszeichen, Danda-Interpunktion (`|` / `||`) und JSON-Syntax beim Speichern ohne störende Dialoge.
4. **TEI- & Export-Kompilierung per Rust-Befehl:**
   - Export aus dem Master-JSON nach TEI-P5 XML (`<ab>`-Parallelität) und Typst-PDF direkt aus Zentauri.

---

## 7. DOCX-Interoperabilität & CriticMarkup Track-Changes (Word-Brücke)

- **Status:** In Progress / Native Ingest aktiv via `docling-rs` (November 2026)
- **Komponenten:** `src-tauri/src/lib.rs` (`ingest_document` via `docling.rs`), `src/App.vue` (`loadFile`), `src/lib/critic-markup.ts`, CodeMirror 6 Visual Extensions

### Hintergrund & Motivation
In der akademischen Philologie und Editionsarbeit fordern Verlage (Brill, Harrassowitz, De Gruyter) und Koautoren standardmäßig `.docx`-Dokumente. Word scheitert zwar bei philologischen Kernaufgaben (mehrstufige Apparate, Ligaturen, Diakritika-Encoding), bleibt aber das dominierende Austauschformat.
Zentauri schlägt diese Brücke unter einem strikten Architekturprinzip: **Plain Text First (Markdown als kanonische Single Source of Truth)**. `.docx` wird niemals direkt editiert oder als Speicherformat genutzt, sondern fungiert ausschließlich als **Ingest-** (Import) und **Distributions-Format** (Export).

### Implementierungsstand & Funktionen:

1. **DOCX & ODT Ingest (Nativ via `docling-rs` — Aktiv implementiert):**
   - **Reine Rust-Pipeline ohne Pandoc/Python:** Drag & Drop, Finder-Kontextmenü oder Öffnen einer `.docx`- oder `.odt`-Datei (OpenDocument Text) wandelt diese unmittelbar im Rust-Backend über `docling` (`default-features = false`, OOXML/ODF-Parser) in sauberes, archivierbares Markdown um.
   - **Sicherer Import-Puffer:** Die Originaldatei (`.docx` / `.odt`) wird niemals überschrieben; die erzeugte Markdown-Fassung wird als separater `.md`-Tab geöffnet und als ungespeichert (`isDirty`) markiert.
   - **Formatierungs-Sanitization:** Automatisches Entfernen unsichtbarer Steuerzeichen (wie weicher Trennstriche `\u{00ad}`, Zero-Width Spaces `\u{200b}` und BOM `\u{feff}`).
   - **Unicode-Normalisierung (NFC):** Bereinigung von IAST-Diakritika und Devanāgarī-Zeichenfolgen über `unicode-normalization`.
   - **Track-Changes & Kommentare (Zukunftsschritt):** Konvertierung nativer Word-Änderungsverfolgungen in **CriticMarkup** (`{++neu++}`, `{--alt--}`) und Word-Kommentaren in `{>>Hinweis<<}`.

2. **DOCX-Export (Verlags-Kompilierung — Konzipiert):**
   - On-the-Fly-Kompilierung von Markdown zu `.docx` über ein vordefiniertes *Scholarly Reference Template* (`scholarly-reference.docx`).
   - Feste Zuordnung philologischer Font-Hierarchien (*Gentium Plus* für IAST/Fließtext, *Noto Serif Devanagari* für Devanāgarī), sodass Verlage und Gutachter ein typografisch einwandfreies Dokument ohne Zeilensprünge erhalten.
   - Rücküberführung von Markdown-Fußnoten in native Word-Fußnoten.

3. **CriticMarkup In-Editor Visualisierung:**
   - CodeMirror 6 Extensions rendern CriticMarkup-Tags visuell wie die gewohnte Word-Änderungsverfolgung (grün unterstrichen für Ergänzungen, rot durchgestrichen für Streichungen, gelbe Randnotizen für Kommentare).
   - Werkzeugleiste zum selektiven Annehmen (*Accept*) oder Verwerfen (*Reject*) von Korrekturen direkt im Quelltext.

---

## 8. Synchroner Mermaid-Renderer via Pele (`pele.run`)

- **Status:** Aktiv implementiert (v1.10.0 / November 2026)
- **Komponenten:** `src/lib/markdown.ts`, `src/components/Preview.vue`, `src/lib/htmlExporter.ts`, `src/styles.css`, `src/payer-theme.css`
- **Referenz:** [`pele.run`](https://pele.run) (Steph Ango / kepano, MIT, Zero Dependencies)

### Hintergrund & Motivation
ZenTauri nutzte ursprünglich die offizielle `mermaid`-Bibliothek (v11/12). Obwohl Mermaid mächtig ist, brachte es signifikante Nachteile für einen nativen, leichtgewichtigen Desktop-Editor mit:
1. **Enorme Bundle-Größe:** Mermaid zersplittert im Vite-Build in über 20 Chunks (`mermaid.core` 605 kB, `cytoscape.esm` 443 kB, `cynefin` 690 kB, `architectureDiagram` 151 kB, etc.) mit einem Gesamtgewicht von über 2,5 MB minifiziert.
2. **Asynchrone DOM-Mutation & Race Conditions:** Mermaid rendert ausschließlich asynchron im DOM (`await mermaid.run()`). Dies erzwingt in `Preview.vue` künstliche Debounce-Timer (`setTimeout(200)`), Request-IDs (`mermaidRunId`) und sichtbares Flackern/Nachladen bei jedem Tastendruck im Editor.
3. **Schwieriges Theming:** Mermaid injiziert Inline-Styles in SVG-Elemente. Der Wechsel zwischen Tag- und Nachtmodus (Birchville Pergament `#fcf9f2` ↔ Kerzenlicht `#0a1628`) erfordert ein komplettes Neuinitialisieren und Neu-Rendern aller Diagramme.
4. **Fehlende Diagramme im Standalone-HTML-Export:** Der Standalone-Export (`src/lib/htmlExporter.ts`) nutzt aus Sicherheitsgründen eine strikte Content Security Policy (`script-src 'none'`). Da Mermaid Client-JavaScript benötigt, blieben Diagramme im exportierten HTML ungerendert als roher `<pre class="mermaid">`-Codeblock.

### Die Vorteile von `pele` für Zentauri
Pele ist ein hochgradig optimierter, abhängigkeitsfreier Mermaid-Renderer (kompatibel mit Mermaid 12.1 Syntax):

1. **Synchrones Rendern (Zero-Lag):**
   - Pele stellt eine synchrone `render(code)`-Funktion bereit: `const { svg } = render(code);`.
   - Das Diagramm-Rendering kann direkt synchron in der `markdown-it`-Fence-Rule (`src/lib/markdown.ts`) erfolgen.
   - Beseitigt `mermaidDebounceTimer`, `mermaidRunId` und jegliche DOM-Query-Mutationen in `Preview.vue`.
2. **Birchville-Theming via native CSS-Variablen:**
   - Pele steuert alle Diagrammfarben über standardisierte CSS-Custom-Properties (`--pele-bg`, `--pele-fg`, `--pele-surface`, `--pele-line`, `--pele-accent`, etc.).
   - Farbwechsel bei Theme-Umschaltung erfolgen verzögerungsfrei per CSS, ohne dass SVGs neu berechnet oder neu gerendert werden müssen.
   - Nahtlose Harmonie mit den Birchville Scholarly Synthesis Farbwerten (`#b45309` Warm Amber / `#eab308` Kerzengold).
3. **Echtes Vektor-Embedding im Standalone-HTML-Export:**
   - Da `pele.render()` ohne Headless-Browser oder DOM auskommt, können fertige, voll funktionsfähige Vektor-SVGs direkt in die exportierte `.html`-Datei eingebettet werden – unter Beibehaltung von `script-src 'none'`.
4. **Dramatische Verschlankung des Distribution-Bundles:**
   - Reduktion des JS-Bundles um über 2 MB.

### Architektur- & Migrationsplan:
- **Phase A (Machbarkeits- & Feature-Check):**
  - Syntax-Abdeckung gängiger Diagrammtypen (Flowchart, Sequence, State, Class, ER).
  - Test des synchronen Markdown-It-Plugins.
- **Phase B (Integration & Theming):**
  - Implementierung in `src/lib/markdown.ts` mit Fallback-Handling bei Syntaxfehlern.
  - Definition des Birchville-Farbmappings in `src/payer-theme.css` und `src/styles.css`.
- **Phase C (Bereinigung):**
  - Entfernung von `mermaid` aus `package.json`.
  - Bereinigung von Debounce-Logik in `Preview.vue`.
  - Aktualisierung der Vitest-Suites (`Preview.test.ts`, `markdown.test.ts`).

---

## 9. PDF -> Markdown Ingest (Konvertierung in den Editor)

- **Status:** Backlog / Konzipiert (Ziel: v2.4.0+)
- **Komponenten:** `src-tauri/src/lib.rs` (Pure-Rust Text-PDF-Extraktion via `hayro-syntax` oder `docling` PDF-Feature), `src/App.vue`, `src/components/PdfDualViewer.vue`, `src/components/FileTree.vue`

### Hintergrund & Motivation
Bisher öffnen `.pdf`-Dateien in Zentauri gezielt im Dual-PDF-QA-Viewer (Modus 3) oder als Scan-Referenz in Modus 2. Für Text-PDFs (mit eingebetteter Text-Layer) soll zusätzlich eine gezielte Ingest-Funktion bereitstehen, um Inhalte zur weiteren philologischen Bearbeitung nach Markdown zu überführen.

### Geplante Umsetzung (analog zum DOCX/ODT-Ingest):
1. **Kein „Save As“, sondern sicherer Ingest-Puffer:**
   - Die Konvertierung öffnet das extrahierte Markdown als neuen, ungespeicherten Tab (`isDirty = true`, `<name>.md`) in **Modus 1 (Authoring)**, damit die Original-PDF unberührt bleibt und Extraktionsartefakte (Spalten, Silbentrennung, IAST-/Devanāgarī-Ligaturen) vor dem Speichern geprüft werden können.
2. **Einstiegspunkte:**
   - **File-Menü:** `Import PDF as Markdown...`
   - **Vergleichsmodus (`PdfDualViewer.vue`):** Direkte Aktion am geladenen PDF neben `Reload` / `Change...` (*„Als Markdown in Editor übernehmen“*).
   - **FileTree-Kontextmenü:** Rechtsklick auf eine `.pdf`-Datei -> *„In Markdown konvertieren“*.
3. **Backend-Evaluation:**
   - Prüfung, ob Text-PDF-Extraktion schlank über das bereits vorhandene `hayro-syntax`-Crate oder über `docling` (PDF-Feature ohne schwere native Dependencies auf macOS/Windows/Linux) umgesetzt wird; reine Scan-PDFs ohne Text-Layer bleiben außerhalb des Scopes (OCR nicht integriert).

---

## 10. Hindi-IAST & ISO 15919 Unterstützung (Eingabe, Transliteration & Rendering)

- **Status:** Stufe 1 (Compose-Keys) & Stufe 3 (Hindi-Transliteration Lehrbuch-Konvention im Rust-Backend, JS-Fallback und Script-Spiegel-Sprachprofil) umgesetzt; Stufe 2 (`lang="hi"`-Tagging & OpenType-`locl` / strenge ISO-15919-Option) weiterhin im Backlog
- **Komponenten:** `src/lib/editor-extensions/sanskrit-compose.ts`, `src-tauri/src/hindi_transliteration.rs`, `src/lib/hindiTransliteration.ts`, `src/lib/transliteration.ts`, `src/lib/scriptMirror.ts`, `src/components/PreviewPaneBar.vue`, `src-tauri/src/lib.rs`, `src/lib/markdown.ts`, `src/lib/htmlExporter.ts`, `src/lib/typstConverter.ts`, `src/styles.css`, `src/components/Settings.vue`

### Hintergrund & Motivation
Reines Tippen, Speichern (UTF-8 / NFC-Normalisierung in `src-tauri/src/lib.rs`) und die Anzeige von Devanāgarī-Fonts im Typst-Export sowie die Sprachkennung `hi` (`src/lib/language-detector.ts`) funktionieren bereits. Im Unterschied zu klassischem Sanskrit-IAST erfordert **Hindi-IAST / ISO 15919** jedoch zusätzliche Zeichen (Nukta-Konsonanten wie `क़, ख़, ग़, ज़, ड़, ढ़, फ़` und Nasalvokale / Candrabindu `ã, ā̃, ī̃, ū̃`), eine abweichende Schwa-Tilgung (z. B. `राम` -> `rām` statt `rāma`, `बोलना` -> `bolnā` statt `bolanā`) sowie ein korrektes `lang="hi"`-Tagging für OpenType-`locl`-Features und Barrierefreiheit.

### Umsetzungsstand & Ausbaustufen:
1. **Stufe 1 (Eingabe & Typografie — Compose-Keys umgesetzt, Font-GPOS-Stacks/Settings-Profil offen):**
   - **Compose-Keys erweitert (`sanskrit-compose.ts` — umgesetzt):** `^n`/`^N` => `ṅ`/`Ṅ`, Nasalvokale (`~a` => `ã` usw. und `ā~` => `ā̃`, `ī~` => `ī̃`, `ū~` => `ū̃`), Nukta-Zeichen (`.g` => `ġ`, `.k` => `ḵ`), `,r` => `r̥` sowie `^o`/`^e` => `ô`/`ê`.
   - **Offen:** Optionale Settings-Profilauswahl in `Settings.vue` sowie ergänzte Latein-Fontstacks (`Gentium Plus`, `Noto Serif`) mit vollständigem OpenType-GPOS-Mark-Positioning.
2. **Stufe 2 (Sprach-Tagging & Rendering — offen):**
   - **HTML- & Preview-Rendering (`src/lib/markdown.ts`, `src/lib/htmlExporter.ts`):** Sauberes `lang="hi"` bzw. `lang="hi-Latn"` für Hindi-Passagen (z. B. über Frontmatter `lang: hi` oder eigene Direktive `:hi[...]`), ohne das Read-Only-Plugin `markdown-it-extensible` (`《...》` mit festem `lang="sa"`) zu verändern.
   - **Typst PDF-Export (`src/lib/typstConverter.ts`):** Übergabe von `lang: "hi"` für Hindi-Abschnitte zur Aktivierung lokalisierter Devanāgarī-Ligaturen (`locl`).
3. **Stufe 3 (Hindi-Transliteration `Hindi-IAST ⇄ Devanāgarī` — Lehrbuch-Konvention umgesetzt):**
   - **Eigener Hindi-Modus im Backend & JS-Fallback (`src-tauri/src/hindi_transliteration.rs`, `src/lib/hindiTransliteration.ts`, `src/lib/transliteration.ts`, `src/lib/scriptMirror.ts`, `PreviewPaneBar.vue`):** Separater `hi`-Modus mit vollständigem Nukta-Mapping (`U+093C` / NFC), Candrabindu- vs. Anusvāra-Regeln (Wortende nach `े/ै/ो/ौ/ी` als Nasalvokal), wortfinaler sowie medialer Ohala-Schwa-Tilgung, Frontmatter-Erkennung (`lang: hi`/`sa`), Block-Umschaltung (`::: hi`/`::: sa`) und separatem `Auto | Sanskrit | Hindi`-Umschalter im Script-Spiegel.
   - **Offen:** Optionaler strenger ISO-15919-Schalter (`ē`/`ō`, `m̐`) sowie sprachneutrale UI-Beschriftungen in `Settings.vue` und `SynopticView`.

---

## 11. Git-Integration (Workspace-Versionierung & Sync)

- **Status:** Backlog
- **Komponenten:** `src-tauri/src/lib.rs` (natives Git-CLI / `git2` IPC), `src/components/Settings.vue`, `src/components/StatusBar.vue`, optionales Git-Seitenpanel

### Hintergrund & Motivation
Philologische Editionen, Lektionen und Master-JSON-Korpora liegen typischerweise in Git-Repositories. Eine optionale, zentral abschaltbare Git-Integration nach Vorbild von Tolaria macht Repository-Status, Datei-Änderungen, Verlauf und lokale Commits direkt im Editor nutzbar, ohne den Kern-Editor zu überladen.

### Geplante Ausbaustufen:
1. **Stufe 1 (Settings & Provider-Prüfung):**
   - **Master-Toggle „Git-Funktionen aktivieren“:** Blendet Git-Status, Verlauf, Änderungen, Commits und zugehörige Steuerelemente zentral ein oder aus.
   - **Git-Anbieter & Test:** Auswahl zwischen *Natives Git* (System-`git`) und optional eingebettetem `git2` sowie Aktionsbutton *„Git-Anbieter testen“* zur Vorab-Prüfung der Umgebung vor dem Speichern in den Einstellungen.
2. **Stufe 2 (Status, Änderungen & Verlauf):**
   - Anzeige von aktuellem Branch und Dirty-Status in `StatusBar` / `FileTree` sowie Ansicht von Diffs und Commit-Verlauf für das aktive Dokument.
3. **Stufe 3 (Lokale Commits & optionale Synchronisation):**
   - Staging und lokale Commits direkt aus der UI unter strikter Beachtung lokaler Git-Hooks (z. B. `gitleaks` `pre-commit`, niemals `--no-verify`).
   - Optionales Pull-/Fetch-Intervall zum Prüfen auf entfernte Änderungen, jedoch **striktes No-Auto-Push-Prinzip** (Remote-Push ausschliesslich explizit manuell durch den Benutzer).

---

## 12. Architektur-Härtung & Core-Refactoring (Tolaria-Patterns)

- **Status:** Stufe 1 umgesetzt; Stufen 2–3 im Backlog
- **Komponenten:** `src-tauri/src/lib.rs`, `src-tauri/src/macos_escape.rs`, `src-tauri/Cargo.toml`, `src-tauri/capabilities/default.json`, `src/lib/fileSave.ts`, `src/lib/dismissableSurface.ts`, `src/App.vue`, `src/components/Settings.vue`, `src/composables/`

### Hintergrund & Motivation
Aus dem Tauri-v2-Architekturvergleich mit Tolaria (`refactoringhq/tolaria`) lassen sich gezielt Struktur-, Datensicherheits- und Zuverlässigkeits-Patterns übernehmen — bei bewusster Abgrenzung gegen Feature-Creep (keine eingebauten CLI-Agent-Runner/MCP-Server, kein WYSIWYG-Dual-Editor, keine Telemetrie).

### Geplante Ausbaustufen (priorisiert):
1. **Stufe 1 (Datensicherheit & WebView-Hygiene – umgesetzt):**
   - **Atomares Speichern & Pfad-Boundary (`save_file_atomic`):** Off-thread Schreiben über Tempfile im Zielverzeichnis + atomares `persist`/`rename`, Pfad-Boundary- und Symlink-Prüfung in Rust (`save_file_atomic`, `export_pdf`), Ablösung aller direkten Frontend-`writeTextFile`-Aufrufe durch `src/lib/fileSave.ts`, Härtung von `src-tauri/capabilities/default.json` sowie `.zentauri-tmp-`-Filter im Workspace-Watcher.
   - **WebView-Shortcut-Hygiene:** Integration von `tauri-plugin-prevent-default` (kollisionsfreie Konfiguration für Browser-Standardkürzel) sowie auditierter macOS-Vollbild-`Escape`-Monitor (`src-tauri/src/macos_escape.rs`) gekoppelt an aktive UI-Overlays via `src/lib/dismissableSurface.ts`.
2. **Stufe 2 (Modularisierung & native Settings-Persistenz – mittelfristig):**
   - **Backend-Modularisierung (`src-tauri/src/`):** Zerlegung von `lib.rs` in abgegrenzte Fachmodule (`menu.rs`, `watcher.rs`, `typst_export.rs`, `pdf_render.rs`, `transliteration.rs`, `ingest.rs`, `settings.rs`).
   - **Frontend-Composables (`src/composables/`):** Schrittweise Entlastung von `App.vue` durch Auslagerung von Tabs, Export, Shortcuts und Sync-Scroll.
   - **App-Config-Datei (`settings.rs`):** Persistenz der Installations-Einstellungen als JSON im OS-Config-Verzeichnis (inkl. einmaliger Migration aus `localStorage` und Normalisierungs-Tests); strikte Trennung zwischen App-Installationseinstellungen und inhaltsbezogenen Workspace-/Frontmatter-Konventionen.
3. **Stufe 3 (Bedienkomfort & grosse Payloads – optional):**
   - **Command Palette (`Cmd+K` / `Ctrl+K`):** Schlanke Befehlspalette für alle Work-Modes, philologischen Aktionen und explizites „Datei / Workspace von Disk neu laden“ nach externen Änderungen.
   - **Binär-/Streaming-IPC:** Rohbyte-Transfer (`tauri::ipc::Request` / `Response` mit Header-Metadaten) statt JSON/Base64-Kopien für sehr grosse Payloads (Scan-PDFs, umfangreiche `book.json`-Dateien).

---

## 13. Mehrsprachige Editor-Eingabeprofile & Altgriechisch Beta-Code (Zurückgestellt)

- **Status:** Zurückgestellt / Backlog (bewusst vorerst aussen vor)
- **Komponenten (Zielbild bei späterer Wiederaufnahme):** `src/lib/input-methods/` (profilbasierte CodeMirror-6-Schicht statt einzelner Sprach-Toggles), `src/components/Settings.vue`, `src/components/StatusBar.vue`, optional `src/components/SynopticView.vue`

### Zielbild (falls später aufgegriffen)
- Profilbasierte, ausschliesslich **zeichenbasierte** Eingabeschicht unter `src/lib/input-methods/` statt separater Einzel-Toggles, unter Beibehaltung kanonischer NFC-Unicode-Persistenz und 100 % Koexistenz mit nativen/lokalen OS-Tastaturlayouts.
- Schichtentrennung: Hintergrund-Compose für lateinische Diakritika-Transkriptionen (z. B. Sanskrit/Hindi-IAST) vs. explizit umschaltbare Schrift-Modi oder Scopes für nicht-lateinische Schriften (Altgriechisch Beta-Code).

### Kritische Vorbehalte & technische Risiken (Entscheidungsgrundlage)
1. **Nicht-lateinische Schrift nicht dauerhaft fliesstextfähig:** Beta-Code (`a` => `α`, `b` => `β`, `w` => `ω`) darf niemals global im deutschen/englischen Fliesstext aktiv sein; zwingend nur über deutlich sichtbaren StatusBar-Modus, expliziten Sprach-Scope (`:grc[...]` / `::: grc`) oder Post-Hoc-Umwandlung markierter Bereiche.
2. **Zustandsbehaftete NFC-Komposition erforderlich:** Einfaches 2-Zeichen-Compose reicht nicht aus; notwendig sind mehrstufige Postfix-Diakritika nach dem Vokal (`a)/|` => `ᾄ`, `*a)/` => `Ἄ`) sowie kontextabhängiges Schluss-Sigma (`σ` im Wort vs. `ς` am Wortende) mit sauberer NFC-Ausgabe für Typst und HTML.
3. **CH-Tastatur-Ergonomie:** Standard-TLG-Beta-Code nutzt Zeichen wie `\` (`⌥⇧7`), `|` (`⌥7`), `(`, `)`, `/` und `=`, die auf Schweizer Tastaturen ungünstig liegen; optionale Alternativ-Tasten weichen wiederum vom TLG-Standard ab.
4. **Kein physisches Keycode-Remapping (`KeyboardEvent.code`):** Ein OS-ähnliches Tasten-Remapping kollidiert mit lokalen OS-Belegungen (z. B. `IAST CH`), Vim-Mode und App-Tastaturkürzeln; zulässig bleibt nur zeichenbasierte Transformation auf Ebene des Text-Inputs.
5. **Wirkungsbereich & Pflegeaufwand:** Eine App-Eingabeschicht wirkt nur innerhalb von ZenTauri (Modus 1 bzw. optional Modus 2), nicht systemweit in Nachbar-Apps, und erhöht Test- sowie UI-Komplexität deutlich.

