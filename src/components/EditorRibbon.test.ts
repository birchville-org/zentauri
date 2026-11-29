import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import EditorRibbon from "./EditorRibbon.vue";

describe("EditorRibbon", () => {
  it("renders typography, headings, structure buttons, and transliteration", () => {
    const wrapper = mount(EditorRibbon);
    expect(wrapper.text()).toContain("H1");
    expect(wrapper.text()).toContain("H2");
    expect(wrapper.text()).toContain("H3");
    expect(wrapper.text()).toContain("B");
    expect(wrapper.text()).toContain("I");
    expect(wrapper.text()).toContain("S");
    expect(wrapper.text()).toContain("IAST");
    expect(wrapper.text()).toContain("HK");
    expect(wrapper.text()).toContain("देव");
  });

  it("emits insert-snippet when typography or heading button is clicked", async () => {
    const wrapper = mount(EditorRibbon);

    // Click H1
    const h1Btn = wrapper
      .findAll("button")
      .find((b) => b.text().trim() === "H1");
    expect(h1Btn).toBeDefined();
    await h1Btn?.trigger("click");

    expect(wrapper.emitted("insert-snippet")).toBeTruthy();
    expect(wrapper.emitted("insert-snippet")?.[0][0]).toEqual({
      label: "H1",
      before: "# ",
      after: "",
      desc: "Heading 1 (#)",
    });

    // Click Bold
    const boldBtn = wrapper
      .findAll("button")
      .find((b) => b.text().trim() === "B");
    expect(boldBtn).toBeDefined();
    await boldBtn?.trigger("click");

    expect(wrapper.emitted("insert-snippet")?.[1][0]).toEqual({
      label: "B",
      before: "**",
      after: "**",
      desc: "Bold (**) · ⌘B / Ctrl+B",
    });
  });

  it("renders exactly two history buttons (Undo & Redo/Repeat) with disabled/enabled states and emits events", async () => {
    // 1. Initially disabled when canUndo, canRedo, and canRepeat are false
    const wrapper = mount(EditorRibbon, {
      props: {
        canUndo: false,
        canRedo: false,
        canRepeat: false,
      },
    });

    const undoBtn = wrapper.find("button[aria-label='Rückgängig']");
    const redoBtn = wrapper.find("button[aria-label='Wiederholen']");

    // Exactly two history buttons exist
    expect(undoBtn.exists()).toBe(true);
    expect(redoBtn.exists()).toBe(true);
    expect((undoBtn.element as HTMLButtonElement).disabled).toBe(true);
    expect((redoBtn.element as HTMLButtonElement).disabled).toBe(true);
    expect(undoBtn.classes()).toContain("opacity-35");
    expect(redoBtn.classes()).toContain("opacity-35");

    // 2. Redo mode: when canRedo is true, forward button is active and emits redo
    await wrapper.setProps({ canUndo: true, canRedo: true, canRepeat: false });
    expect((undoBtn.element as HTMLButtonElement).disabled).toBe(false);
    expect((redoBtn.element as HTMLButtonElement).disabled).toBe(false);
    expect(undoBtn.classes()).toContain("cursor-pointer");
    expect(redoBtn.classes()).toContain("cursor-pointer");

    await undoBtn.trigger("click");
    expect(wrapper.emitted("undo")).toBeTruthy();

    await redoBtn.trigger("click");
    expect(wrapper.emitted("redo")).toBeTruthy();

    // 3. Repeat mode: when canRedo is false but canRepeat is true, forward button emits repeat-last-command
    await wrapper.setProps({ canUndo: true, canRedo: false, canRepeat: true });
    expect((redoBtn.element as HTMLButtonElement).disabled).toBe(false);
    await redoBtn.trigger("click");
    expect(wrapper.emitted("repeat-last-command")).toBeTruthy();
  });

  it("emits toggle-transliteration on transliteration buttons", async () => {
    const wrapper = mount(EditorRibbon);

    const iastBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("IAST"));
    expect(iastBtn).toBeDefined();
    await iastBtn?.trigger("click");

    expect(wrapper.emitted("toggle-transliteration")?.[0][0]).toBe("iast");

    const hkBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("HK"));
    expect(hkBtn).toBeDefined();
    await hkBtn?.trigger("click");

    expect(wrapper.emitted("toggle-transliteration")?.[1][0]).toBe("hk");
  });

  it("opens the compact Syntax Catalog popover, filters items, and supports click and Enter/Escape", async () => {
    const wrapper = mount(EditorRibbon);
    const trigger = wrapper.find("button[aria-label='Syntax Catalog']");
    expect(trigger.exists()).toBe(true);
    expect(trigger.attributes("aria-expanded")).toBe("false");
    expect(
      wrapper.find("input[aria-label='Filter syntax catalog']").exists(),
    ).toBe(false);

    // 1. Open popover and filter for "grammar"
    await trigger.trigger("click");
    expect(trigger.attributes("aria-expanded")).toBe("true");
    const filterInput = wrapper.find(
      "input[aria-label='Filter syntax catalog']",
    );
    expect(filterInput.exists()).toBe(true);

    await filterInput.setValue("grammar");
    const options = wrapper.findAll("button[role='option']");
    expect(options.length).toBeGreaterThan(0);
    expect(options[0].text().toLowerCase()).toContain("grammar");

    // 2. Click filtered option -> emits insert-snippet and closes popover
    await options[0].trigger("click");
    expect(wrapper.emitted("insert-snippet")).toBeTruthy();
    expect(
      wrapper.find("input[aria-label='Filter syntax catalog']").exists(),
    ).toBe(false);

    // 3. Re-open, filter, press Enter -> inserts first item and closes
    await trigger.trigger("click");
    const filterInput2 = wrapper.find(
      "input[aria-label='Filter syntax catalog']",
    );
    await filterInput2.setValue("mermaid");
    await filterInput2.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("insert-snippet")?.length).toBe(2);
    expect(
      wrapper.find("input[aria-label='Filter syntax catalog']").exists(),
    ).toBe(false);

    // 4. ArrowDown / ArrowUp scrolls active option into view and Esc closes
    await trigger.trigger("click");
    const filterInput3 = wrapper.find(
      "input[aria-label='Filter syntax catalog']",
    );
    const optionsList = wrapper.findAll("button[role='option']");
    const scrollMock = vi.fn();
    for (const opt of optionsList) {
      opt.element.scrollIntoView = scrollMock;
    }

    await filterInput3.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(scrollMock).toHaveBeenCalledWith({ block: "nearest" });
    expect(optionsList[1].attributes("aria-selected")).toBe("true");

    await filterInput3.trigger("keydown", { key: "Escape" });
    expect(wrapper.emitted("insert-snippet")?.length).toBe(2);
    expect(
      wrapper.find("input[aria-label='Filter syntax catalog']").exists(),
    ).toBe(false);
  });

  it("emits box snippet with [] by default", async () => {
    const wrapper = mount(EditorRibbon);
    const grammarBtn = wrapper
      .findAll("button")
      .find((b) => b.text().trim() === "Grammar");
    expect(grammarBtn).toBeDefined();
    await grammarBtn?.trigger("click");

    expect(wrapper.emitted("insert-snippet")).toBeTruthy();
    const emitted = wrapper.emitted("insert-snippet")?.at(-1)?.[0];
    expect(emitted).toEqual({
      label: "Grammar",
      before: "\n::: grammar-box []\n",
      after: "\n:::",
      desc: "Grammar Box (::: grammar-box [])",
    });
  });
});
