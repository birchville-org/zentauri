---
title: ZenTauri Philological Workbench — Benutzerhandbuch
---

# 📖 ZenTauri Philological Workbench — Benutzerhandbuch

> **Eine integrierte, native Desktop-Arbeitsumgebung für die Digital Humanities: Wissenschaftliches Authoring (DE/EN/SA), synoptische Master-JSON-Editionen und Vektor-PDF-Kollationierung.**

---

## 🏛️ Einleitung & Philosophie des Produktes

Die **ZenTauri Philological Workbench** wurde aus der editorischen Praxis anspruchsvoller philologischer Großprojekte (wie dem *Payer Online-Sanskritkurs* und der synoptischen Edition der *Bṛhadāraṇyaka-Upaniṣad*) heraus entwickelt. Sie ist kein generischer Allzweck-Markdown-Editor und keine überfrachtete Office-Suite, sondern ein **fokussiertes Präzisionswerkzeug für die wissenschaftliche Textarbeit**.

### Das Dilemma herkömmlicher Textverarbeitungen (MS Word & Co.)
In der akademischen Editions- und Übersetzungspraxis greifen viele Philologen mangels Alternativen zu Microsoft Word. Bei Kernaufgaben der textkritischen Philologie führt dies regelmäßig zu schweren Problemen:
1. **Schriftmischung & Kodierungschaos:** Die Kombination europäischer Sprachen mit Sanskrit (IAST-Umschrift mit vedischen Akzenten, Devanāgarī-Originalschrift) führt in Office-Programmen zu springenden Zeilenabständen, fehlerhaften Ligaturen und unberechenbarem Schriftartenwechsel.
2. **Kollationierungs- & Synopsen-Bruch:** Mehrspaltige Gegenüberstellungen (z. B. Scan ⇄ Urtext ⇄ Übersetzung ⇄ Apparat) brechen in Standard-Textverarbeitungen bei Seitenumbrüchen auseinander.
3. **Mehrstufige Apparate:** Die parallele Führung von Handschriften-Varianten, Parallelstellen und Sachkommentaren überfordert herkömmliche Fußnotensysteme.
4. **Das TEI-XML-Dilemma:** Standardkonformes TEI-P5 XML ist das anerkannte Archivierungsformat von Bibliotheken und Fachgesellschaften, von Hand im Alltag jedoch unbedienbar und fehleranfällig.

### Die vier Kernprinzipien von ZenTauri

ZenTauri löst diese Herausforderungen durch vier architektonische Grundsätze:

1. **Das 3-Work-Modes Modell (Funktionale Trennung):**
   Statt alle Werkzeuge auf einmal in die Benutzeroberfläche zu drängen, schaltet die ActivityBar zwischen drei spezialisierten Arbeitsmodi um:
   - **Modus 1 (Authoring):** Schnelles, ablenkungsfreies Schreiben in erweitertem Markdown.
   - **Modus 2 (Synoptische Edition & Master-JSON):** Segmentierte Bearbeitung historischer Ausgaben (`book.json` / AST) im Split-Pane (Scan-PDF links ⇄ strukturierter Editor rechts).
   - **Modus 3 (Dual PDF QA & Proofing):** Vektorbasierter 2-Spalten-Vergleich (Original vs. Neusatz) mit visuellen Bounding-Box-Annotationen und KI-Korrektur-Prompt.

2. **Duale Daten-Architektur (Die 2 philologischen Texttypen):**
   - *Texttyp A (Linearer Fließtext: Lektionen, Notizen, Essays):* Kanonisches Speicherformat ist reines **Markdown**.
   - *Texttyp B (Segmentierte Korpora & historische Editionen wie Böhtlingk oder Bṛhadāraṇyaka):* Kanonisches Speicherformat ist strukturiertes **Master-JSON (`book.json`)**.
   Jeder Texttyp besitzt seine eigene, natürliche Repräsentation als unveränderliche *Single Source of Truth*.

3. **Plain Text First & Interoperabilität (Kompilieren statt Hand-Taggen):**
   Zentauri zwingt den Autor niemals dazu, rohes TEI-P5 XML oder instabiles OOXML von Hand zu tippen.
   - **DOCX-Dateien** werden beim Import automatisch über eine Rust/Pandoc-Pipeline in sauberes, bereinigtes Markdown überführt.
   - **Verlags-DOCX-Manuskripte** (*STIX Two Text* / *Gentium Plus* / *Noto Serif Devanagari*), **standardkonformes TEI-P5 XML**, **Typst-Druck-PDFs** und **Web-Synopsen** werden vollautomatisch als nachgelagerte Kompilierungsziele (*Distribution Targets*) generiert.

4. **Nativer Rust/Tauri-Unterbau:**
   Zentauri wiegt ca. 30 MB, startet in Millisekunden und arbeitet ohne schwere Browser- oder Node.js-Abhängigkeiten. Das PDF-Rendering geschieht nativ als Vektor-SVG (`hayro_svg`), die Datei- und Workspace-Indizierung erfolgt über eingebettetes SQLite.

---

## 🗺️ Gesamt-Kapitelgerüst des Benutzerhandbuchs

Dieses Handbuch ist in sechs methodische Hauptteile untergliedert. Aktive Funktionen sind sofort anwendbar; im Ausbau befindliche Module sind mit ihrem Roadmap-Status gekennzeichnet:

### Teil I: Grundlagen & Arbeitsumgebung
- **Kapitel 1: Installation & Workspace-Konzept** (Systemanforderungen, Projektordner, lokale SQLite-Indizierung)
- **Kapitel 2: Benutzeroberfläche & Navigation** (ActivityBar, File Explorer, Workspace-Suche, Split-Pane-Ergonomie)

### Teil II: Work-Mode 1 — Wissenschaftliches Authoring (Markdown)
- **Kapitel 3: Philologisches Markdown & Container-Boxen** (Grammatik-Boxen, Payer-Syntax, Danda-Interpunktion, Tabellen mit `:br`)
- **Kapitel 4: Mehrsprachigkeit & Sanskrit-Eingabe** (IAST, Devanāgarī-Brackets `《...》`, Transliteration `⌥⌘D` / `⌥⌘H`, Live-IME)
- **Kapitel 5: Formeln, Typografie & Wissensvernetzung** (KaTeX-Formeln, Mermaid-Diagramme, Fußnoten `[^1]`, Definitionslisten)
- **Kapitel 6: Export & Ausgabe** (Typst-PDF-Kompilierung, Standalone-HTML-Export nach Modern Web Guidance)

### Teil III: Work-Mode 2 — Synoptische Edition & Master-JSON *(Aktiv)*
- **Kapitel 7: Das Master-JSON Konzept (`book.json`)** (Die Architektur der Bṛhadāraṇyaka-Edition als AST-Single-Source)
- **Kapitel 8: Split-Pane Editions-Layout** (Scan-PDF links ⇄ strukturierte Segment-Eingabe rechts)
- **Kapitel 9: Segmentbasierte Felder** (Devanāgarī, IAST, Übersetzung, Lemmata, textkritischer Apparat)
- **Kapitel 10: Silent Auto-Repair & Validierung** *(Geplant)* (Automatische Korrektur von typografischen Anführungszeichen und Dandas beim Speichern)
- **Kapitel 11: TEI-P5 XML & Synopse-Kompilierung** *(Geplant)* (Automatischer Export nach `<ab>`-Standard und HTML-Synopse)

### Teil IV: Work-Mode 3 — Dual PDF & Markdown QA / Kollationierung *(Aktiv)*
- **Kapitel 12: Dokumentenvergleich im Vektor-Synchron-Viewer & Markdown-Vergleich** (Zwei PDFs oder Markdown-Dateien parallel laden, SWAP-Funktion)
- **Kapitel 13: Scroll-Synchronisationsmodi** (Prozentuale Bindung, Seiten-Lockstep, unabhängiges Scrollen)
- **Kapitel 14: Visuelle Bounding-Box-Annotationen & Philologischer Kollations-Diff** (Klick & Drag auf Vektor-SVGs sowie Wort-/Zeichen-Diff für Diakritika im Markdown-Vergleich)
- **Kapitel 15: KI-Korrektur-Bridge (Web-First)** (1-Klick Clipboard-Prompt für Claude/ChatGPT/Gemini)
- **Kapitel 16: Export kommentierter Korrektur-PDFs** *(Geplant)* (Eingebrannte Boxen für Lektoren und Vision-KIs)

### Teil V: Interoperabilität & Verlags-Workflow
- **Kapitel 17: DOCX-Ingest (Import & Veredelung)** *(Konzipiert)* (Befreiung von Word-Ballast, Unicode-Normalisierung)
- **Kapitel 18: DOCX-Export (Verlags-Manuskripte)** *(Konzipiert)* (Scholarly Reference Template mit *STIX Two Text* / *Gentium Plus* & Fußnoten)
- **Kapitel 19: Korrekturverfolgung & CriticMarkup** *(Konzipiert)* (Lektorat mit `{++hinzu++}`, `{--gelöscht--}`, `{>>Kommentar<<}`)

### Teil VI: Konfiguration & Referenz
- **Kapitel 20: Stylesheet-Anpassung (`custom.css`)** (Birchville Scholarly Synthesis Design System, Theme-Anpassungen)
- **Kapitel 21: Tastenkürzel & Produktivitäts-Cheatsheet** (Tastatur-Befehlsreferenz für macOS und Windows/Linux)

---

## 🛠️ Praxisleitfaden zu den aktiven Kernfunktionen

### 1. Benutzeroberfläche & Navigation (Teil I)
- **ActivityBar (Linke Randleiste):** Bietet schnellen Wechsel zwischen Explorer, Suche, Dokument-Outline (Überschriftenbaum in Modus 1), Cheatsheet und Einstellungen. Im Vergleichsmodus (Modus 3) werden die vier Export-/Druck-Buttons oberhalb des Zahnrads automatisch ausgeblendet.
- **Menü-Komfortfunktionen (`Open Recent`, `Export Again`, `Always on Top`):** Zugriff auf bis zu 10 zuletzt geöffnete Dateien über `File > Open Recent`, erneutes Ausführen des letzten PDF- oder HTML-Exports für den aktiven Tab ohne Speicherdialog über `File > Export Again` (`⌘⌥E` / `Ctrl+Alt+E`) sowie Fenster-Fixierung über `Window > Always on Top`.
- **Split-Pane & flexibler Trenner:** Synchronisierte Ansicht mit CodeMirror 6 und der Live-Vorschau (wahlweise **HTML** oder schreibgeschützter **Deva ⇄ IAST**-Script-Spiegel). Ab `768 px` Breite lässt sich die vertikale Trennlinie per Drag & Drop stufenlos verschieben (Doppelklick setzt das Breitenverhältnis auf 50/50 zurück), und **⇄** tauscht linke und rechte Spalte; auf schmalen Bildschirmen (`< 768 px`) stapeln sich Editor und Vorschau ohne Trennlinie übereinander (**⇄** tauscht oben und unten).
- **Automatischer Zeilenumbruch (Soft-Wrap):** Der Text im Editor bricht standardmäßig dynamisch an der aktuellen Pane-Breite um. Dies kann in den Einstellungen (⚙️) nach Bedarf ein- oder ausgeschaltet werden.
- **Dateibaum:** Inline-Umbenennen und Anlegen von Notizen ohne störende Modaldialoge (`Enter` bestätigt, `Escape` bricht ab).

### 2. Wissenschaftliche Container-Boxen (Modus 1)
ZenTauri bringt vordefinierte Block-Container nach dem Payer-Standard mit:

::: grammar-box
**Grammatik-Paradigma:**
devo viṣṇuḥ = ⟪देवो⟫ ⟪विष्णुः⟫ = „Viṣṇu ist ein Gott.“
:::

- `::: grammar-box`: Goldene Umrandung für morphologische Paradigmen und Lautgesetze.
- `::: warning-box`: Terracotta/Signalrot für didaktische Warnungen und sprachliche Stolperfallen.
- `::: verse-box`: Eingerückter Kasten für Ślokas, Mantras und metrische Schemata.
- `::: note-box`: Schiefergrauer Kasten für philologische Sachanmerkungen und Textzeugen.
- `::: indent`, `::: center`, `::: media`, `::: no-header`: Strukturelle Layout-Blöcke.
- `::: de`, `::: sa`, `::: hi`, `::: iast`: Sprach- und Script-Scope-Blöcke zur Mischtext-Steuerung im Script-Spiegel.
- `::: info`, `::: tip`, `::: warning`, `::: danger`, `::: details`: Standard-VitePress-Container.
- Abwärtskompatible Aliase: `grammar-box2` (sekundäre Schemata), `important` (`warning-box`), `literatur-box` (`note-box`), `compact` (`verse-box`).

### 3. Sanskrit-Typografie & Transliterations-Shortcuts (Modus 1)
- **Datei- & Befehls-Shortcuts:**
  - `⌘⇧D` / `Ctrl+Shift+D`: Aktive Datei duplizieren (*Duplicate File*).
  - `⌘Y` / `Ctrl+Y`: Letzten Befehl wiederholen (*Repeat Last Command*) bzw. Redo nach Rückgängigmachen.
  - `⌘B` / `Ctrl+B`: Fett formatieren (`**...**`).
  - `⌘I` / `Ctrl+I`: Kursiv formatieren (`*...*`).
- **Script-Doppelklammern (`《...》` / `⟪...⟫`):** Devanāgarī innerhalb von `《धर्मक्षेत्रे कुरुक्षेत्रे》` oder `⟪...⟫` wird im Devanāgarī-Font gerendert und in HTML/PDF ohne sichtbare Klammern dargestellt. Balancierte Doppelklammern mit reinem IAST-/Lateintext (`《Chandas》`, `《Gāyatrī》`) blenden ihre Begrenzer in HTML-Vorschau, Typst-PDF und Script-Spiegel ebenfalls aus, lassen den normalen lateinischen Fliesstext-Font aber unverändert (im Editor bleiben die Klammern als Markierung sichtbar).
- **Bidirektionale Transliteration & Script-Spiegel (`Deva ⇄ IAST`):**
  - `⌥⌘D` (Option+Cmd+D): Markierten Text zwischen **IAST** (`kṛṣṇaḥ`) und **Devanāgarī** (`कृष्णः`) umschalten.
  - `⌥⌘H` (Option+Cmd+H): Markierten Text zwischen **Harvard-Kyoto** (`kRSNaH`) und **Devanāgarī** umschalten.
  - `⌥⌘S` (Option+Cmd+S): Markierten Text (oder Wort unter dem Cursor) mit `《...》` ein- bzw. auspacken.
  - **Script-Spiegel (`Deva ⇄ IAST`):** Schaltet das Vorschau-Pane in Modus 1 zwischen **HTML** und einer live abgeleiteten, schreibgeschützten Gegenansicht um — wahlweise mit Sprachprofil (**Auto / Sanskrit / Hindi** inkl. Erkennung über `lang: hi|sa` im Frontmatter sowie Block-Umschaltung via `::: hi` / `::: sa` nach Lehrbuch-Konvention mit Nuktas, Nasalvokalen und Schwa-Tilgung) und Richtung (**Auto / Deva → IAST / IAST → Deva**). Im Mischtext-Umschalter ist standardmässig **`《...》` / Blöcke** aktiv (konvertiert ausschliesslich `《...》`, `⟪...⟫`, `::: sa`, `::: hi`, `::: iast` und wertet für `Auto` auch nur diese Bereiche aus); für reine Sanskrit-/Hindi-Dateien lässt sich per Klick auf **Dokument** umschalten (mit Ausschluss deutscher Passagen über `::: de ... :::` und `:de[...]`). Zusätzlich stehen **Kopieren** und der Spaltentausch (**⇄**) bereit.
- **Sanskrit- & Hindi-IAST Compose-Tastenkürzel (`sanskrit-compose.ts`):** Für Systeme ohne eigenes IAST-OS-Tastaturlayout lassen sich im Editor zwei Zeichen direkt hintereinander zu Unicode-IAST zusammensetzen (Grossbuchstaben analog, z. B. `-A` => `Ā`, `.R` => `Ṛ`):

| Gruppe | Sequenzen => Zeichen |
| :--- | :--- |
| **Makrons (Langvokale)** | `-a` => `ā`, `-i` => `ī`, `-u` => `ū` |
| **Unterpunkte (Retroflexe, Liquida, Anusvāra, Visarga)** | `.r` => `ṛ`, `.l` => `ḷ`, `.m` => `ṃ`, `.h` => `ḥ`, `.t` => `ṭ`, `.d` => `ḍ`, `.n` => `ṇ`, `.s` => `ṣ` |
| **Palatal, Velar & lange Liquida** | `'s` => `ś`, `~n` => `ñ`, `^n` => `ṅ`, `~r` / `-ṛ` => `ṝ`, `~l` / `-ḷ` => `ḹ` |
| **Hindi-Nasalvokale (Candrabindu)** | `~a` => `ã`, `~i` => `ĩ`, `~u` => `ũ`, `~e` => `ẽ`, `~o` => `õ`, `ā~` => `ā̃`, `ī~` => `ī̃`, `ū~` => `ū̃` |
| **Hindi Nukta, Lehrbuch-`r̥` & Lehnvokale** | `.g` => `ġ`, `.k` => `ḵ`, `,r` => `r̥`, `^o` => `ô`, `^e` => `ê` |

  - *Automatische Unterdrückung:* Innerhalb von Code-Blöcken, Inline-Code, KaTeX-Mathematik, Fussnoten (`[^...]`), Strikethrough (`~~`), `--`/`..`, Markdown-Linkzielen (`](...)`), URLs, Dateipfaden und HTML-Tags greifen die Sequenzen nicht.
  - *Hinweis zu eigenen OS-Layouts (z. B. `IAST-CH` oder EasyUnicode):* Wer bereits ein angepasstes OS-Layout für Sanskrit und Hindi nutzt, kann unter `⌘,` (**Settings -> Input & Philology -> Sanskrit Compose-Keys**) das App-Compose abschalten und direkt natives Unicode tippen.
- **Akademische Fußnoten & Definitionslisten:**
  - Standard-Fußnoten über `[^1]` im Text und `[^1]: Fußnotentext` am Dokumentenende.
  - Definitionslisten über `Term\n: Definition`.

### 4. Synoptische Edition (Modus 2) & Dual QA / Kollationierung (Modus 3)
- **Work-Mode-Umschaltung:** Wechsel zwischen **Modus 1** (`⌘1`), **Modus 2** (`⌘2`) und **Modus 3** (`⌘3`) über den Header-Umschalter oder Tastenkürzel. Die letzte gültige Fenstergeometrie (Position und Größe) wird beim Neustart automatisch wiederhergestellt.
- **Synoptisches Master-JSON (`book.json`, Modus 2):** Öffnet eine `book.json`-Edition parallel zu einem Scan-PDF. Navigation zwischen Segmenten per `⌘↑` / `⌘↓`, direkte Bearbeitung von Devanāgarī, IAST, Übersetzung und Apparat sowie Speichern mit `⌘S`.
- **Dual PDF & Markdown Kollationierung (Modus 3):**
  - **PDF ⇄ PDF:** PDF-Seiten werden über die Rust-Engine `hayro_svg` als Vektor-SVG gerendert – Schriften bleiben auch bei starkem Zoom scharf.
  - **Markdown ⇄ Markdown:** Zwei `.md`-Dateien parallel laden und pro Spalte zwischen **Gerendert** und **Quelltext** umschalten.
  - **Philologischer Kollations-Diff:** Über die Schaltfläche **Diff** werden Wort-Substitutionen, Einfügungen, Löschungen sowie zeichenbasierte Diakritika-Abweichungen (z. B. `samskrtam` ⇄ `saṃskṛtam`) farblich markiert, ohne die Markdown-Struktur zu brechen.
  - **Bounding-Box-Annotationen & KI-Review-Prompt:** Normalisierte Markierungsrahmen auf PDF-Seiten zeichnen, im Proofing-Drawer verwalten, als JSON exportieren oder als strukturierten **AI Review Prompt** (inkl. Kollationsstatistik) in die Zwischenablage kopieren.
  - **Sync-Modi, SWAP & Reload:** Scroll-Synchronisation per `% (Prozentual)`, `Seite (Lockstep)` oder `Off`; linkes und rechtes Dokument per **SWAP** tauschen und extern aktualisierte PDFs oder Markdown-Dateien über den **Reload-Button** neben `Change...` direkt neu laden.

### 5. Individuelle Gestaltung (`custom.css`)
Über die Konfigurationsdatei `~/.config/zentauri/custom.css` (macOS/Linux) bzw. `%APPDATA%\zentauri\custom.css` (Windows) können alle Farben, Schriftarten und Container individuell überschrieben werden:

```css
/* Eigene Akzentuierung für Grammatik-Boxen */
.vp-doc .custom-block.grammar-box,
.grammar-box {
  background-color: #fcf9f2 !important;
  border-left-color: #b45309 !important;
}
```

### 6. Office- & Dokumentenimport (DOCX & ODT)

Zentauri verfügt über eine native, in Rust eingebettete Ingest-Engine auf Basis von `docling-rs`. Damit können existierende Manuskripte und Quelldokumente aus Microsoft Word (`.docx`) sowie LibreOffice/OpenOffice (`.odt`) ohne externe Hilfsprogramme (kein Python, kein Pandoc, kein LibreOffice) direkt in sauberes Markdown überführt werden.

#### Importwege
- **Drag & Drop:** Ziehen Sie eine `.docx`- oder `.odt`-Datei einfach aus dem Finder/Explorer direkt in das geöffnete ZenTauri-Fenster.
- **Datei-Öffnen:** Über das Menü `File > Open File...` (`Cmd+O` / `Ctrl+O`) oder den Dateibaum.

#### Hinweise zum Konvertierungsprozess
Beim Import erscheint ein Bestätigungshinweis mit folgenden Merkmalen:
1. **Wandlung in Markdown:** Der Textkörper, Überschriftenhierarchien, Standard-Formatierungen (Fett, Kursiv), Aufzählungen, Tabellen und Fußnoten werden in standardkonformes Markdown extrahiert.
2. **Layoutdetails:** Spezifische Office-Layoutdetails (wie mehrspaltige Zeitungs-Layouts, verankerte Rahmen, absolute Positionierungen, WordArt, komplexe Tabellenbreiten und benutzerdefinierte Seitenränder) können in Markdown prinzipbedingt nicht 1:1 abgebildet werden. Die Textinhalte und semantischen Strukturen bleiben jedoch vollständig erhalten.
3. **Reines Markdown-Speichern:** Das importierte Dokument wird als neuer Arbeitsreiter `<Dateiname>.md` geöffnet und als ungespeichert (`isDirty`) markiert. Zentauri speichert ausschließlich im Markdown-Format (`.md`).
4. **Schutz der Originaldatei:** Ihre originale `.docx`- bzw. `.odt`-Binärdatei auf der Festplatte bleibt vollkommen unberührt und wird niemals überschrieben.
