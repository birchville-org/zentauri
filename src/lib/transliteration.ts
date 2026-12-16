import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  devanagariToHindiIast,
  hindiIastToDevanagari,
  transformPreservingDirectives,
} from "./hindiTransliteration";

let sanscriptInstance: any = null;

async function getSanscript() {
  if (!sanscriptInstance) {
    const mod = await import("@indic-transliteration/sanscript");
    sanscriptInstance = (mod as any).default || mod;
  }
  return sanscriptInstance;
}

/**
 * Supported transliteration schemes for bidirectional conversion with Devanagari.
 */
export type TransliterationScheme = "iast" | "hk";

/**
 * Supported philological transliteration language rulesets.
 */
export type TransliterationLanguage = "sa" | "hi";

/**
 * Checks if the string contains Devanagari characters.
 */
export function containsDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function isTauriAvailable(): boolean {
  try {
    return isTauri();
  } catch {
    return (
      typeof window !== "undefined" &&
      Boolean(
        (window as unknown as { __TAURI_INTERNALS__?: unknown })
          .__TAURI_INTERNALS__,
      )
    );
  }
}

/**
 * Client-side Sanscript / Hindi fallback for browser mode or when Tauri IPC is not available.
 * Uses lazy dynamic import so Sanscript is never bundled into the main desktop application.
 */
export async function jsTransliterate(
  text: string,
  from: "iast" | "hk" | "devanagari",
  to: "iast" | "hk" | "devanagari",
  language: TransliterationLanguage = "sa",
): Promise<string> {
  if (!text || from === to) return text;

  if (language === "hi") {
    if (from === "devanagari" && to === "iast") {
      return devanagariToHindiIast(text);
    }
    if (from === "iast" && to === "devanagari") {
      return hindiIastToDevanagari(text);
    }
  }

  let normalized = text;
  if (from === "iast") {
    normalized = normalized.replace(/ṁ/g, "ṃ").replace(/Ṁ/g, "Ṃ");
  }
  const s = await getSanscript();
  return transformPreservingDirectives(normalized, (chunk) => {
    if (!chunk) return "";
    return s.t(chunk, from, to);
  });
}

/**
 * Unified transliteration runner routing to native Rust Vidyut/Hindi engine when Tauri is present,
 * with explicit logging on backend failure before falling back to JS implementation.
 */
async function transliterate(
  text: string,
  from: "iast" | "hk" | "devanagari",
  to: "iast" | "hk" | "devanagari",
  language: TransliterationLanguage = "sa",
): Promise<string> {
  if (!text || from === to) return text;
  if (isTauriAvailable()) {
    try {
      return await invoke<string>("transliterate_sanskrit", {
        text,
        from,
        to,
        language,
      });
    } catch (err) {
      console.warn(
        "Tauri transliterate_sanskrit IPC error, falling back to JS:",
        err,
      );
      return await jsTransliterate(text, from, to, language);
    }
  }
  return await jsTransliterate(text, from, to, language);
}

/**
 * Transliterates IAST to Devanagari via native Rust engine (with JS fallback).
 */
export function iastToDevanagari(
  text: string,
  language: TransliterationLanguage = "sa",
): Promise<string> {
  return transliterate(text, "iast", "devanagari", language);
}

/**
 * Transliterates Devanagari to IAST via native Rust engine (with JS fallback).
 */
export function devanagariToIast(
  text: string,
  language: TransliterationLanguage = "sa",
): Promise<string> {
  return transliterate(text, "devanagari", "iast", language);
}

/**
 * Transliterates Harvard-Kyoto (HK) to Devanagari via native Rust Vidyut engine (with JS Sanscript fallback).
 */
export function hkToDevanagari(text: string): Promise<string> {
  return transliterate(text, "hk", "devanagari", "sa");
}

/**
 * Transliterates Devanagari to Harvard-Kyoto (HK) via native Rust Vidyut engine (with JS Sanscript fallback).
 */
export function devanagariToHk(text: string): Promise<string> {
  return transliterate(text, "devanagari", "hk", "sa");
}

/**
 * Smart bidirectional toggle for a specified scheme ('iast' or 'hk') and language ('sa' or 'hi').
 */
export async function toggleSchemeTransliteration(
  text: string,
  scheme: TransliterationScheme = "iast",
  language: TransliterationLanguage = "sa",
): Promise<string> {
  if (!text) return text;
  if (isTauriAvailable()) {
    try {
      return await invoke<string>("toggle_transliteration_scheme", {
        text,
        scheme,
        language,
      });
    } catch (err) {
      console.warn(
        "Tauri toggle_transliteration_scheme IPC error, falling back to JS:",
        err,
      );
    }
  }
  const isDeva = containsDevanagari(text);
  if (scheme === "hk") {
    return isDeva
      ? await jsTransliterate(text, "devanagari", "hk", "sa")
      : await jsTransliterate(text, "hk", "devanagari", "sa");
  }
  return isDeva
    ? await jsTransliterate(text, "devanagari", "iast", language)
    : await jsTransliterate(text, "iast", "devanagari", language);
}

/**
 * Smart bidirectional toggle (IAST <-> Devanagari):
 * If the input contains Devanagari, convert Devanagari -> IAST.
 * Otherwise, convert IAST -> Devanagari.
 */
export function toggleTransliteration(
  text: string,
  language: TransliterationLanguage = "sa",
): Promise<string> {
  return toggleSchemeTransliteration(text, "iast", language);
}

/**
 * Smart bidirectional toggle (Harvard-Kyoto <-> Devanagari):
 * If the input contains Devanagari, convert Devanagari -> Harvard-Kyoto.
 * Otherwise, convert Harvard-Kyoto -> Devanagari.
 */
export function toggleHkTransliteration(text: string): Promise<string> {
  return toggleSchemeTransliteration(text, "hk", "sa");
}

/**
 * Finds the Sanskrit/IAST/Harvard-Kyoto/Devanagari word range around a given character position.
 * Supports cursor directly on word characters or at the immediate end of a word (whitespace/EOF).
 */
export function findSanskritWordRange(
  doc: string,
  pos: number,
): { from: number; to: number } | null {
  const charRegex = /[\p{L}\p{M}\u0900-\u097F']/u;
  let targetPos = pos;

  if (targetPos < 0 || targetPos > doc.length) {
    return null;
  }

  if (targetPos < doc.length && charRegex.test(doc[targetPos])) {
    // Keep targetPos as is
  } else if (
    (targetPos === doc.length || /\s/.test(doc[targetPos])) &&
    targetPos > 0 &&
    charRegex.test(doc[targetPos - 1])
  ) {
    targetPos = targetPos - 1;
  } else {
    return null;
  }

  let from = targetPos;
  let to = targetPos;

  while (from > 0 && charRegex.test(doc[from - 1])) {
    from--;
  }
  while (to < doc.length && charRegex.test(doc[to])) {
    to++;
  }

  return from < to ? { from, to } : null;
}
