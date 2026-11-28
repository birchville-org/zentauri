import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import HelpSystem from "./HelpSystem.vue";

describe("HelpSystem Demo Chapters", () => {
  it("lists KaTeX and Mermaid demo chapters and allows copying or opening as a tab", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    const wrapper = mount(HelpSystem, {
      props: {
        isOpen: true,
      },
    });

    const katexBtn = wrapper
      .findAll("nav button")
      .find((b) => b.text().includes("Demo: KaTeX Math"));
    const mermaidBtn = wrapper
      .findAll("nav button")
      .find((b) => b.text().includes("Demo: Mermaid Diagrams"));

    expect(katexBtn).toBeDefined();
    expect(mermaidBtn).toBeDefined();

    // Select KaTeX demo
    await katexBtn?.trigger("click");
    expect(wrapper.text()).toContain("katex-demo.md");

    const copyBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Copy Source"));
    expect(copyBtn).toBeDefined();
    await copyBtn?.trigger("click");
    expect(writeTextMock).toHaveBeenCalledWith(
      expect.stringContaining("# KaTeX-Beispiele"),
    );

    // Select Mermaid demo and open as tab
    await mermaidBtn?.trigger("click");
    expect(wrapper.text()).toContain("mermaid-demo.md");

    const openTabBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Open as Tab"));
    expect(openTabBtn).toBeDefined();
    await openTabBtn?.trigger("click");

    const emittedOpenDemo = wrapper.emitted("open-demo");
    expect(emittedOpenDemo).toBeTruthy();
    expect(emittedOpenDemo?.[0]?.[0]).toMatchObject({
      title: "mermaid-demo.md",
      content: expect.stringContaining("quadrantChart"),
    });
    expect(wrapper.emitted("close")).toBeTruthy();
  });
});
