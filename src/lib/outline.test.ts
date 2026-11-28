import { describe, expect, it } from "vitest";
import { extractMarkdownOutline } from "./outline";

describe("extractMarkdownOutline", () => {
  it("extracts ATX headings with 1-based line numbers", () => {
    const md = [
      "# Lektion 1",
      "Text",
      "## Grammatik ###",
      "### Sandhi Regeln",
      "#### Unterpunkt",
    ].join("\n");

    expect(extractMarkdownOutline(md)).toEqual([
      { level: 1, text: "Lektion 1", line: 1 },
      { level: 2, text: "Grammatik", line: 3 },
      { level: 3, text: "Sandhi Regeln", line: 4 },
      { level: 4, text: "Unterpunkt", line: 5 },
    ]);
  });

  it("ignores YAML frontmatter and fenced code blocks", () => {
    const md = [
      "---",
      "title: # Not a heading",
      "---",
      "# Real Heading",
      "```markdown",
      "# Fake Heading Inside Code",
      "```",
      "~~~",
      "## Fake Heading Inside Tilde",
      "~~~",
      "## Second Real Heading",
    ].join("\n");

    expect(extractMarkdownOutline(md)).toEqual([
      { level: 1, text: "Real Heading", line: 4 },
      { level: 2, text: "Second Real Heading", line: 11 },
    ]);
  });

  it("strips inline markdown links and backticks in heading text", () => {
    const md = "## See [Section 2](./sec2.md) and `vidyut`";
    expect(extractMarkdownOutline(md)).toEqual([
      { level: 2, text: "See Section 2 and vidyut", line: 1 },
    ]);
  });

  it("keeps outer 4-backtick fence open across inner 3-backtick fences", () => {
    const md = [
      "````markdown",
      "```",
      "# Inner Code Heading",
      "```",
      "# Still Inside Outer Fence",
      "````",
      "# Outside Fence",
    ].join("\n");

    expect(extractMarkdownOutline(md)).toEqual([
      { level: 1, text: "Outside Fence", line: 7 },
    ]);
  });
});
