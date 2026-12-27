import { EditorView } from "@codemirror/view";

/**
 * Standard Sanskrit IAST Compose Sequences.
 * Allows quick scholarly input without switching OS keyboard layouts.
 * E.g., `.r` => `ṛ`, `-a` => `ā`, `~n` => `ñ`, `'s` => `ś`.
 */
export const SANSKRIT_COMPOSE_MAP: Record<string, string> = {
  // Macrons (Vowels)
  "-a": "ā",
  "-A": "Ā",
  "-i": "ī",
  "-I": "Ī",
  "-u": "ū",
  "-U": "Ū",

  // Underdots (Vocalic liquids, retroflex consonants, anusvāra, visarga)
  ".r": "ṛ",
  ".R": "Ṛ",
  ".l": "ḷ",
  ".L": "Ḷ",
  ".m": "ṃ",
  ".M": "Ṃ",
  ".h": "ḥ",
  ".H": "Ḥ",
  ".t": "ṭ",
  ".T": "Ṭ",
  ".d": "ḍ",
  ".D": "Ḍ",
  ".n": "ṇ",
  ".N": "Ṇ",
  ".s": "ṣ",
  ".S": "Ṣ",

  // Palatal nasal & sibilant
  "~n": "ñ",
  "~N": "Ñ",
  "'s": "ś",
  "'S": "Ś",

  // Long vocalic liquids
  "~r": "ṝ",
  "~R": "Ṝ",
  "~l": "ḹ",
  "~L": "Ḹ",
  "-ṛ": "ṝ",
  "-Ṛ": "Ṝ",
  "-ḷ": "ḹ",
  "-Ḷ": "Ḹ",

  // Velar nasal (Hindi / Sanskrit)
  "^n": "ṅ",
  "^N": "Ṅ",

  // Hindi nasal vowels (Candrabindu / Tilde)
  "~a": "ã",
  "~A": "Ã",
  "~i": "ĩ",
  "~I": "Ĩ",
  "~u": "ũ",
  "~U": "Ũ",
  "~e": "ẽ",
  "~E": "Ẽ",
  "~o": "õ",
  "~O": "Õ",
  "ā~": "ā\u0303",
  "ī~": "ī\u0303",
  "ū~": "ū\u0303",
  "Ā~": "Ā\u0303",
  "Ī~": "Ī\u0303",
  "Ū~": "Ū\u0303",

  // Hindi Nukta, textbook vocalic r, and loan vowels
  ".g": "ġ",
  ".G": "Ġ",
  ".k": "ḵ",
  ".K": "Ḵ",
  ",r": "r\u0325",
  ",R": "R\u0325",
  "^o": "ô",
  "^O": "Ô",
  "^e": "ê",
  "^E": "Ê",
};

/**
 * Checks whether the cursor position is inside a Markdown/KaTeX/code/URL/path construct
 * where compose-key sequences must not trigger (footnotes `[^...]`, strikethrough `~~`,
 * double dashes/dots `--`/`..`, Markdown link targets, URLs, paths, HTML tags,
 * inline/block math `$...$`/`$$...$$`, and inline/fenced code).
 */
function shouldSuppressCompose(
  view: EditorView,
  from: number,
  prevChar: string,
): boolean {
  const doc = view.state.doc;

  // Prevent GFM strikethrough `~~...` from triggering `~a` / `~n` etc.
  if (
    prevChar === "~" &&
    from >= 2 &&
    doc.sliceString(from - 2, from - 1) === "~"
  ) {
    return true;
  }

  // Prevent `--flag` / `---` and `../` / `...` from triggering compose keys
  if (
    (prevChar === "-" || prevChar === ".") &&
    from >= 2 &&
    doc.sliceString(from - 2, from - 1) === prevChar
  ) {
    return true;
  }

  const line = doc.lineAt(from);
  const lineBefore = line.text.slice(0, from - line.from);

  // Prevent footnote label triggers like `[^note]` or `[^n]`
  if (prevChar === "^" && /\[\^[^\]\n]*$/.test(lineBefore)) {
    return true;
  }

  // Prevent triggers inside Markdown link/image targets `](...)`
  const lastLinkStart = lineBefore.lastIndexOf("](");
  if (
    lastLinkStart !== -1 &&
    lineBefore.indexOf(")", lastLinkStart + 2) === -1
  ) {
    return true;
  }

  // Prevent triggers inside inline HTML/XML tags `<tag attr=...>`
  if (/<[A-Za-z][^>\n]*$/.test(lineBefore)) {
    return true;
  }

  // Prevent triggers inside URLs/URIs or explicit filesystem paths
  const tokenBefore = lineBefore.match(/[^\s()[\]<>"']+$/)?.[0] ?? "";
  if (
    /^(?:https?:\/\/|file:\/\/|mailto:|ftp:\/\/|www\.)/i.test(tokenBefore) ||
    tokenBefore.startsWith("./") ||
    tokenBefore.startsWith("../") ||
    tokenBefore.startsWith("~/") ||
    tokenBefore.startsWith("/") ||
    /^[A-Za-z]:\\/.test(tokenBefore)
  ) {
    return true;
  }

  // Check fenced code blocks and display math blocks preceding this line
  let inCodeFence = false;
  let fenceChar = "";
  let fenceLen = 0;
  let inDisplayMath = false;

  for (let ln = 1; ln < line.number; ln++) {
    const text = doc.line(ln).text;
    const fenceMatch = text.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const ch = fenceMatch[1][0];
      const len = fenceMatch[1].length;
      if (!inCodeFence) {
        inCodeFence = true;
        fenceChar = ch;
        fenceLen = len;
        continue;
      }
      if (
        ch === fenceChar &&
        len >= fenceLen &&
        /^\s*(`{3,}|~{3,})\s*$/.test(text)
      ) {
        inCodeFence = false;
        continue;
      }
    }
    if (!inCodeFence && /^\s*\$\$\s*$/.test(text)) {
      inDisplayMath = !inDisplayMath;
    }
  }

  if (inCodeFence || inDisplayMath) {
    return true;
  }

  // Check unclosed inline code backticks before cursor
  let backtickParity = false;
  for (let i = 0; i < lineBefore.length; i++) {
    if (lineBefore[i] === "\\" && i + 1 < lineBefore.length) {
      i++;
      continue;
    }
    if (lineBefore[i] === "`") {
      backtickParity = !backtickParity;
    }
  }
  if (backtickParity) {
    return true;
  }

  // Check inline KaTeX math (`$...$` / `$$...$$`) before cursor
  let singleDollarCount = 0;
  let displayDollarParity = false;
  for (let i = 0; i < lineBefore.length; i++) {
    if (lineBefore[i] === "\\" && i + 1 < lineBefore.length) {
      i++;
      continue;
    }
    if (lineBefore[i] === "$") {
      if (lineBefore[i + 1] === "$") {
        displayDollarParity = !displayDollarParity;
        i++;
      } else {
        singleDollarCount++;
      }
    }
  }
  if (displayDollarParity || singleDollarCount % 2 === 1) {
    return true;
  }

  return false;
}

/**
 * CodeMirror 6 inputHandler extension for Sanskrit Compose-Key shortcuts.
 */
export function sanskritComposeExtension() {
  return EditorView.inputHandler.of((view, from, to, text) => {
    // Only handle single-character insertions with a preceding character
    if (from === 0 || text.length !== 1) {
      return false;
    }

    const prevChar = view.state.doc.sliceString(from - 1, from);
    const key = prevChar + text;
    const replacement = SANSKRIT_COMPOSE_MAP[key];

    if (replacement) {
      if (shouldSuppressCompose(view, from, prevChar)) {
        return false;
      }
      view.dispatch({
        changes: { from: from - 1, to, insert: replacement },
        selection: { anchor: from - 1 + replacement.length },
        userEvent: "input.compose.sanskrit",
      });
      return true;
    }

    return false;
  });
}
