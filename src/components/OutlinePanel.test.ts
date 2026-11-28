import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import OutlinePanel from "./OutlinePanel.vue";

describe("OutlinePanel", () => {
  it("renders headings and emits jump-to-line on click", async () => {
    const wrapper = mount(OutlinePanel, {
      props: {
        fileContent: "# Chapter 1\nBody\n## Subsection A\n",
      },
    });

    const buttons = wrapper.findAll("button");
    expect(buttons).toHaveLength(2);
    expect(buttons[0].text()).toContain("Chapter 1");
    expect(buttons[1].text()).toContain("Subsection A");

    await buttons[1].trigger("click");
    expect(wrapper.emitted("jump-to-line")?.[0]).toEqual([3]);
  });

  it("renders empty state when no headings exist", () => {
    const wrapper = mount(OutlinePanel, {
      props: {
        fileContent: "Plain paragraph without headings.",
      },
    });

    expect(wrapper.text()).toContain("Keine Überschriften");
    expect(wrapper.findAll("button")).toHaveLength(0);
  });
});
