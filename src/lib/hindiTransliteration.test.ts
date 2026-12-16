import { describe, expect, it } from "vitest";
import {
  devanagariToHindiIast,
  hindiIastToDevanagari,
} from "./hindiTransliteration";
import { devanagariToIast, iastToDevanagari } from "./transliteration";

describe("hindiTransliteration (Lehrbuch-Konvention)", () => {
  it("converts Devanagari Hindi words with Ohala schwa deletion, Nuktas, and nasalization", () => {
    const cases: Array<[string, string]> = [
      ["राम", "rām"],
      ["यह", "yah"],
      ["साल", "sāl"],
      ["कोलकाता", "kolkātā"],
      ["रहती", "rahtī"],
      ["उसके", "uske"],
      ["बोलना", "bolnā"],
      ["बोलते", "bolte"],
      ["समझना", "samajhnā"],
      ["समझा", "samjhā"],
      ["शहर", "śahar"],
      ["बड़ा", "baṛā"],
      ["प्रसिद्ध", "prasiddha"],
      ["पुत्र", "putra"],
      ["प्रिय", "priya"],
      ["विश्वविद्यालय", "viśvavidyālay"],
      ["न", "na"],
      ["चंपक", "caṃpak"],
      ["हिंदी", "hiṃdī"],
      ["हिन्दी", "hindī"],
      ["मंदिर", "maṃdir"],
      ["बैंक", "baiṃk"],
      ["अंग्रेज़ी", "aṃgrezī"],
      ["क़िताब", "qitāb"],
      ["ख़राब", "ḵẖarāb"],
      ["ग़लत", "ġalat"],
      ["फ़ोन", "fon"],
      ["पढ़ना", "paṛhnā"],
      ["ऋषि", "r̥ṣi"],
      ["हूँ", "hū̃"],
      ["यहाँ", "yahā̃"],
      ["माँ", "mā̃"],
      ["में", "mẽ"],
      ["हैं", "haĩ"],
      ["नहीं", "nahī̃"],
      ["लड़कों", "laṛkõ"],
    ];

    for (const [deva, expected] of cases) {
      expect(devanagariToHindiIast(deva)).toBe(expected);
    }
  });

  it("handles NFD decomposed Nuktas and full Hindi sentences", () => {
    expect(devanagariToHindiIast("बड\u093Cा")).toBe("baṛā");
    expect(devanagariToHindiIast("यह आभा बसु है।")).toBe("yah ābhā basu hai|");
    expect(devanagariToHindiIast("वह कोलकाता में रहती है।")).toBe(
      "vah kolkātā mẽ rahtī hai|",
    );
  });

  it("converts Hindi-IAST back to Devanagari without adding final halants", () => {
    const cases: Array<[string, string]> = [
      ["rām", "राम"],
      ["yah", "यह"],
      ["mẽ", "में"],
      ["hū̃", "हूँ"],
      ["haĩ", "हैं"],
      ["nahī̃", "नहीं"],
      ["yahā̃", "यहाँ"],
      ["mā̃", "माँ"],
      ["baṛā", "बड़ा"],
      ["r̥ṣi", "ऋषि"],
      ["patnī", "पत्नी"],
      ["prasiddha", "प्रसिद्ध"],
      ["qitāb", "क़िताब"],
      ["ḵẖarāb", "ख़राब"],
      ["ġalat", "ग़लत"],
      ["fon", "फ़ोन"],
      ["huā", "हुआ"],
      ["Rām", "राम"],
      ["yah ābhā basu hai|", "यह आभा बसु है।"],
    ];

    for (const [iast, expected] of cases) {
      expect(hindiIastToDevanagari(iast)).toBe(expected);
    }

    // NFD tilde sequences
    expect(hindiIastToDevanagari("hu\u0304\u0303")).toBe("हूँ");
    expect(hindiIastToDevanagari("me\u0303")).toBe("में");
    expect(hindiIastToDevanagari("hai\u0303")).toBe("हैं");
  });

  it("preserves :sig[...] and :mark[...] wrappers and integrates with transliteration.ts", async () => {
    expect(devanagariToHindiIast(":sig[प्रसिद्ध] :mark[कोलकाता]")).toBe(
      ":sig[prasiddha] :mark[kolkātā]",
    );
    expect(hindiIastToDevanagari(":sig[patnī] :mark[rām]")).toBe(
      ":sig[पत्नी] :mark[राम]",
    );
    expect(hindiIastToDevanagari(":sig[a :mark[b] c")).toBe(
      ":sig[अ :mark[ब] च",
    );

    expect(devanagariToHindiIast("कॉँ")).toBe("kỗ");
    expect(hindiIastToDevanagari("kỗ")).toBe("कॉँ");
    expect(devanagariToHindiIast("ऑँ ऍँ")).toBe("ỗ ễ");
    expect(hindiIastToDevanagari("ỗ ễ")).toBe("ऑँ ऍँ");
    expect(devanagariToHindiIast("ळ ऴ")).toBe("ḷa ḻa");
    expect(hindiIastToDevanagari("ḷa ḻa")).toBe("ळ ऴ");
    expect(devanagariToHindiIast("काळ काऴ")).toBe("kāḷ kāḻ");
    expect(hindiIastToDevanagari("kāḷ kāḻ")).toBe("काळ काऴ");
    expect(devanagariToHindiIast("ऌ ॡ")).toBe("l̥ l̥̄");
    expect(hindiIastToDevanagari("l̥ l̥̄")).toBe("ऌ ॡ");

    expect(await devanagariToIast("राम", "sa")).toBe("rāma");
    expect(await devanagariToIast("राम", "hi")).toBe("rām");
    expect(await iastToDevanagari("rām", "hi")).toBe("राम");
  });
});
