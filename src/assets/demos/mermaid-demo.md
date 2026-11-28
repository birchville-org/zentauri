# Mermaid-Diagramme in ZenTauri

ZenTauri rendert Mermaid-Diagramme synchron und ohne externe Browser-Abhängigkeiten über **Pele** (`pele.run`). Alle zehn folgenden Diagrammtypen werden direkt in der Vorschau und im Standalone-HTML-Export als Vektor-SVG dargestellt.

## Schnellauswahl: Welches Diagramm wofür?

| Fragestellung | Diagrammtyp |
| :--- | :--- |
| Was passiert als Nächstes? | `flowchart` |
| Wer kommuniziert mit wem in welcher Reihenfolge? | `sequenceDiagram` |
| Welche Zustände durchläuft ein Objekt? | `stateDiagram-v2` |
| Wann findet welche Aufgabe statt? | `gantt` |
| Wie erlebt ein Nutzer die Schritte? | `journey` |
| Wie hängen Datenmodelle zusammen? | `erDiagram` |
| Wie sind Klassen und Methoden aufgebaut? | `classDiagram` |
| Wie verzweigen sich Ideen? | `mindmap` |
| Was geschah chronologisch? | `timeline` |
| Wie priorisieren wir nach zwei Achsen? | `quadrantChart` |

---

## 1. Flowchart (`flowchart TD` / `LR`)

```mermaid
flowchart TD
  A[Entwurf schreiben] --> B[Fakten prüfen]
  B --> C{Bereit für Release?}
  C -->|Nein| D[Überarbeiten]
  D --> B
  C -->|Ja| E[Veröffentlichen]
```

## 2. Sequenzdiagramm (`sequenceDiagram`)

```mermaid
sequenceDiagram
  actor Autor
  participant Editor
  participant Renderer
  Autor->>Editor: Dokument öffnen
  Editor->>Renderer: Markdown senden
  Renderer-->>Editor: SVG & HTML liefern
  Editor-->>Autor: Vorschau anzeigen
```

## 3. Zustandsdiagramm (`stateDiagram-v2`)

```mermaid
stateDiagram-v2
  [*] --> Entwurf
  Entwurf --> Review: Einreichen
  Review --> Entwurf: Änderungen nötig
  Review --> Freigegeben: Freigabe
  Freigegeben --> Veröffentlicht: Release
  Veröffentlicht --> [*]
```

## 4. Gantt-Diagramm (`gantt`)

```mermaid
gantt
  title Editionsplan
  dateFormat YYYY-MM-DD
  axisFormat %d.%m.
  section Recherche
  Quellen sichten      :done, res, 2026-10-05, 3d
  Apparat abstimmen    :after res, 2d
  section Satz
  Manuskript setzen    :draft, 2026-10-10, 4d
  Korrekturlesen       :after draft, 3d
```

## 5. User Journey (`journey`)

```mermaid
journey
  title Erstes Öffnen einer Edition
  section Einstieg
    Datei erhalten: 3: Leser
    Editor finden: 2: Leser
  section Arbeit
    Dokument laden: 4: Leser
    Vorschau prüfen: 5: Leser
  section Abschluss
    PDF exportieren: 5: Leser
```

## 6. Entity-Relationship-Diagramm (`erDiagram`)

```mermaid
erDiagram
  AUTHOR ||--o{ DOCUMENT : verfasst
  DOCUMENT ||--o{ REVISION : enthält
  AUTHOR {
    int id PK
    string name
  }
  DOCUMENT {
    int id PK
    string title
    int author_id FK
  }
  REVISION {
    int id PK
    datetime created_at
    int document_id FK
  }
```

## 7. Klassendiagramm (`classDiagram`)

```mermaid
classDiagram
  class Document {
    +String title
    +String content
    +save()
  }
  class Renderer {
    +render(markdown)
    +exportPdf()
  }
  Document --> Renderer : übergibt Inhalt an
```

## 8. Mindmap (`mindmap`)

```mermaid
mindmap
  root((Edition))
    Textkritik
      Handschriften
      Variantenapparat
    Übersetzung
      IAST
      Kommentar
    Export
      Typst PDF
      Standalone HTML
```

## 9. Timeline (`timeline`)

```mermaid
timeline
  title Projektverlauf
  Vorbereitung : Quellen sammeln
               : Transkription prüfen
  Umsetzung    : Satz in Markdown
               : Kollation im Dual-Viewer
  Abschluss    : PDF-Export via Typst
```

## 10. Quadrant Chart (`quadrantChart`)

```mermaid
quadrantChart
  title Priorisierung
  x-axis Geringer Aufwand --> Hoher Aufwand
  y-axis Geringer Nutzen --> Hoher Nutzen
  quadrant-1 Gezielt planen
  quadrant-2 Sofort umsetzen
  quadrant-3 Zurückstellen
  quadrant-4 Überdenken
  Outline-Sidebar: [0.25, 0.82]
  Reload-Button: [0.20, 0.70]
  TEI-P5 Export: [0.85, 0.75]
  Live-IME: [0.72, 0.45]
```

---

## Weiterführende Referenz

- [Mermaid Official Syntax Reference](https://mermaid.js.org/intro/syntax-reference.html)
