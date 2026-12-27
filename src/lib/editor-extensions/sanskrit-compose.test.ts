import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import {
  SANSKRIT_COMPOSE_MAP,
  sanskritComposeExtension,
} from "./sanskrit-compose";

function triggerInput(
  view: EditorView,
  from: number,
  to: number,
  text: string,
): boolean {
  for (const handler of view.state.facet(EditorView.inputHandler)) {
    if (handler(view, from, to, text)) return true;
  }
  return false;
}

describe("Sanskrit Compose Key Extension", () => {
  it("defines standard scholarly transliteration shortcuts", () => {
    expect(SANSKRIT_COMPOSE_MAP[".r"]).toBe("ṛ");
    expect(SANSKRIT_COMPOSE_MAP[".R"]).toBe("Ṛ");
    expect(SANSKRIT_COMPOSE_MAP["-a"]).toBe("ā");
    expect(SANSKRIT_COMPOSE_MAP["-A"]).toBe("Ā");
    expect(SANSKRIT_COMPOSE_MAP["-i"]).toBe("ī");
    expect(SANSKRIT_COMPOSE_MAP["-u"]).toBe("ū");
    expect(SANSKRIT_COMPOSE_MAP["~n"]).toBe("ñ");
    expect(SANSKRIT_COMPOSE_MAP["'s"]).toBe("ś");
    expect(SANSKRIT_COMPOSE_MAP[".s"]).toBe("ṣ");
    expect(SANSKRIT_COMPOSE_MAP[".m"]).toBe("ṃ");
    expect(SANSKRIT_COMPOSE_MAP[".h"]).toBe("ḥ");
    expect(SANSKRIT_COMPOSE_MAP[".t"]).toBe("ṭ");
    expect(SANSKRIT_COMPOSE_MAP[".d"]).toBe("ḍ");
    expect(SANSKRIT_COMPOSE_MAP[".n"]).toBe("ṇ");
  });

  it("replaces .r with ṛ via inputHandler", () => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);

    const state = EditorState.create({
      doc: "k.",
      extensions: [sanskritComposeExtension()],
    });
    const view = new EditorView({ state, parent });

    const handled = triggerInput(view, 2, 2, "r");
    expect(handled).toBe(true);
    expect(view.state.doc.toString()).toBe("kṛ");
    expect(view.state.selection.main.head).toBe(2);

    view.destroy();
    parent.remove();
  });

  it("replaces -a with ā via inputHandler", () => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);

    const state = EditorState.create({
      doc: "r-",
      extensions: [sanskritComposeExtension()],
    });
    const view = new EditorView({ state, parent });

    const handled = triggerInput(view, 2, 2, "a");
    expect(handled).toBe(true);
    expect(view.state.doc.toString()).toBe("rā");

    view.destroy();
    parent.remove();
  });

  it("does not interfere when no compose pattern matches", () => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);

    const state = EditorState.create({
      doc: "ab",
      extensions: [sanskritComposeExtension()],
    });
    const view = new EditorView({ state, parent });

    const handled = triggerInput(view, 2, 2, "c");
    expect(handled).toBe(false);
    expect(view.state.doc.toString()).toBe("ab");

    view.destroy();
    parent.remove();
  });

  it("does not trigger at the beginning of document (from === 0)", () => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);

    const state = EditorState.create({
      doc: "",
      extensions: [sanskritComposeExtension()],
    });
    const view = new EditorView({ state, parent });

    const handled = triggerInput(view, 0, 0, "r");
    expect(handled).toBe(false);

    view.destroy();
    parent.remove();
  });

  it("supports Hindi compose sequences (^n, ~a, ā~, .g, ,r) via inputHandler", () => {
    expect(SANSKRIT_COMPOSE_MAP["^n"]).toBe("ṅ");
    expect(SANSKRIT_COMPOSE_MAP["~a"]).toBe("ã");
    expect(SANSKRIT_COMPOSE_MAP["ā~"]).toBe("ā\u0303");
    expect(SANSKRIT_COMPOSE_MAP[".g"]).toBe("ġ");
    expect(SANSKRIT_COMPOSE_MAP[",r"]).toBe("r\u0325");

    const parent = document.createElement("div");
    document.body.appendChild(parent);

    const state = EditorState.create({
      doc: "hū",
      extensions: [sanskritComposeExtension()],
    });
    const view = new EditorView({ state, parent });

    const handled = triggerInput(view, 2, 2, "~");
    expect(handled).toBe(true);
    expect(view.state.doc.toString()).toBe("hū\u0303");

    view.destroy();
    parent.remove();
  });

  it("suppresses compose sequences inside footnotes, KaTeX math, strikethrough, and code", () => {
    const scenarios: Array<{ doc: string; text: string }> = [
      { doc: "Text [^", text: "n" }, // Footnote [^n]
      { doc: "$x^", text: "n" }, // Inline math $x^n$
      { doc: "$$\nx^", text: "n" }, // Display math block
      { doc: "~~", text: "a" }, // GFM strikethrough ~~a~~
      { doc: "`k.", text: "r" }, // Inline code `k.r`
      { doc: "```ts\nx^", text: "n" }, // Fenced code block
    ];

    for (const { doc, text } of scenarios) {
      const parent = document.createElement("div");
      document.body.appendChild(parent);
      const view = new EditorView({
        state: EditorState.create({
          doc,
          extensions: [sanskritComposeExtension()],
        }),
        parent,
      });

      const handled = triggerInput(view, doc.length, doc.length, text);
      expect(handled, `Expected suppression for '${doc}' + '${text}'`).toBe(
        false,
      );

      view.destroy();
      parent.remove();
    }
  });

  it("suppresses compose sequences in URLs, Markdown links, file paths, HTML tags, and --/..", () => {
    const scenarios: Array<{ doc: string; text: string }> = [
      { doc: "https://example.com/index.", text: "h" },
      { doc: "www.birchville.ch/foo-", text: "a" },
      { doc: "[README](README.", text: "m" },
      { doc: "[Guide](./guide-", text: "a" },
      { doc: "./README.", text: "m" },
      { doc: "/Users/test/file.", text: "h" },
      { doc: "../lib.", text: "r" },
      { doc: '<a href="index.', text: "h" },
      { doc: "<div data-", text: "a" },
      { doc: "--", text: "a" },
      { doc: "..", text: "r" },
    ];

    for (const { doc, text } of scenarios) {
      const parent = document.createElement("div");
      document.body.appendChild(parent);
      const view = new EditorView({
        state: EditorState.create({
          doc,
          extensions: [sanskritComposeExtension()],
        }),
        parent,
      });

      const handled = triggerInput(view, doc.length, doc.length, text);
      expect(handled, `Expected suppression for '${doc}' + '${text}'`).toBe(
        false,
      );

      view.destroy();
      parent.remove();
    }
  });

  it("continues composing normal Sanskrit and Hindi words in prose", () => {
    const scenarios: Array<{ doc: string; text: string; expected: string }> = [
      { doc: "k.", text: "r", expected: "kṛ" },
      { doc: " -", text: "a", expected: " ā" },
      { doc: "dharma/k.", text: "r", expected: "dharma/kṛ" },
      { doc: "K.R.S.", text: "N", expected: "K.R.SṆ" },
    ];

    for (const { doc, text, expected } of scenarios) {
      const parent = document.createElement("div");
      document.body.appendChild(parent);
      const view = new EditorView({
        state: EditorState.create({
          doc,
          extensions: [sanskritComposeExtension()],
        }),
        parent,
      });

      const handled = triggerInput(view, doc.length, doc.length, text);
      expect(handled).toBe(true);
      expect(view.state.doc.toString()).toBe(expected);

      view.destroy();
      parent.remove();
    }
  });
});
