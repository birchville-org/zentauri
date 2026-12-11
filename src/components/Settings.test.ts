import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Settings from "./Settings.vue";

const mockOpenReleasePage = vi.fn();

vi.mock("../lib/updater", () => ({
  openReleasePage: (...args: unknown[]) => mockOpenReleasePage(...args),
  GITHUB_RELEASES_URL:
    "https://github.com/birchville-org/zentauri/releases/latest",
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: vi.fn().mockResolvedValue("1.1.23"),
}));

describe("Settings Component - Tolaria 2-Column Layout & Persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.classList.remove("dark");
  });

  it("renders 2-column settings modal with sidebar navigation and footer shortcut hint when isOpen is true", () => {
    const wrapper = mount(Settings, {
      props: { isOpen: true },
    });
    expect(wrapper.find("[role='dialog']").exists()).toBe(true);
    expect(wrapper.find("h2").text()).toBe("Settings");

    const nav = wrapper.find("nav[aria-label='Settings sections']");
    expect(nav.exists()).toBe(true);
    for (const label of [
      "Appearance",
      "Editor",
      "Input & Philology",
      "Export & Print",
      "Updates & About",
    ]) {
      expect(nav.text()).toContain(label);
    }

    expect(wrapper.text()).toContain("Check for Updates");
    expect(wrapper.text()).toContain("to open settings");
  });

  it("emits check-updates event when Check for Updates button is clicked", async () => {
    const wrapper = mount(Settings, {
      props: { isOpen: true },
    });

    const checkBtnEl = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Check for Updates..."));
    expect(checkBtnEl).toBeDefined();

    await checkBtnEl!.trigger("click");
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted("check-updates")).toBeTruthy();
    expect(wrapper.emitted("check-updates")?.length).toBe(1);
  });

  it("triggers manual download page when Downloads link is clicked", async () => {
    const wrapper = mount(Settings, {
      props: { isOpen: true },
    });

    const manualBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Downloads ↗"));
    expect(manualBtn).toBeDefined();

    await manualBtn!.trigger("click");
    expect(mockOpenReleasePage).toHaveBeenCalledWith(
      "https://github.com/birchville-org/zentauri/releases/latest",
    );
  });

  it("live-previews Payer-Day and Payer-Night themes immediately and persists them on Save", async () => {
    const wrapper = mount(Settings, {
      props: { isOpen: true },
    });

    const themeSelect = wrapper.find<HTMLSelectElement>("select#theme");
    expect(themeSelect.exists()).toBe(true);

    const options = themeSelect
      .findAll("option")
      .map((opt) => opt.attributes("value"));
    expect(options).toContain("payer-day");
    expect(options).toContain("payer-night");

    await themeSelect.setValue("payer-day");
    expect(document.documentElement.getAttribute("data-theme")).toBe(
      "payer-day",
    );
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("zentauri-settings")).toBeNull();

    await themeSelect.setValue("payer-night");
    expect(document.documentElement.getAttribute("data-theme")).toBe(
      "payer-night",
    );
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    const saveBtn = wrapper
      .findAll("button")
      .find((b) => b.text().trim() === "Save");
    expect(saveBtn).toBeDefined();
    await saveBtn!.trigger("click");

    const saved = JSON.parse(localStorage.getItem("zentauri-settings") || "{}");
    expect(saved.theme).toBe("payer-night");
    expect(wrapper.emitted("close")?.length).toBe(1);
  });

  it("reverts unsaved theme and toggle changes when clicking Cancel", async () => {
    localStorage.setItem(
      "zentauri-settings",
      JSON.stringify({ theme: "payer-day", lineWrapping: true }),
    );
    const wrapper = mount(Settings, {
      props: { isOpen: true },
    });

    expect(document.documentElement.getAttribute("data-theme")).toBe(
      "payer-day",
    );

    const themeSelect = wrapper.find<HTMLSelectElement>("select#theme");
    await themeSelect.setValue("payer-night");
    expect(document.documentElement.getAttribute("data-theme")).toBe(
      "payer-night",
    );

    const lineWrapSwitch = wrapper.find("button[aria-label='Line Wrapping']");
    await lineWrapSwitch.trigger("click");
    expect(lineWrapSwitch.attributes("aria-checked")).toBe("false");

    const cancelBtn = wrapper
      .findAll("button")
      .find((b) => b.text().trim() === "Cancel");
    expect(cancelBtn).toBeDefined();
    await cancelBtn!.trigger("click");

    expect(wrapper.emitted("close")?.length).toBe(1);
    expect(document.documentElement.getAttribute("data-theme")).toBe(
      "payer-day",
    );
    const stored = JSON.parse(
      localStorage.getItem("zentauri-settings") || "{}",
    );
    expect(stored.theme).toBe("payer-day");
    expect(stored.lineWrapping).toBe(true);
  });

  it("persists and emits lineWrapping setting on Save", async () => {
    const wrapper = mount(Settings, {
      props: { isOpen: true },
    });

    const lineWrapSwitch = wrapper.find("button[aria-label='Line Wrapping']");
    expect(lineWrapSwitch.exists()).toBe(true);
    expect(lineWrapSwitch.attributes("aria-checked")).toBe("true");

    await lineWrapSwitch.trigger("click");
    expect(lineWrapSwitch.attributes("aria-checked")).toBe("false");
    expect(localStorage.getItem("zentauri-settings")).toBeNull();

    const saveBtn = wrapper
      .findAll("button")
      .find((b) => b.text().trim() === "Save");
    await saveBtn!.trigger("click");

    expect(wrapper.emitted("update")).toBeTruthy();
    const lastUpdate = wrapper.emitted("update")!.pop()![0] as Record<
      string,
      unknown
    >;
    expect(lastUpdate.lineWrapping).toBe(false);

    const saved = JSON.parse(localStorage.getItem("zentauri-settings") || "{}");
    expect(saved.lineWrapping).toBe(false);
  });

  it("persists and emits sanskritCompose setting on Save", async () => {
    const wrapper = mount(Settings, {
      props: { isOpen: true },
    });

    const composeSwitch = wrapper.find(
      "button[aria-label='Sanskrit Compose-Keys']",
    );
    expect(composeSwitch.exists()).toBe(true);
    expect(composeSwitch.attributes("aria-checked")).toBe("true");

    await composeSwitch.trigger("click");
    expect(composeSwitch.attributes("aria-checked")).toBe("false");

    const saveBtn = wrapper
      .findAll("button")
      .find((b) => b.text().trim() === "Save");
    await saveBtn!.trigger("click");

    expect(wrapper.emitted("update")).toBeTruthy();
    const lastUpdate = wrapper.emitted("update")!.pop()![0] as Record<
      string,
      unknown
    >;
    expect(lastUpdate.sanskritCompose).toBe(false);

    const saved = JSON.parse(localStorage.getItem("zentauri-settings") || "{}");
    expect(saved.sanskritCompose).toBe(false);
  });

  it("updates active sidebar navigation state when clicking a section button", async () => {
    const wrapper = mount(Settings, {
      props: { isOpen: true },
    });

    const nav = wrapper.find("nav[aria-label='Settings sections']");
    const exportBtn = nav
      .findAll("button")
      .find((b) => b.text().includes("Export & Print"));
    expect(exportBtn).toBeDefined();

    await exportBtn!.trigger("click");
    expect(exportBtn!.attributes("aria-current")).toBe("true");
  });

  it("positions scroll container relatively and updates active section on scroll", async () => {
    const wrapper = mount(Settings, {
      props: { isOpen: true },
    });

    const sections = wrapper.findAll("[data-settings-section]");
    const offsets = [0, 160, 320, 480, 620];
    sections.forEach((sec, idx) => {
      Object.defineProperty(sec.element, "offsetTop", {
        value: offsets[idx],
        configurable: true,
      });
    });

    const scrollContainer = sections[0].element.parentElement as HTMLElement;
    expect(scrollContainer.classList.contains("relative")).toBe(true);

    Object.defineProperty(scrollContainer, "scrollTop", {
      value: 450,
      writable: true,
      configurable: true,
    });
    await wrapper.find("div.overflow-y-auto.px-6").trigger("scroll");

    const nav = wrapper.find("nav[aria-label='Settings sections']");
    const exportBtn = nav
      .findAll("button")
      .find((b) => b.text().includes("Export & Print"));
    expect(exportBtn?.attributes("aria-current")).toBe("true");
  });
});
