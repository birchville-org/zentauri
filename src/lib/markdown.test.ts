import { describe, expect, it } from "vitest";
import { renderMarkdown } from "./markdown";

import { convertMarkdownToTypst } from "./typstConverter";

describe("renderMarkdown", () => {
  it("renders basic markdown elements correctly", () => {
    const html = renderMarkdown("# Hello World\n\nThis is a **bold** text.");
    expect(html).toContain("<h1>Hello World</h1>");
    expect(html).toContain("<strong>bold</strong>");
  });

  it("renders KaTeX math inline ($...$) and block ($$...$$)", () => {
    const inlineMathHtml = renderMarkdown("Math: $e^{i\\pi} + 1 = 0$");
    expect(inlineMathHtml).toContain("katex");

    const blockMathHtml = renderMarkdown(
      "$$\\int_{0}^{\\infty} e^{-x^2} dx = \\frac{\\sqrt{\\pi}}{2}$$",
    );
    expect(blockMathHtml).toContain("katex-block");
  });

  it("renders table cell merging (rowspan and colspan)", () => {
    const tableMd =
      "| Header 1 | Header 2 | Header 3 |\n|---|---|---|\n| Spanning Columns |||\n| Rowspan Cell | Cell B | Cell C |\n| ^^ | Cell B2 | Cell C2 |\n";
    const tableHtml = renderMarkdown(tableMd);
    expect(tableHtml).toContain('colspan="3"');
    expect(tableHtml).toContain('rowspan="2"');
  });

  it("converts :br to <br> in tables even when adjacent to words or followed by digits (v1.4.2)", () => {
    const tableMd =
      "| Spalte A | Spalte B |\n|---|---|\n| Wort:br5 P | Vor Vokal:br(schwach) |\n";
    const html = renderMarkdown(tableMd);
    expect(html).toContain("Wort<br>\n5 P");
    expect(html).toContain("Vor Vokal<br>\n(schwach)");
  });

  it("leaves :br untouched outside of tables and respects identifier boundaries in tables", () => {
    // Outside tables: :br should remain untouched
    const paraMd = "Fließtext:br5 P und Vor Vokal:br(schwach)";
    const paraHtml = renderMarkdown(paraMd);
    expect(paraHtml).not.toContain("<br>");
    expect(paraHtml).toContain("Fließtext:br5 P und Vor Vokal:br(schwach)");

    // In tables: identifiers like :breakfast, :br_var or double colon ::br must not convert
    const boundaryTableMd =
      "| Col 1 | Col 2 | Col 3 |\n|---|---|---|\n| :breakfast | :br_var | ::br |\n";
    const boundaryHtml = renderMarkdown(boundaryTableMd);
    expect(boundaryHtml).not.toContain("<br>");
    expect(boundaryHtml).toContain(":breakfast");
    expect(boundaryHtml).toContain(":br_var");
    expect(boundaryHtml).toContain("::br");
  });

  it("renders footnotes with working anchors", () => {
    for (const markdownExtensionsEnabled of [true, false]) {
      const html = renderMarkdown("Text[^1]\n\n[^1]: Die Notiz.", {
        markdownExtensionsEnabled,
      });
      expect(html).toContain('class="footnote-ref"');
      expect(html).toContain('href="#fn1"');
      expect(html).toContain('id="fn1"');
      expect(html).toContain("Die Notiz.");
      expect(html).not.toContain('href="Note"');
    }
  });

  it("renders definition lists", () => {
    const html = renderMarkdown("Begriff\n: Definition");
    expect(html).toContain("<dl>");
    expect(html).toContain("<dt>Begriff</dt>");
    expect(html).toContain("<dd>Definition</dd>");
  });

  it("renders grammar-box without title correctly (no empty title line)", () => {
    const noTitleHtml = renderMarkdown("::: grammar-box\nInhalt\n:::");
    expect(noTitleHtml).not.toContain("md-box__title");
    expect(noTitleHtml).not.toContain("<p></p>");
    expect(noTitleHtml).toContain('<div class="grammar-box custom-block">');

    const emptyBracketsHtml = renderMarkdown("::: grammar-box []\nInhalt\n:::");
    expect(emptyBracketsHtml).not.toContain("md-box__title");
    expect(emptyBracketsHtml).not.toContain("<p></p>");
    expect(emptyBracketsHtml).toContain(
      '<div class="grammar-box custom-block">',
    );

    const withTitleHtml = renderMarkdown(
      "::: grammar-box [Mein Titel]\nInhalt\n:::",
    );
    expect(withTitleHtml).toContain(
      '<div class="md-box__title">Mein Titel</div>',
    );
  });

  it("renders grammar-box in typst without empty title", () => {
    const typstNoTitle = convertMarkdownToTypst("::: grammar-box\nInhalt\n:::");
    expect(typstNoTitle).not.toContain("**\n");
    expect(typstNoTitle).toContain("Inhalt");

    const typstEmpty = convertMarkdownToTypst(
      "::: grammar-box []\nInhalt\n:::",
    );
    expect(typstEmpty).not.toContain("**\n");
    expect(typstEmpty).toContain("Inhalt");

    const typstWithTitle = convertMarkdownToTypst(
      "::: grammar-box [Mein Titel]\nInhalt\n:::",
    );
    expect(typstWithTitle).toContain("*Mein Titel*");

    const typstNoSpaceTitle = convertMarkdownToTypst(
      "::: grammar-box[Titel Ohne Leerzeichen]\nInhalt\n:::",
    );
    expect(typstNoSpaceTitle).toContain("*Titel Ohne Leerzeichen*");

    const typstWarningBox = convertMarkdownToTypst(
      "::: warning-box [Warnhinweis]\nAchtung\n:::",
    );
    expect(typstWarningBox).toContain("*Warnhinweis*");
    expect(typstWarningBox).toContain('fill: rgb("fff7ed")');

    const typstVerseBox = convertMarkdownToTypst(
      "::: verse-box\nŚloka Text\n:::",
    );
    expect(typstVerseBox).toContain('fill: rgb("fcfbf9")');
    expect(typstVerseBox).toContain("Śloka Text");
  });

  it("renders other boxes (note-box, metrik-schema, tip, deleteme-box, warning-box, verse-box) without empty title lines", () => {
    const boxes = [
      "note-box",
      "metrik-schema",
      "tip",
      "deleteme-box",
      "warning-box",
      "verse-box",
    ];
    for (const box of boxes) {
      const htmlNoTitle = renderMarkdown(`::: ${box}\nInhalt\n:::`);
      expect(htmlNoTitle).not.toContain("md-box__title");
      expect(htmlNoTitle).not.toContain("<p></p>");
      expect(htmlNoTitle).toContain(box);

      const htmlEmptyBrackets = renderMarkdown(`::: ${box} []\nInhalt\n:::`);
      expect(htmlEmptyBrackets).not.toContain("md-box__title");
      expect(htmlEmptyBrackets).not.toContain("<p></p>");
      expect(htmlEmptyBrackets).toContain(box);
    }
  });

  it("maps legacy container aliases to v2 standard (important -> warning-box, compact -> verse-box)", () => {
    const importantHtml = renderMarkdown(
      "::: important\nWichtiger Hinweis\n:::",
    );
    expect(importantHtml).toContain("warning-box custom-block");

    const compactHtml = renderMarkdown("::: compact\nKompakter Vers\n:::");
    expect(compactHtml).toContain("verse-box custom-block");

    const literaturHtml = renderMarkdown(
      "::: literatur-box\nQuellenangabe\n:::",
    );
    expect(literaturHtml).toContain("note-box custom-block");
  });

  it("renders nested containers with auto-elevated colons correctly in HTML", () => {
    const nestedMd = `::: note-box [Aussere Notiz]
Aussere Einleitung

::: grammar-box [Innere Grammatik]
Innere Regeln
:::

Ausseres Fazit
:::`;

    const html = renderMarkdown(nestedMd);
    expect(html).toContain("note-box");
    expect(html).toContain("grammar-box");
    expect(html).toContain("Aussere Notiz");
    expect(html).toContain("Innere Grammatik");
    expect(html).toContain("Innere Regeln");
    expect(html).toContain("Ausseres Fazit");
    // Verify both containers are present and properly closed
    const openDivCount = (
      html.match(/<div class="[^"]*custom-block[^"]*">/g) || []
    ).length;
    expect(openDivCount).toBe(2);
  });

  it("renders nested containers correctly in typst converter", () => {
    const nestedMd = `::: note-box [Aussere Notiz]
Aussere Einleitung

::: grammar-box [Innere Grammatik]
Innere Regeln
:::

Ausseres Fazit
:::`;

    const typst = convertMarkdownToTypst(nestedMd);
    expect(typst).toContain("Aussere Notiz");
    expect(typst).toContain("Innere Grammatik");
    expect(typst).toContain("Innere Regeln");
    expect(typst).toContain("Ausseres Fazit");
  });

  it("preserves pipe syntax and container keywords inside fenced code blocks", () => {
    const codeMd = "```bash\n|| test |\n::: grammar-box\n```";
    const html = renderMarkdown(codeMd);
    expect(html).toContain("|| test |");
    expect(html).toContain("::: grammar-box");
    expect(html).not.toContain("custom-block");
  });

  it("respects markdownExtensionsEnabled option", () => {
    const mdSrc = "::: grammar-box\nInhalt\n:::";
    const withExt = renderMarkdown(mdSrc, { markdownExtensionsEnabled: true });
    expect(withExt).toContain("grammar-box custom-block");

    const withoutExt = renderMarkdown(mdSrc, {
      markdownExtensionsEnabled: false,
    });
    expect(withoutExt).not.toContain("grammar-box custom-block");
  });

  it("does not treat currency as inline math and handles escaped dollars", () => {
    const currencyHtml = renderMarkdown("The price is $10 and $20.");
    expect(currencyHtml).not.toContain("katex");
    expect(currencyHtml).toContain("$10 and $20.");

    const escapedHtml = renderMarkdown("Escaped: \\$100 total.");
    expect(escapedHtml).not.toContain("katex");
    expect(escapedHtml).toContain("$100 total.");

    const validMath = renderMarkdown("Formula: $\\alpha$");
    expect(validMath).toContain("katex");
  });

  it("safely handles unclosed math block without swallowing following text", () => {
    const unclosedMd = "$$\nx = 1\n\nSome trailing text";
    const html = renderMarkdown(unclosedMd);
    expect(html).toContain("Some trailing text");
  });

  it("sanitizes dangerous javascript and data:text/html links while keeping safe images", () => {
    const maliciousHtml = renderMarkdown(
      '<a href="javascript:alert(1)">bad link</a> <a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">bad data link</a> <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY44YAAAAASUVORK5CYII=" alt="dot">',
    );
    expect(maliciousHtml).not.toContain("javascript:");
    expect(maliciousHtml).not.toContain("data:text/html");
    expect(maliciousHtml).toContain("data:image/png;base64");
  });

  it("strips style, form, input, button tags to prevent UI spoofing and phishing", () => {
    const html = renderMarkdown(
      '<style>body { display: none; }</style><form action="https://evil.com"><input type="text"><button type="submit">Click</button></form>',
    );
    expect(html).not.toContain("<style");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<button");
  });

  it("injects data-source-line attributes on block elements when sourceLines option is true", () => {
    const md =
      "# Title\n\nFirst paragraph\n\n## Subheading\n\n```js\nconst x = 1;\n```";
    const withLines = renderMarkdown(md, { sourceLines: true });
    expect(withLines).toContain('data-source-line="1"');
    expect(withLines).toContain('data-source-line="3"');
    expect(withLines).toContain('data-source-line="5"');
    expect(withLines).toContain('data-source-line="7"');

    const withoutLines = renderMarkdown(md, { sourceLines: false });
    expect(withoutLines).not.toContain("data-source-line");
  });

  it("escapes special characters and HTML inside container titles (v1.3.2 security)", () => {
    const html = renderMarkdown(
      "::: note-box [<script>alert('xss')</script>]\nInhalt\n:::",
    );
    expect(html).toContain("&lt;script&gt;alert('xss')&lt;/script&gt;");
    expect(html).not.toContain("<script>alert('xss')</script>");
  });

  it("handles nested brackets in inline directives correctly", () => {
    const html = renderMarkdown(
      "Hier ist ein :sig[Wichtiger Hinweis [mit Klammer]].",
    );
    expect(html).toContain(
      '<strong class="signalrot">Wichtiger Hinweis [mit Klammer]</strong>',
    );
  });

  it("prevents false-positive matches for time notations and code array accesses", () => {
    const html = renderMarkdown(
      "Treffen um 10:30[Uhr] oder Array-Zugriff foo:bar[0].",
    );
    expect(html).not.toContain('<span class="30">');
    expect(html).toContain("10:30[Uhr]");
    expect(html).toContain("foo:bar[0]");
  });

  it("renders Devanagari chevrons via token streaming with proper attributes and XSS escaping", () => {
    const html = renderMarkdown("Sanskrit: 《रामः & <script>x</script>सीता》");
    expect(html).toContain(
      '<span class="sanskrit-dev" translate="no" lang="sa">रामः</span>',
    );
    expect(html).toContain(
      '<span class="sanskrit-dev" translate="no" lang="sa">सीता</span>',
    );
    expect(html).toContain("&amp;");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("《");
    expect(html).not.toContain("》");
  });

  it("strips balanced non-Devanagari chevrons without sanskrit-dev styling or danda conversion", () => {
    for (const sample of [
      "Sanskrit: 《rāmaḥ & sītā》",
      "《Titel》",
      "⟪test⟫",
      "《rāmaḥ ||》",
      "《rāmaḥ》 ||",
      ":sig[《rāmaḥ》]",
      "《**Chandas**》",
      "《Gāyatrī\nMālinī》",
    ]) {
      const html = renderMarkdown(sample);
      expect(html).not.toContain('class="sanskrit-dev"');
      expect(html).not.toContain("॥");
      expect(html).not.toContain("《");
      expect(html).not.toContain("》");
      expect(html).not.toContain("⟪");
      expect(html).not.toContain("⟫");
    }
    expect(renderMarkdown("《rāmaḥ & sītā》")).toContain("rāmaḥ &amp; sītā");
    expect(renderMarkdown("⟪test⟫")).toContain("test");
    expect(renderMarkdown("《rāmaḥ ||》")).toContain("rāmaḥ ||");
    expect(renderMarkdown("《**Chandas**》")).toContain(
      "<strong>Chandas</strong>",
    );
    expect(renderMarkdown(":sig[《rāmaḥ》]")).toContain("rāmaḥ");
  });

  it("styles only Devanagari runs inside mixed Devanagari and Latin chevrons", () => {
    const html = renderMarkdown("《यह (Abha) है।》");
    expect(html).toContain(
      '<span class="sanskrit-dev" translate="no" lang="sa">यह</span> (Abha) <span class="sanskrit-dev" translate="no" lang="sa">है।</span>',
    );
    expect(html).not.toContain("《");
    expect(html).not.toContain("》");
  });

  it("renders multi-line Devanagari paragraphs (softbreak lines) without literal chevrons", () => {
    const md = [
      "《वह आभा बसु है। वह अठारह साल की है और कोलकाता में रहती है। उसके माता-पिता जी, कोलकाता में रहते हैं।",
      "आभा का एक बड़ा भाई है। उसका नाम रोहित है। वह शादीशुदा है और हिंगोली में रहता है।",
      "आभा यूनिवर्सिटी में हिंदी और अंग्रेज़ी सीखती है। वे बंगाली और हिंदी बोलते हैं।》",
    ].join("\n");

    const html = renderMarkdown(md);
    expect(html).not.toContain("《");
    expect(html).not.toContain("》");
    expect(html).toContain(
      '<span class="sanskrit-dev" translate="no" lang="sa">वह आभा बसु है। वह अठारह साल की है और कोलकाता में रहती है। उसके माता-पिता जी, कोलकाता में रहते हैं।</span>',
    );
    expect(html).toContain(
      '<span class="sanskrit-dev" translate="no" lang="sa">आभा का एक बड़ा भाई है। उसका नाम रोहित है। वह शादीशुदा है और हिंगोली में रहता है।</span>',
    );
    expect(html).toContain(
      '<span class="sanskrit-dev" translate="no" lang="sa">आभा यूनिवर्सिटी में हिंदी और अंग्रेज़ी सीखती है। वे बंगाली और हिंदी बोलते हैं।</span>',
    );
  });

  it("renders multi-line mixed chevrons with bold markup and danda conversion", () => {
    const html = renderMarkdown("《यह **आभा** (Abha) है।\nबोलती है ||》");
    expect(html).not.toContain("《");
    expect(html).not.toContain("》");
    expect(html).toContain(
      '<span class="sanskrit-dev" translate="no" lang="sa">यह</span> <strong><span class="sanskrit-dev" translate="no" lang="sa">आभा</span></strong>',
    );
    expect(html).toContain(" (Abha) ");
    expect(html).toContain(
      '<span class="sanskrit-dev" translate="no" lang="sa">है।</span>',
    );
    expect(html).toContain(
      '<span class="sanskrit-dev" translate="no" lang="sa">बोलती है ॥</span>',
    );
  });

  it("wraps multi-paragraph Devanagari chevrons per paragraph and strips balanced multi-paragraph Latin chevrons without sanskrit-dev", () => {
    const devaHtml = renderMarkdown("《यह आभा है।\n\nवह बोलती है।》");
    expect(devaHtml).not.toContain("《");
    expect(devaHtml).not.toContain("》");
    expect(devaHtml).toContain(
      '<p><span class="sanskrit-dev" translate="no" lang="sa">यह आभा है।</span></p>',
    );
    expect(devaHtml).toContain(
      '<p><span class="sanskrit-dev" translate="no" lang="sa">वह बोलती है।</span></p>',
    );

    const latinHtml = renderMarkdown("《Absatz 1\n\nAbsatz 2 ||》");
    expect(latinHtml).not.toContain('class="sanskrit-dev"');
    expect(latinHtml).not.toContain("《");
    expect(latinHtml).not.toContain("》");
    expect(latinHtml).not.toContain("॥");
    expect(latinHtml).toContain("<p>Absatz 1</p>");
    expect(latinHtml).toContain("<p>Absatz 2 ||</p>");
  });

  it("keeps unclosed chevrons literal and preserves inline code blocks", () => {
    const unclosedDevaHtml = renderMarkdown(
      "《यह आभा\n\nNächster Absatz ohne Klammer.",
    );
    expect(unclosedDevaHtml).toContain("《यह आभा");
    expect(unclosedDevaHtml).not.toContain('class="sanskrit-dev"');

    const unclosedLatinHtml = renderMarkdown(
      "《Absatz 1\n\nNächster Absatz ohne Klammer.",
    );
    expect(unclosedLatinHtml).toContain("《Absatz 1");
    expect(unclosedLatinHtml).not.toContain('class="sanskrit-dev"');

    const codeHtml = renderMarkdown("Code: `《धर्मः》` und `《Chandas》`");
    expect(codeHtml).toContain("<code>《धर्मः》</code>");
    expect(codeHtml).toContain("<code>《Chandas》</code>");
    expect(codeHtml).not.toContain('class="sanskrit-dev"');
  });

  it("renders info and info-box containers with proper custom-block classes", () => {
    const infoHtml = renderMarkdown("::: info\nWichtige Information\n:::");
    expect(infoHtml).toContain('class="info custom-block"');
    expect(infoHtml).toContain("Wichtige Information");

    const infoBoxHtml = renderMarkdown("::: info-box\nZusatznotiz\n:::");
    expect(infoBoxHtml).toContain('class="info-box info custom-block"');
    expect(infoBoxHtml).toContain("Zusatznotiz");

    const typst = convertMarkdownToTypst("::: info\nTypst Info\n:::");
    expect(typst).toContain(
      '#rect(width: 100%, fill: rgb("f0fdfa"), stroke: (left: 4pt + rgb("14b8a6"))',
    );
  });

  it("renders valid mermaid diagrams synchronously into SVG via Pele", () => {
    const markdown = "```mermaid\ngraph TD\n  A[Start] --> B[End]\n```";
    const html = renderMarkdown(markdown);
    expect(html).toContain('class="mermaid-diagram flex justify-center my-4"');
    expect(html).toContain("<svg");
    expect(html).toContain('class="pele pele-flowchart"');
    expect(html).toContain("Start");
    expect(html).toContain("End");
  });

  it("gracefully falls back to escaped error pre block on invalid mermaid syntax", () => {
    const markdown = "```mermaid\ninvalid syntax diagram ??\n```";
    const html = renderMarkdown(markdown);
    expect(html).toContain(
      'class="mermaid mermaid-error text-red-500 font-mono"',
    );
    expect(html).toContain("invalid syntax diagram ??");
  });
});
