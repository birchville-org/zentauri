import { describe, expect, it } from "vitest";
import { convertMarkdownToTypst, latexToTypstMath } from "./typstConverter";

describe("typstConverter math handling", () => {
  describe("latexToTypstMath", () => {
    it("auto-quotes currency and unknown multi-letter identifiers", () => {
      expect(latexToTypstMath("100 USD")).toBe('100 "USD"');
      expect(latexToTypstMath("USD")).toBe('"USD"');
      expect(latexToTypstMath("50 EUR")).toBe('50 "EUR"');
      expect(latexToTypstMath("Total = 100")).toBe('"Total" = 100');
    });

    it("converts \\text, \\mathrm, \\operatorname and other text macros to quotes", () => {
      expect(latexToTypstMath("\\text{USD}")).toBe('"USD"');
      expect(latexToTypstMath("\\mathrm{USD}")).toBe('"USD"');
      expect(latexToTypstMath("\\operatorname{Price}")).toBe('"Price"');
      expect(latexToTypstMath("\\mbox{kg}")).toBe('"kg"');
    });

    it("preserves single-letter math variables without quotes", () => {
      expect(latexToTypstMath("x + y = z")).toBe("x + y = z");
      expect(latexToTypstMath("a^2 + b^2 = c^2")).toBe("a^2 + b^2 = c^2");
    });

    it("preserves Typst math builtins such as functions, Greek letters, and symbols", () => {
      expect(latexToTypstMath("\\sin(x) + \\cos(y) = \\alpha")).toBe(
        "sin(x) + cos(y) = alpha",
      );
      expect(latexToTypstMath("\\sum_{i=1}^n i = \\frac{n(n+1)}{2}")).toBe(
        " sum _(i=1)^n i = (n(n+1))/(2)",
      );
      expect(latexToTypstMath("\\sqrt{x^2 + y^2}")).toBe("sqrt(x^2 + y^2)");
    });

    it("cleans up \\left and \\right delimiters", () => {
      expect(latexToTypstMath("\\left( \\frac{a}{b} \\right)")).toBe(
        "( (a)/(b) )",
      );
      expect(latexToTypstMath("\\left[ x \\right]")).toBe("[ x ]");
    });

    it("handles subscript with multi-letter identifiers or text", () => {
      expect(latexToTypstMath("T_{USD} = 10")).toBe('T_("USD") = 10');
      expect(latexToTypstMath("x_{\\text{max}} = 5")).toBe('x_("max") = 5');
    });

    it("handles fractions containing text macros and roots", () => {
      expect(latexToTypstMath("\\frac{\\mathrm{USD}}{100}")).toBe(
        '("USD")/(100)',
      );
      expect(latexToTypstMath("\\frac{\\sqrt{x}}{2}")).toBe("(sqrt(x))/(2)");
    });
  });

  describe("convertMarkdownToTypst", () => {
    it("correctly converts inline and block math containing USD and other units", () => {
      const md =
        "Der Preis beträgt $100 USD$ oder $Total = 50 EUR$.\n\n$$ \\mathrm{USD} = 1.05 \\text{ CHF} $$\n";
      const typst = convertMarkdownToTypst(md);

      expect(typst).toContain('$100 "USD"$');
      expect(typst).toContain('$"Total" = 50 "EUR"$');
      expect(typst).toContain('$ "USD" = 1.05 " CHF" $');
    });

    it("converts standard LaTeX equations into valid Typst math syntax", () => {
      const md = "$$ e^{i \\pi} + 1 = 0 $$\n";
      const typst = convertMarkdownToTypst(md);

      expect(typst).toContain("$ e^(i pi) + 1 = 0 $");
    });

    it("converts :br and :indent to Typst linebreaks and horizontal space inside tables (v1.4.2)", () => {
      const md =
        "| Spalte A | Spalte B |\n|---|---|\n| Wort:br5 P | Vor Vokal:br(schwach) :indent Einrückung |\n";
      const typst = convertMarkdownToTypst(md);
      expect(typst).toContain("Wort\\\n5 P");
      expect(typst).toContain("Vor Vokal\\\n(schwach)");
      expect(typst).toContain("#h(1em) Einrückung");
    });

    it("leaves :br and :indent untouched outside of tables and respects identifier boundaries in tables", () => {
      // Outside tables: must remain unchanged
      const paraMd = "Wort:br5 P und Vor Vokal:br(schwach) :indent Text";
      const paraTypst = convertMarkdownToTypst(paraMd);
      expect(paraTypst).not.toContain("\\\n");
      expect(paraTypst).not.toContain("#h(1em)");
      expect(paraTypst).toContain(
        "Wort:br5 P und Vor Vokal:br(schwach) :indent Text",
      );

      // In tables: :breakfast, :br_var or ::br must not trigger linebreaks
      const boundaryTableMd =
        "| Col 1 | Col 2 | Col 3 |\n|---|---|---|\n| :breakfast | :br_var | ::br |\n";
      const boundaryTypst = convertMarkdownToTypst(boundaryTableMd);
      expect(boundaryTypst).not.toContain("\\\n");
      expect(boundaryTypst).toContain(":breakfast");
      expect(boundaryTypst).toContain(":br\\_var");
      expect(boundaryTypst).toContain("::br");
    });

    it("renders Devanagari-only single-line, multi-line, and multi-paragraph chevrons and ignores non-Devanagari", () => {
      const multilineTypst = convertMarkdownToTypst(
        "《यह आभा है।\nवह बोलती है।》",
      );
      expect(multilineTypst).not.toContain("《");
      expect(multilineTypst).not.toContain("》");
      expect(multilineTypst).toContain(
        '#text(font: ("Noto Serif Devanagari", "Kohinoor Devanagari", "Noto Sans Devanagari", "Devanagari MT"), fill: rgb("#b22222"))[',
      );
      expect(multilineTypst).toContain("यह आभा है।");
      expect(multilineTypst).toContain("वह बोलती है।");

      const multiParaTypst = convertMarkdownToTypst(
        "《यह आभा है।\n\nवह बोलती है।》",
      );
      expect(multiParaTypst).not.toContain("《");
      expect(multiParaTypst).not.toContain("》");
      expect(multiParaTypst).toContain("यह आभा है।");
      expect(multiParaTypst).toContain("वह बोलती है।");

      const nonDevaTypst = convertMarkdownToTypst(
        "Latein: 《rāmaḥ》 und 《rāmaḥ ||》 sowie 《**Chandas**》",
      );
      expect(nonDevaTypst).not.toContain("《");
      expect(nonDevaTypst).not.toContain("》");
      expect(nonDevaTypst).toContain(
        "Latein: rāmaḥ und rāmaḥ || sowie *Chandas*",
      );
      expect(nonDevaTypst).not.toContain('fill: rgb("#b22222")');
      expect(nonDevaTypst).not.toContain("॥");

      const nonDevaMultiParaTypst = convertMarkdownToTypst(
        "《Absatz 1\n\nAbsatz 2》",
      );
      expect(nonDevaMultiParaTypst).not.toContain("《");
      expect(nonDevaMultiParaTypst).not.toContain("》");
      expect(nonDevaMultiParaTypst).toContain("Absatz 1\n\nAbsatz 2");
      expect(nonDevaMultiParaTypst).not.toContain('fill: rgb("#b22222")');

      const sigWithIastTypst = convertMarkdownToTypst(
        ":sig[《Gāyatrī》] und :mark[《धर्म》]",
      );
      expect(sigWithIastTypst).toContain(
        '#text(fill: rgb("#ff0000"), weight: "bold")[Gāyatrī]',
      );
      expect(sigWithIastTypst).toContain(
        '#highlight(fill: yellow)[#text(font: ("Noto Serif Devanagari", "Kohinoor Devanagari", "Noto Sans Devanagari", "Devanagari MT"), fill: rgb("#b22222"))[धर्म]]',
      );
      expect(sigWithIastTypst).not.toContain("《");
      expect(sigWithIastTypst).not.toContain("》");

      const mixedTypst = convertMarkdownToTypst("《यह (Abha) है।》");
      expect(mixedTypst).not.toContain("《");
      expect(mixedTypst).toContain(
        '#text(font: ("Noto Serif Devanagari", "Kohinoor Devanagari", "Noto Sans Devanagari", "Devanagari MT"), fill: rgb("#b22222"))[यह]',
      );
      expect(mixedTypst).toContain(" (Abha) ");
      expect(mixedTypst).toContain(
        '#text(font: ("Noto Serif Devanagari", "Kohinoor Devanagari", "Noto Sans Devanagari", "Devanagari MT"), fill: rgb("#b22222"))[है।]',
      );

      expect(convertMarkdownToTypst("《राम》 ||")).toContain("राम ॥]");
      expect(convertMarkdownToTypst("《राम ||》")).toContain("राम ॥]");
      expect(convertMarkdownToTypst("《राम》|")).toContain("राम।]");
    });

    it("renders language scope containers (de, sa, hi, iast) neutrally as Typst blocks without rect borders", () => {
      const typst = convertMarkdownToTypst("::: de\nDeutscher Kommentar\n:::");
      expect(typst).toContain("#block(");
      expect(typst).toContain("Deutscher Kommentar");
      expect(typst).not.toContain("#rect(");
    });
  });
});
