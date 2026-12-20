import { describe, expect, it } from "vitest";
import {
  detectDocumentLanguage,
  detectScriptMirrorDirection,
  transformMarkdownForScriptMirror,
} from "./scriptMirror";

describe("detectScriptMirrorDirection", () => {
  it("detects pure Devanagari as deva-to-iast", () => {
    expect(detectScriptMirrorDirection("धर्मक्षेत्रे कुरुक्षेत्रे समवेता युयुत्सवः ।")).toBe(
      "deva-to-iast",
    );
  });

  it("detects pure IAST as iast-to-deva", () => {
    expect(
      detectScriptMirrorDirection(
        "dharmakṣetre kurukṣetre samavetā yuyutsavaḥ |",
      ),
    ).toBe("iast-to-deva");
  });

  it("detects Devanagari with German headings (no IAST diacritics) as deva-to-iast", () => {
    const md = [
      "---",
      "title: Lektion 1 (kṛṣṇa)",
      "---",
      "",
      "# Einleitung und Kommentar zur Passage",
      "",
      "अथातो धर्मजिज्ञासा ।",
    ].join("\n");
    expect(detectScriptMirrorDirection(md)).toBe("deva-to-iast");
  });

  it("ignores fenced code blocks when detecting direction", () => {
    const md = [
      "```typescript",
      "// dharmakṣetre kurukṣetre samavetā yuyutsavaḥ kṛṣṇaḥ śāntiḥ",
      "```",
      "",
      "धर्मः ।",
    ].join("\n");
    expect(detectScriptMirrorDirection(md)).toBe("deva-to-iast");
  });

  it("chooses the predominant script when both Devanagari and IAST appear", () => {
    const mostlyIast =
      "धर्मः\nātmaivedam agra āsīt puruṣavidhaḥ so 'nuvīkṣya nānyad ātmano 'paśyat |";
    expect(detectScriptMirrorDirection(mostlyIast)).toBe("iast-to-deva");

    const mostlyDeva =
      "kṛṣṇaḥ\nआत्मैवेदमग्र आसीत्पुरुषविधः सोऽनुवीक्ष्य नान्यदात्मनोऽपश्यत् ।";
    expect(detectScriptMirrorDirection(mostlyDeva)).toBe("deva-to-iast");
  });

  it("ignores unmarked German prose when detecting direction in marked scope", () => {
    const chandasDoc = [
      "**《Chandas》** (《छन्दस्》) bedeutet **Versmass**. Das Wort bezeichnet zweierlei:",
      "- 《Vedāṅga》, Piṅgalas *《Chandaḥsūtra》*",
      "- 《Gāyatrī》 im Veda oder 《Mālinī》 und 《Śikhariṇī》 in der Dichtung.",
    ].join("\n");
    expect(detectScriptMirrorDirection(chandasDoc, "marked")).toBe(
      "iast-to-deva",
    );

    const mixedWithLongDeva = [
      "Sehr langer deutscher Einleitungstext mit vielen Wörtern über Grammatik und Metrik, plus unmarkiertes śāntiḥ.",
      "Markierte Passage: 《वह आभा बसु है। वह अठारह साल की है।》",
      "Weitere deutsche Erklärung ohne Markierung.",
    ].join("\n");
    expect(detectScriptMirrorDirection(mixedWithLongDeva, "marked")).toBe(
      "deva-to-iast",
    );
  });
});

describe("transformMarkdownForScriptMirror", () => {
  it("converts Devanagari to IAST in document scope while preserving German prose and syntax", async () => {
    const input = [
      "---",
      "lang: sa",
      "title: देवनागरी",
      "---",
      "",
      "# Lektion 1: धर्मः",
      "",
      "Deutscher Satz mit `धर्मः` Inline-Code und Formel $a + b$.",
      "",
      "अथातो धर्मजिज्ञासा ।",
      "",
      ":de[Nur Deutsch: धर्म-Hinweis]",
      "",
      "[धर्मः](https://example.org/धर्मः) und ![धर्मः](./img.png)",
      "",
      "```md",
      "धर्मः im Codeblock",
      "```",
    ].join("\n");

    const res = await transformMarkdownForScriptMirror(input, {
      direction: "auto",
      scope: "document",
    });

    expect(res.resolvedDirection).toBe("deva-to-iast");
    expect(res.markdown.split("\n").length).toBe(input.split("\n").length);

    const lines = res.markdown.split("\n");
    expect(lines[2]).toBe("title: देवनागरी"); // Frontmatter untouched
    expect(lines[5]).toBe("# Lektion 1: dharmaḥ");
    expect(lines[7]).toBe(
      "Deutscher Satz mit `धर्मः` Inline-Code und Formel $a + b$.",
    );
    expect(lines[9]).toBe("athāto dharmajijñāsā |");
    expect(lines[11]).toBe("Nur Deutsch: धर्म-Hinweis"); // :de[...] unwrapped unchanged
    expect(lines[13]).toBe(
      "[dharmaḥ](https://example.org/धर्मः) und ![धर्मः](./img.png)",
    );
    expect(lines[16]).toBe("धर्मः im Codeblock");
  });

  it("converts IAST to Devanagari in document scope while preserving Markdown syntax and exclusions", async () => {
    const input = [
      "---",
      "title: Test",
      "---",
      "",
      "# rāmāyaṇam",
      "",
      "- **dharmaḥ** und :de[Einleitung auf Deutsch]",
      '- `kṛṣṇaḥ` mit $e^{i\\pi}$ und <span lang="de">deutscher Text</span>[^1]',
      "",
      "| Word |",
      "| --- |",
      "| śāntiḥ |",
      "",
      "::: de",
      "Hier steht ein längerer deutscher Absatz ohne Konvertierung.",
      ":::",
      "",
      "[^1]: vidyā",
      "[kṛṣṇaḥ](https://example.org/krsna)",
    ].join("\n");

    const res = await transformMarkdownForScriptMirror(input, {
      direction: "auto",
      scope: "document",
    });

    expect(res.resolvedDirection).toBe("iast-to-deva");
    expect(res.markdown.split("\n").length).toBe(input.split("\n").length);

    const lines = res.markdown.split("\n");
    expect(lines[4]).toBe("# रामायणम्");
    expect(lines[6]).toContain("- **धर्मः**");
    expect(lines[6]).toContain("Einleitung auf Deutsch");
    expect(lines[7]).toContain("`kṛṣṇaḥ`");
    expect(lines[7]).toContain("$e^{i\\pi}$");
    expect(lines[7]).toContain('<span lang="de">deutscher Text</span>');
    expect(lines[7]).toContain("[^1]");
    expect(lines[10]).toBe("| --- |");
    expect(lines[11]).toBe("| शान्तिः |");
    expect(lines[14]).toBe(
      "Hier steht ein längerer deutscher Absatz ohne Konvertierung.",
    );
    expect(lines[17]).toBe("[^1]: विद्या");
    expect(lines[18]).toBe("[कृष्णः](https://example.org/krsna)");
  });

  it("respects marked scope across multiline/multiparagraph chevrons and explicit language blocks", async () => {
    const input = [
      "# Einleitung auf Deutsch",
      "",
      "Erster Kommentar mit 《dharmaḥ",
      "",
      "kṣetraṃ ca》 danach wieder Deutsch.",
      "",
      "⟪śāntiḥ⟫ im Text.",
      "",
      "::: sa",
      "vidyā dadāti vinayam |",
      ":::",
      "",
      "Unmarkiertes dharmakṣetre bleibt stehen.",
    ].join("\n");

    const res = await transformMarkdownForScriptMirror(input, {
      direction: "iast-to-deva",
      scope: "marked",
    });

    expect(res.markdown.split("\n").length).toBe(input.split("\n").length);
    const lines = res.markdown.split("\n");
    expect(lines[0]).toBe("# Einleitung auf Deutsch");
    expect(lines[2]).toBe("Erster Kommentar mit 《धर्मः");
    expect(lines[4]).toBe("क्षेत्रं च》 danach wieder Deutsch.");
    expect(lines[6]).toBe("⟪शान्तिः⟫ im Text.");
    expect(lines[9]).toBe("विद्या ददाति विनयम् ।");
    expect(lines[12]).toBe("Unmarkiertes dharmakṣetre bleibt stehen.");
  });

  it("respects marked scope in deva-to-iast direction", async () => {
    const input = [
      "Unmarkiert धर्मः bleibt.",
      "Markiert 《धर्मः》 wird zu IAST.",
      "::: hi",
      "हिन्दी",
      ":::",
    ].join("\n");

    const res = await transformMarkdownForScriptMirror(input, {
      direction: "deva-to-iast",
      scope: "marked",
    });

    expect(res.markdown.split("\n").length).toBe(input.split("\n").length);
    const lines = res.markdown.split("\n");
    expect(lines[0]).toBe("Unmarkiert धर्मः bleibt.");
    expect(lines[1]).toBe("Markiert 《dharmaḥ》 wird zu IAST.");
    expect(lines[3]).toBe("hindī");
  });

  it("resets unclosed chevrons at heading section breaks in marked scope", async () => {
    const input = [
      "Offene Klammer 《dharmaḥ",
      "# Zweiter Abschnitt auf Deutsch",
      "Deutscher Text nach Überschrift.",
    ].join("\n");

    const res = await transformMarkdownForScriptMirror(input, {
      direction: "iast-to-deva",
      scope: "marked",
    });

    expect(res.markdown.split("\n").length).toBe(input.split("\n").length);
    const lines = res.markdown.split("\n");
    expect(lines[0]).toBe("Offene Klammer 《धर्मः");
    expect(lines[1]).toBe("# Zweiter Abschnitt auf Deutsch");
    expect(lines[2]).toBe("Deutscher Text nach Überschrift.");
  });

  it("preserves generic inline directives, :br/:indent, markdown-it-attrs, and HTML entities", async () => {
    const input = [
      "## dharmaḥ {#dharma .note}",
      "",
      "| :custom1[rāmaḥ] :br :indent śāntiḥ&nbsp;&#160; |",
      "| --- |",
    ].join("\n");

    const res = await transformMarkdownForScriptMirror(input, {
      direction: "iast-to-deva",
      scope: "document",
    });

    const lines = res.markdown.split("\n");
    expect(lines[0]).toBe("## धर्मः {#dharma .note}");
    expect(lines[2]).toBe("| :custom1[रामः] :br :indent शान्तिः&nbsp;&#160; |");
    expect(lines[3]).toBe("| --- |");
  });

  it("preserves :br even directly after word characters and does not drop chunks beyond 2000-entry LRU", async () => {
    const lineRows = Array.from(
      { length: 2100 },
      (_, idx) => `dharmaḥ ${idx} x:br`,
    ).join("\n");

    const res = await transformMarkdownForScriptMirror(lineRows, {
      direction: "iast-to-deva",
      scope: "document",
    });

    const lines = res.markdown.split("\n");
    expect(lines).toHaveLength(2100);
    expect(lines[0]).toBe("धर्मः ० x:br");
    expect(lines[2099]).toBe("धर्मः २०९९ x:br");
  });

  it("detects language from frontmatter and switches rulesets cleanly per block without cache leakage", async () => {
    expect(detectDocumentLanguage("---\nlang: hi\n---\n\nराम")).toBe("hi");
    expect(detectDocumentLanguage("---\nlanguage: sanskrit\n---\n\nराम")).toBe(
      "sa",
    );

    const hindiDoc = ["---", "lang: hi", "---", "", "यह आभा बसु है।"].join("\n");
    const hiRes = await transformMarkdownForScriptMirror(hindiDoc, {
      direction: "auto",
      scope: "document",
      language: "auto",
    });
    expect(hiRes.resolvedLanguage).toBe("hi");
    expect(hiRes.markdown.split("\n")[4]).toBe("yah ābhā basu hai|");

    // Same word in explicit ::: hi vs ::: sa blocks must use distinct rulesets and cache keys
    const mixedLangDoc = [
      "::: sa",
      "राम",
      ":::",
      "",
      "::: hi",
      "राम",
      ":::",
    ].join("\n");
    const mixedRes = await transformMarkdownForScriptMirror(mixedLangDoc, {
      direction: "deva-to-iast",
      scope: "document",
      language: "sa",
    });
    const mixedLines = mixedRes.markdown.split("\n");
    expect(mixedLines[1]).toBe("rāma");
    expect(mixedLines[5]).toBe("rām");
  });

  it("resolves auto direction strictly from marked spans in mixed German/IAST/Devanagari docs", async () => {
    const mixedChandas = [
      "**《Chandas》** (《छन्दस्》) bedeutet **Versmass**. Das Wort bezeichnet:",
      "- 《Gāyatrī》, 《Mālinī》 und 《Śikhariṇī》",
      "",
      "::: iast",
      "Indravajrā",
      ":::",
    ].join("\n");

    const res = await transformMarkdownForScriptMirror(mixedChandas, {
      direction: "auto",
      scope: "marked",
    });

    expect(res.resolvedDirection).toBe("iast-to-deva");
    const lines = res.markdown.split("\n");
    expect(lines[0]).toBe(
      "**《छन्दस्》** (《छन्दस्》) bedeutet **Versmass**. Das Wort bezeichnet:",
    );
    expect(lines[1]).toBe("- 《गायत्री》, 《मालिनी》 und 《शिखरिणी》");
    expect(lines[4]).toBe("इन्द्रवज्रा");
  });
});
