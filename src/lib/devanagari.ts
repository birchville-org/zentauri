const DEV_CLASS = "\\u0900-\\u097F\\uA8E0-\\uA8FF\\u1CD0-\\u1CFF";

export const DEVANAGARI_CHAR_RE = new RegExp(`[${DEV_CLASS}]`);

const DEVANAGARI_RUN_RE = new RegExp(
  `[${DEV_CLASS}](?:[${DEV_CLASS}\\u200C\\u200D]|[ \\t\\u00A0\\-–—,;:!?'"‘’“”]+(?=[${DEV_CLASS}]))*(?:(?<=[${DEV_CLASS}])[!?])?`,
  "gu",
);

export interface DevanagariRun {
  text: string;
  isDevanagari: boolean;
}

/**
 * Returns true if the text contains at least one Devanāgarī or Vedic codepoint.
 */
export function hasDevanagari(text: string): boolean {
  return DEVANAGARI_CHAR_RE.test(text);
}

/**
 * Splits a string into contiguous Devanāgarī runs (keeping internal spaces and
 * bridging punctuation together) and non-Devanāgarī segments so only
 * Devanāgarī script receives the Devanāgarī font/color styling.
 */
export function splitDevanagariRuns(text: string): DevanagariRun[] {
  if (!text) return [];

  const runs: DevanagariRun[] = [];
  let lastIndex = 0;

  DEVANAGARI_RUN_RE.lastIndex = 0;
  for (const match of text.matchAll(DEVANAGARI_RUN_RE)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      runs.push({ text: text.slice(lastIndex, start), isDevanagari: false });
    }
    runs.push({ text: match[0], isDevanagari: true });
    lastIndex = start + match[0].length;
  }

  if (lastIndex < text.length) {
    runs.push({ text: text.slice(lastIndex), isDevanagari: false });
  }

  return runs;
}
