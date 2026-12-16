import { splitDevanagariRuns } from "./devanagari";
import { devanagariToIast, iastToDevanagari } from "./transliteration";

export type PreviewPaneMode = "html" | "script";
export type ScriptMirrorDirection = "auto" | "deva-to-iast" | "iast-to-deva";
export type ScriptMirrorResolvedDirection = "deva-to-iast" | "iast-to-deva";
export type ScriptMirrorScope = "document" | "marked";

export interface ScriptMirrorOptions {
  direction: ScriptMirrorDirection;
  scope: ScriptMirrorScope;
}

export interface ScriptMirrorResult {
  markdown: string;
  plainText: string;
  resolvedDirection: ScriptMirrorResolvedDirection;
  transliteratedSegments: number;
}

type ChevronState = "《" | "⟪" | null;

const DEVA_CHAR_RE = /[\u0900-\u097F\uA8E0-\uA8FF\u1CD0-\u1CFF]/g;
const LATIN_CHAR_RE = /[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/g;
const IAST_DIACRITIC_RE = /[āīūṛṝḷḹṅñṭḍṇśṣṃḥṁĀĪŪṚṜḶḸṄÑṬḌṆŚṢṂḤṀ]/g;

const EXPLICIT_SCRIPT_CONTAINERS = new Set(["sa", "hi", "iast"]);

/**
 * Counts characters matching a global regex without allocating an array.
 */
function countMatches(text: string, regex: RegExp): number {
  regex.lastIndex = 0;
  let count = 0;
  while (regex.exec(text) !== null) {
    count++;
  }
  return count;
}

/**
 * Automatically detects the primary transliteration direction for a Markdown document,
 * ignoring YAML frontmatter and fenced code blocks.
 */
export function detectScriptMirrorDirection(
  source: string,
): ScriptMirrorResolvedDirection {
  if (!source) return "iast-to-deva";

  const lines = source.split("\n");
  let inFrontmatter = false;
  let inCodeFence = false;
  let fenceChar = "";
  let fenceLen = 0;

  let devaCount = 0;
  let latinCount = 0;
  let iastDiacriticCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (i === 0 && /^\s*---\s*$/.test(line)) {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter) {
      if (/^\s*(?:---|\.\.\.)\s*$/.test(line)) {
        inFrontmatter = false;
      }
      continue;
    }

    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const char = fenceMatch[1][0];
      const len = fenceMatch[1].length;
      if (!inCodeFence) {
        inCodeFence = true;
        fenceChar = char;
        fenceLen = len;
        continue;
      }
      if (
        char === fenceChar &&
        len >= fenceLen &&
        /^\s*(`{3,}|~{3,})\s*$/.test(line)
      ) {
        inCodeFence = false;
        continue;
      }
    }
    if (inCodeFence) continue;

    devaCount += countMatches(line, DEVA_CHAR_RE);
    latinCount += countMatches(line, LATIN_CHAR_RE);
    iastDiacriticCount += countMatches(line, IAST_DIACRITIC_RE);
  }

  if (devaCount === 0) return "iast-to-deva";
  if (iastDiacriticCount === 0) return "deva-to-iast";
  return devaCount >= latinCount ? "deva-to-iast" : "iast-to-deva";
}

/**
 * Extracts a balanced bracket directive body starting right after '[' at `contentStart`.
 */
function findMatchingBracket(text: string, contentStart: number): number {
  let depth = 1;
  let i = contentStart;
  while (i < text.length && depth > 0) {
    if (text[i] === "\\" && i + 1 < text.length) {
      i += 2;
      continue;
    }
    if (text[i] === "[") depth++;
    else if (text[i] === "]") depth--;
    i++;
  }
  return depth === 0 ? i - 1 : -1;
}

/**
 * Extracts immutable Markdown structural prefixes (blockquotes, headings, lists, checkboxes, footnotes).
 */
function splitLinePrefix(line: string): { prefix: string; rest: string } {
  let pos = 0;

  // Footnote definition prefix: [^id]:
  const fnMatch = line.slice(pos).match(/^\s*\[\^[^\]\n]+\]:[ \t]*/);
  if (fnMatch) {
    pos += fnMatch[0].length;
  }

  // Combinable blockquote / list / checkbox prefixes
  while (pos < line.length) {
    const slice = line.slice(pos);
    const bq = slice.match(/^\s*(?:>\s*)+/);
    if (bq) {
      pos += bq[0].length;
      continue;
    }
    const list = slice.match(/^\s*(?:[-*+]|\d+[.)])[ \t]+/);
    if (list) {
      pos += list[0].length;
      const checkbox = line.slice(pos).match(/^\[[ xX]\][ \t]+/);
      if (checkbox) {
        pos += checkbox[0].length;
      }
      continue;
    }
    break;
  }

  // Heading prefix (if not inside blockquote/list or even inside blockquote: > # Title)
  const heading = line.slice(pos).match(/^\s*#{1,6}[ \t]+/);
  if (heading) {
    pos += heading[0].length;
  }

  return {
    prefix: line.slice(0, pos),
    rest: line.slice(pos),
  };
}

interface LineTransformContext {
  direction: ScriptMirrorResolvedDirection;
  scope: ScriptMirrorScope;
  inExplicitScriptBlock: boolean;
  inChevron: ChevronState;
  isTableRow: boolean;
  convertChunk: (
    chunk: string,
    dir: ScriptMirrorResolvedDirection,
  ) => Promise<string>;
}

/**
 * Transforms an inline slice of Markdown while preserving directives, code, math, links,
 * HTML exclusions, formatting markers, and multi-line chevron boundaries.
 */
async function transformInlineSlice(
  text: string,
  ctx: LineTransformContext,
): Promise<string> {
  if (!text) return text;

  const out: string[] = [];
  let plainStart = 0;
  let i = 0;

  async function flushPlain(end: number) {
    if (end <= plainStart) return;
    const raw = text.slice(plainStart, end);
    const shouldConvert =
      ctx.scope === "document" ||
      ctx.inExplicitScriptBlock ||
      ctx.inChevron !== null;

    if (!shouldConvert) {
      out.push(raw);
      return;
    }

    if (ctx.direction === "deva-to-iast") {
      const runs = splitDevanagariRuns(raw);
      for (const run of runs) {
        if (run.isDevanagari) {
          out.push(await ctx.convertChunk(run.text, "deva-to-iast"));
        } else {
          out.push(run.text);
        }
      }
      return;
    }

    out.push(await ctx.convertChunk(raw, "iast-to-deva"));
  }

  while (i < text.length) {
    const ch = text[i];

    // 1. Escaped character (\*, \[, \$, etc.)
    if (ch === "\\" && i + 1 < text.length) {
      await flushPlain(i);
      out.push(text.slice(i, i + 2));
      i += 2;
      plainStart = i;
      continue;
    }

    // 2. German inline exclusion directive :de[...] -> unwrap verbatim
    if (text.startsWith(":de[", i)) {
      const closeIdx = findMatchingBracket(text, i + 4);
      if (closeIdx !== -1) {
        await flushPlain(i);
        out.push(text.slice(i + 4, closeIdx));
        i = closeIdx + 1;
        plainStart = i;
        continue;
      }
    }

    // 3. :sig[...] and :mark[...] wrappers -> preserve wrapper, recursively transform body
    if (text.startsWith(":sig[", i) || text.startsWith(":mark[", i)) {
      const prefix = text.startsWith(":sig[", i) ? ":sig[" : ":mark[";
      const closeIdx = findMatchingBracket(text, i + prefix.length);
      if (closeIdx !== -1) {
        await flushPlain(i);
        const inner = text.slice(i + prefix.length, closeIdx);
        const transformedInner = await transformInlineSlice(inner, ctx);
        out.push(`${prefix}${transformedInner}]`);
        i = closeIdx + 1;
        plainStart = i;
        continue;
      }
    }

    // 4. Inline code span (`...` / ``...``)
    if (ch === "`") {
      let tickLen = 1;
      while (i + tickLen < text.length && text[i + tickLen] === "`") {
        tickLen++;
      }
      const closeFence = "`".repeat(tickLen);
      const closeIdx = text.indexOf(closeFence, i + tickLen);
      if (closeIdx !== -1) {
        await flushPlain(i);
        out.push(text.slice(i, closeIdx + tickLen));
        i = closeIdx + tickLen;
        plainStart = i;
        continue;
      }
    }

    // 5. Inline / single-line display math ($...$ / $$...$$)
    if (ch === "$") {
      const slice = text.slice(i);
      const mathMatch = slice.match(
        /^(\$\$[^$\n]+?\$\$|\$[^\s$\n](?:[^$\n]*[^\s$\n])?\$)/,
      );
      if (mathMatch) {
        await flushPlain(i);
        out.push(mathMatch[0]);
        i += mathMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 6. HTML tags (plus full <span lang="de">...</span> exclusion element)
    if (ch === "<") {
      const slice = text.slice(i);
      const langDeEl = slice.match(
        /^<([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*\blang=(?:"de"|'de')[^>]*>.*?<\/\1>/i,
      );
      if (langDeEl) {
        await flushPlain(i);
        out.push(langDeEl[0]);
        i += langDeEl[0].length;
        plainStart = i;
        continue;
      }
      const tagMatch = slice.match(/^(?:<!--.*?-->|<\/?[a-zA-Z][^>\n]*>)/);
      if (tagMatch) {
        await flushPlain(i);
        out.push(tagMatch[0]);
        i += tagMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 7. Markdown image ![alt](url) -> keep verbatim
    if (ch === "!" && text[i + 1] === "[") {
      const imgMatch = text
        .slice(i)
        .match(/^!\[[^\]\n]*\]\((?:[^()\n]|\([^()\n]*\))*\)/);
      if (imgMatch) {
        await flushPlain(i);
        out.push(imgMatch[0]);
        i += imgMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 8. Footnote reference [^id] -> keep verbatim
    if (ch === "[" && text[i + 1] === "^") {
      const fnRefMatch = text.slice(i).match(/^\[\^[^\]\n]+\]/);
      if (fnRefMatch) {
        await flushPlain(i);
        out.push(fnRefMatch[0]);
        i += fnRefMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 9. Link target ](url) or ][ref] -> protect destination while link label stays convertible
    if (ch === "]") {
      const linkTargetMatch = text
        .slice(i)
        .match(/^\]\((?:[^()\n]|\([^()\n]*\))*\)|^\]\[[^\]\n]+\]/);
      if (linkTargetMatch) {
        await flushPlain(i);
        out.push(linkTargetMatch[0]);
        i += linkTargetMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 10. Raw http(s) URL -> keep verbatim
    if (
      (ch === "h" || ch === "H") &&
      /^https?:\/\/[^\s<>()]+/i.test(text.slice(i))
    ) {
      const urlMatch = text.slice(i).match(/^https?:\/\/[^\s<>()]+/i);
      if (urlMatch) {
        await flushPlain(i);
        out.push(urlMatch[0]);
        i += urlMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 11. Markdown emphasis / strikethrough markers
    if (ch === "*" || ch === "_" || ch === "~") {
      const markerMatch = text.slice(i).match(/^(\*{1,3}|_{1,3}|~~)/);
      if (markerMatch) {
        await flushPlain(i);
        out.push(markerMatch[0]);
        i += markerMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 12. Table cell pipe separators on Markdown table rows (protect | from turning into danda ।)
    if (ctx.isTableRow && ch === "|") {
      const pipeMatch = text.slice(i).match(/^\|+/);
      if (pipeMatch) {
        await flushPlain(i);
        out.push(pipeMatch[0]);
        i += pipeMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 13. Citation chevrons 《...》 / ⟪...⟫ (track multi-line scope state)
    if (ch === "《" || ch === "⟪" || ch === "》" || ch === "⟫") {
      await flushPlain(i);
      out.push(ch);
      if (ch === "《" || ch === "⟪") {
        if (ctx.inChevron === null) {
          ctx.inChevron = ch;
        }
      } else if (
        (ch === "》" && ctx.inChevron === "《") ||
        (ch === "⟫" && ctx.inChevron === "⟪")
      ) {
        ctx.inChevron = null;
      }
      i += 1;
      plainStart = i;
      continue;
    }

    i++;
  }

  await flushPlain(text.length);
  return out.join("");
}

/**
 * Transforms a Markdown document for the read-only Script Mirror pane (`Deva ⇄ IAST`)
 * while preserving Markdown structure, line count (for Scroll Sync), and excluded German blocks.
 */
export async function transformMarkdownForScriptMirror(
  source: string,
  options: ScriptMirrorOptions,
): Promise<ScriptMirrorResult> {
  const resolvedDirection: ScriptMirrorResolvedDirection =
    options.direction === "auto"
      ? detectScriptMirrorDirection(source)
      : options.direction;

  if (!source) {
    return {
      markdown: "",
      plainText: "",
      resolvedDirection,
      transliteratedSegments: 0,
    };
  }

  const lines = source.split("\n");
  const chunkCache = new Map<string, Promise<string>>();
  let transliteratedSegments = 0;

  async function convertChunk(
    chunk: string,
    dir: ScriptMirrorResolvedDirection,
  ): Promise<string> {
    if (!chunk) return chunk;

    const hasConvertible =
      dir === "deva-to-iast"
        ? /[\u0900-\u097F\uA8E0-\uA8FF\u1CD0-\u1CFF]/.test(chunk)
        : /[\p{L}\p{M}|]/u.test(chunk);

    if (!hasConvertible) return chunk;

    if (chunk.trim().length > 0) {
      transliteratedSegments++;
    }

    const cacheKey = `${dir}:${chunk}`;
    let pending = chunkCache.get(cacheKey);
    if (!pending) {
      pending =
        dir === "deva-to-iast"
          ? devanagariToIast(chunk)
          : iastToDevanagari(chunk);
      chunkCache.set(cacheKey, pending);
    }
    return pending;
  }

  let inFrontmatter = false;
  let inCodeFence = false;
  let codeFenceChar = "";
  let codeFenceLen = 0;
  let inMathBlock = false;
  const containerStack: string[] = [];
  let inChevron: ChevronState = null;

  const outputLines: string[] = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];

    // 1. YAML Frontmatter
    if (idx === 0 && /^\s*---\s*$/.test(line)) {
      inFrontmatter = true;
      outputLines.push(line);
      continue;
    }
    if (inFrontmatter) {
      if (/^\s*(?:---|\.\.\.)\s*$/.test(line)) {
        inFrontmatter = false;
      }
      outputLines.push(line);
      continue;
    }

    // 2. Fenced Code Blocks (``` / ~~~)
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const char = fenceMatch[1][0];
      const len = fenceMatch[1].length;
      if (!inCodeFence) {
        inCodeFence = true;
        codeFenceChar = char;
        codeFenceLen = len;
        outputLines.push(line);
        continue;
      }
      if (
        char === codeFenceChar &&
        len >= codeFenceLen &&
        /^\s*(`{3,}|~{3,})\s*$/.test(line)
      ) {
        inCodeFence = false;
        outputLines.push(line);
        continue;
      }
    }
    if (inCodeFence) {
      outputLines.push(line);
      continue;
    }

    // 3. Display Math Blocks ($$ ... $$)
    if (/^\s*\$\$\s*$/.test(line)) {
      inMathBlock = !inMathBlock;
      outputLines.push(line);
      continue;
    }
    if (inMathBlock) {
      outputLines.push(line);
      continue;
    }

    // 4. Block Container Fences (::: ... / :::)
    if (/^\s*:{3,}\s*$/.test(line)) {
      if (containerStack.length > 0) {
        containerStack.pop();
      }
      inChevron = null;
      outputLines.push(line);
      continue;
    }
    const containerOpenMatch = line.match(/^\s*:{3,}\s*([a-zA-Z0-9_-]+)/);
    if (containerOpenMatch) {
      containerStack.push(containerOpenMatch[1].toLowerCase());
      inChevron = null;
      outputLines.push(line);
      continue;
    }

    // Excluded German block (::: de ... :::)
    if (containerStack.includes("de")) {
      outputLines.push(line);
      continue;
    }

    // Reset unclosed chevrons at heading section breaks
    if (/^\s*#{1,6}\s+/.test(line)) {
      inChevron = null;
    }

    // Non-content structural lines (horizontal rule, table separator, link ref definitions)
    if (
      /^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line) ||
      /^\s*\|?(?=[\s|:-]*-)[\s:-]+\|[\s|:-]*$/.test(line) ||
      /^\s*\[[^^\]]+\]:\s+\S.*$/.test(line)
    ) {
      outputLines.push(line);
      continue;
    }

    const inExplicitScriptBlock = containerStack.some((name) =>
      EXPLICIT_SCRIPT_CONTAINERS.has(name),
    );
    const isTableRow = /^\s*\|/.test(line);

    const ctx: LineTransformContext = {
      direction: resolvedDirection,
      scope: options.scope,
      inExplicitScriptBlock,
      inChevron,
      isTableRow,
      convertChunk,
    };

    if (resolvedDirection === "iast-to-deva") {
      const { prefix, rest } = splitLinePrefix(line);
      const transformedRest = await transformInlineSlice(rest, ctx);
      inChevron = ctx.inChevron;
      outputLines.push(prefix + transformedRest);
    } else {
      const transformedLine = await transformInlineSlice(line, ctx);
      inChevron = ctx.inChevron;
      outputLines.push(transformedLine);
    }
  }

  const markdown = outputLines.join("\n");
  return {
    markdown,
    plainText: markdown,
    resolvedDirection,
    transliteratedSegments,
  };
}
