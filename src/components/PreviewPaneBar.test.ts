import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import PreviewPaneBar from "./PreviewPaneBar.vue";

describe("PreviewPaneBar", () => {
  it("renders HTML and Script Mirror mode buttons and emits update:mode", async () => {
    const wrapper = mount(PreviewPaneBar, {
      props: {
        mode: "html",
        direction: "auto",
        resolvedDirection: "deva-to-iast",
        scope: "document",
        isSwapped: false,
      },
    });

    expect(
      wrapper.find('[data-testid="pane-mode-html"]').attributes("aria-pressed"),
    ).toBe("true");
    expect(
      wrapper
        .find('[data-testid="pane-mode-script"]')
        .attributes("aria-pressed"),
    ).toBe("false");
    expect(
      wrapper.find('[data-testid="mirror-direction-select"]').exists(),
    ).toBe(false);
    expect(wrapper.find('[data-testid="mirror-copy-btn"]').exists()).toBe(
      false,
    );

    await wrapper.find('[data-testid="pane-mode-script"]').trigger("click");
    expect(wrapper.emitted("update:mode")?.[0]).toEqual(["script"]);
  });

  it("shows direction, language, scope, and copy controls in script mode and reflects resolved Auto values", async () => {
    const wrapper = mount(PreviewPaneBar, {
      props: {
        mode: "script",
        direction: "auto",
        resolvedDirection: "iast-to-deva",
        language: "auto",
        resolvedLanguage: "hi",
        scope: "document",
        isSwapped: true,
        copied: true,
      },
    });

    const langSelect = wrapper.find('[data-testid="mirror-language-select"]');
    expect(langSelect.exists()).toBe(true);
    expect(langSelect.find('option[value="auto"]').text()).toBe("Auto (Hindi)");
    await langSelect.setValue("sa");
    expect(wrapper.emitted("update:language")?.[0]).toEqual(["sa"]);

    const select = wrapper.find('[data-testid="mirror-direction-select"]');
    expect(select.exists()).toBe(true);
    expect(select.find('option[value="auto"]').text()).toBe(
      "Auto (IAST → Deva)",
    );

    await select.setValue("deva-to-iast");
    expect(wrapper.emitted("update:direction")?.[0]).toEqual(["deva-to-iast"]);

    await wrapper.find('[data-testid="mirror-scope-marked"]').trigger("click");
    expect(wrapper.emitted("update:scope")?.[0]).toEqual(["marked"]);

    const copyBtn = wrapper.find('[data-testid="mirror-copy-btn"]');
    expect(copyBtn.exists()).toBe(true);
    expect(copyBtn.text()).toContain("Kopiert");
    await copyBtn.trigger("click");
    expect(wrapper.emitted("copy")).toBeTruthy();

    // 《...》 / Blöcke must appear before Dokument in the scope group
    const scopeBtns = wrapper
      .find('[aria-label="Mischtext-Bereich"]')
      .findAll("button");
    expect(scopeBtns.map((b) => b.attributes("data-testid"))).toEqual([
      "mirror-scope-marked",
      "mirror-scope-document",
    ]);

    // Toolbar landmark and live copy announcement region are present
    expect(wrapper.find('[role="toolbar"]').exists()).toBe(true);
    expect(wrapper.find('[role="status"]').text()).toContain(
      "Konvertierter Text in die Zwischenablage kopiert",
    );
  });

  it("emits swap event when clicking the swap button", async () => {
    const wrapper = mount(PreviewPaneBar, {
      props: {
        mode: "html",
        direction: "auto",
        resolvedDirection: "deva-to-iast",
        scope: "document",
        isSwapped: false,
      },
    });

    const swapBtn = wrapper.find('[data-testid="pane-swap-btn"]');
    expect(swapBtn.attributes("aria-pressed")).toBe("false");
    await swapBtn.trigger("click");
    expect(wrapper.emitted("swap")).toBeTruthy();
  });
});
