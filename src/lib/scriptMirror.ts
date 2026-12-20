import { splitDevanagariRuns } from "./devanagari";
import {
  type TransliterationLanguage,
  devanagariToIast,
  iastToDevanagari,
} from "./transliteration";

export type PreviewPaneMode = "html" | "script";
export type ScriptMirrorDirection = "auto" | "deva-to-iast" | "iast-to-deva";
export type ScriptMirrorResolvedDirection = "deva-to-iast" | "iast-to-deva";
export type ScriptMirrorScope = "document" | "marked";
export type ScriptMirrorLanguage = "auto" | TransliterationLanguage;

export interface ScriptMirrorOptions {
  direction: ScriptMirrorDirection;
  scope: ScriptMirrorScope;
  language?: ScriptMirrorLanguage;
}

export interface ScriptMirrorResult {
  markdown: string;
  resolvedDirection: ScriptMirrorResolvedDirection;
  resolvedLanguage: TransliterationLanguage;
}

type ChevronState = "《" | "⟪" | null;

interface PendingChunk {
  cacheKey: string;
  chunk: string;
  dir: ScriptMirrorResolvedDirection;
  lang: TransliterationLanguage;
}

type LinePart = string | PendingChunk;

const DEVA_CHAR_RE = /[\u0900-\u097F\uA8E0-\uA8FF\u1CD0-\u1CFF]/g;
const LATIN_CHAR_RE = /[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/g;
const IAST_DIACRITIC_RE = /[āīūṛṝḷḹṅñṭḍṇśṣṃḥṁĀĪŪṚṜḶḸṄÑṬḌṆŚṢṂḤṀ]/g;

const EXPLICIT_SCRIPT_CONTAINERS = new Set(["sa", "hi", "iast"]);

// Bounded cross-run LRU cache so incremental edits reuse unchanged chunks without extra IPC roundtrips
const SCRIPT_MIRROR_LRU_LIMIT = 2000;
const scriptMirrorLruCache = new Map<string, string>();

function getCachedChunk(key: string): string | undefined {
  const hit = scriptMirrorLruCache.get(key);
  if (hit !== undefined) {
    scriptMirrorLruCache.delete(key);
    scriptMirrorLruCache.set(key, hit);
  }
  return hit;
}

function setCachedChunk(key: string, value: string): void {
  if (scriptMirrorLruCache.has(key)) {
    scriptMirrorLruCache.delete(key);
  }
  scriptMirrorLruCache.set(key, value);
  if (scriptMirrorLruCache.size > SCRIPT_MIRROR_LRU_LIMIT) {
    const oldest = scriptMirrorLruCache.keys().next().value;
    if (oldest !== undefined) {
      scriptMirrorLruCache.delete(oldest);
    }
  }
}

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
 * When `scope === "marked"`, evaluates only text inside 《...》, ⟪...⟫, and ::: sa|hi|iast blocks.
 */
export function detectScriptMirrorDirection(
  source: string,
  scope: ScriptMirrorScope = "document",
): ScriptMirrorResolvedDirection {
  if (!source) return "iast-to-deva";

  if (scope === "marked") {
    let markedDevaCount = 0;
    let markedLatinCount = 0;
    scanDocumentLines(source, {
      scope: "marked",
      resolvedLanguage: "sa",
      splitPrefix: true,
      collectLines: false,
      onConvertibleSpan: (raw) => {
        markedDevaCount += countMatches(raw, DEVA_CHAR_RE);
        markedLatinCount += countMatches(raw, LATIN_CHAR_RE);
      },
    });
    if (markedDevaCount === 0) return "iast-to-deva";
    if (markedLatinCount === 0) return "deva-to-iast";
    return markedDevaCount >= markedLatinCount
      ? "deva-to-iast"
      : "iast-to-deva";
  }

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
 * Detects the document transliteration language (`"hi"` or `"sa"`) from YAML frontmatter.
 */
export function detectDocumentLanguage(
  source: string,
): TransliterationLanguage {
  if (!source) return "sa";
  const lines = source.split("\n");
  if (lines.length === 0 || !/^\s*---\s*$/.test(lines[0])) {
    return "sa";
  }

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(?:---|\.\.\.)\s*$/.test(line)) {
      break;
    }
    const match = line.match(
      /^\s*(?:lang|language)\s*:\s*["']?(hi|hindi|sa|sanskrit)["']?\s*$/i,
    );
    if (match) {
      const val = match[1].toLowerCase();
      return val === "hi" || val === "hindi" ? "hi" : "sa";
    }
  }

  return "sa";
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

  // Heading prefix (also handles blockquoted headings like `> # Title`)
  const heading = line.slice(pos).match(/^\s*#{1,6}[ \t]+/);
  if (heading) {
    pos += heading[0].length;
  }

  return {
    prefix: line.slice(0, pos),
    rest: line.slice(pos),
  };
}

interface InlineScanContext {
  scope: ScriptMirrorScope;
  inExplicitScriptBlock: boolean;
  inChevron: ChevronState;
  isTableRow: boolean;
  onConvertibleSpan: (raw: string, out: LinePart[]) => void;
}

/**
 * Synchronously collects inline Markdown parts and deferred transliteration chunks while
 * preserving directives, attributes, entities, code, math, links, HTML exclusions,
 * formatting markers, and multi-line chevron boundaries.
 */
function collectInlineParts(text: string, ctx: InlineScanContext): LinePart[] {
  if (!text) return [];

  const out: LinePart[] = [];
  let plainStart = 0;
  let i = 0;

  function flushPlain(end: number) {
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

    ctx.onConvertibleSpan(raw, out);
  }

  while (i < text.length) {
    const ch = text[i];

    // 1. Escaped character (\*, \[, \$, etc.)
    if (ch === "\\" && i + 1 < text.length) {
      flushPlain(i);
      out.push(text.slice(i, i + 2));
      i += 2;
      plainStart = i;
      continue;
    }

    // 2. Inline directives from markdown-it-extensible (:br, :de[...], :name[...], :indent)
    if (ch === ":") {
      const slice = text.slice(i);
      const prevChar = i > 0 ? text[i - 1] : "";

      if (prevChar !== ":" && /^:br(?![a-zA-Z_])/.test(slice)) {
        flushPlain(i);
        out.push(":br");
        i += 3;
        plainStart = i;
        continue;
      }

      const validBoundary = i === 0 || !/[\w:-]/.test(prevChar);
      if (validBoundary) {
        if (/^:indent(?!\w)/.test(slice)) {
          flushPlain(i);
          out.push(":indent");
          i += 7;
          plainStart = i;
          continue;
        }
        const dirMatch = slice.match(/^:([a-zA-Z][a-zA-Z0-9_-]*)\[/);
        if (dirMatch) {
          const dirName = dirMatch[1];
          const bracketStart = i + dirMatch[0].length;
          const closeIdx = findMatchingBracket(text, bracketStart);
          if (closeIdx !== -1) {
            flushPlain(i);
            const inner = text.slice(bracketStart, closeIdx);
            if (dirName === "de") {
              out.push(inner);
            } else {
              out.push(`:${dirName}[`);
              out.push(...collectInlineParts(inner, ctx));
              out.push("]");
            }
            i = closeIdx + 1;
            plainStart = i;
            continue;
          }
        }
      }
    }

    // 3. Inline code span (`...` / ``...``)
    if (ch === "`") {
      let tickLen = 1;
      while (i + tickLen < text.length && text[i + tickLen] === "`") {
        tickLen++;
      }
      const closeFence = "`".repeat(tickLen);
      const closeIdx = text.indexOf(closeFence, i + tickLen);
      if (closeIdx !== -1) {
        flushPlain(i);
        out.push(text.slice(i, closeIdx + tickLen));
        i = closeIdx + tickLen;
        plainStart = i;
        continue;
      }
    }

    // 4. Inline / single-line display math ($...$ / $$...$$)
    if (ch === "$") {
      const slice = text.slice(i);
      const mathMatch = slice.match(
        /^(\$\$[^$\n]+?\$\$|\$[^\s$\n](?:[^$\n]*[^\s$\n])?\$)/,
      );
      if (mathMatch) {
        flushPlain(i);
        out.push(mathMatch[0]);
        i += mathMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 5. markdown-it-attrs blocks ({#id .cls key=val})
    if (ch === "{") {
      const attrsMatch = text
        .slice(i)
        .match(
          /^\{(?:\s*(?:[#.][a-zA-Z0-9_-]+|[a-zA-Z0-9_-]+=(?:"[^"]*"|'[^']*'|[^\s}]+)))+\s*\}/,
        );
      if (attrsMatch) {
        flushPlain(i);
        out.push(attrsMatch[0]);
        i += attrsMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 6. HTML entities (&nbsp;, &#160;, &#xA0;)
    if (ch === "&") {
      const entityMatch = text
        .slice(i)
        .match(/^&(?:[a-zA-Z][a-zA-Z0-9]*|#\d+|#x[0-9a-fA-F]+);/);
      if (entityMatch) {
        flushPlain(i);
        out.push(entityMatch[0]);
        i += entityMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 7. HTML tags (plus full <span lang="de">...</span> exclusion element)
    if (ch === "<") {
      const slice = text.slice(i);
      const langDeEl = slice.match(
        /^<([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*\blang=(?:"de"|'de')[^>]*>.*?<\/\1>/i,
      );
      if (langDeEl) {
        flushPlain(i);
        out.push(langDeEl[0]);
        i += langDeEl[0].length;
        plainStart = i;
        continue;
      }
      const tagMatch = slice.match(/^(?:<!--.*?-->|<\/?[a-zA-Z][^>\n]*>)/);
      if (tagMatch) {
        flushPlain(i);
        out.push(tagMatch[0]);
        i += tagMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 8. Markdown image ![alt](url) -> keep verbatim
    if (ch === "!" && text[i + 1] === "[") {
      const imgMatch = text
        .slice(i)
        .match(/^!\[[^\]\n]*\]\((?:[^()\n]|\([^()\n]*\))*\)/);
      if (imgMatch) {
        flushPlain(i);
        out.push(imgMatch[0]);
        i += imgMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 9. Footnote reference [^id] -> keep verbatim
    if (ch === "[" && text[i + 1] === "^") {
      const fnRefMatch = text.slice(i).match(/^\[\^[^\]\n]+\]/);
      if (fnRefMatch) {
        flushPlain(i);
        out.push(fnRefMatch[0]);
        i += fnRefMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 10. Link target ](url) or ][ref] -> protect destination while link label stays convertible
    if (ch === "]") {
      const linkTargetMatch = text
        .slice(i)
        .match(/^\]\((?:[^()\n]|\([^()\n]*\))*\)|^\]\[[^\]\n]+\]/);
      if (linkTargetMatch) {
        flushPlain(i);
        out.push(linkTargetMatch[0]);
        i += linkTargetMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 11. Raw http(s) URL -> keep verbatim
    if (
      (ch === "h" || ch === "H") &&
      /^https?:\/\/[^\s<>()]+/i.test(text.slice(i))
    ) {
      const urlMatch = text.slice(i).match(/^https?:\/\/[^\s<>()]+/i);
      if (urlMatch) {
        flushPlain(i);
        out.push(urlMatch[0]);
        i += urlMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 12. Markdown emphasis / strikethrough markers
    if (ch === "*" || ch === "_" || ch === "~") {
      const markerMatch = text.slice(i).match(/^(\*{1,3}|_{1,3}|~~)/);
      if (markerMatch) {
        flushPlain(i);
        out.push(markerMatch[0]);
        i += markerMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 13. Table cell pipe separators on Markdown table rows (protect | from turning into danda ।)
    if (ctx.isTableRow && ch === "|") {
      const pipeMatch = text.slice(i).match(/^\|+/);
      if (pipeMatch) {
        flushPlain(i);
        out.push(pipeMatch[0]);
        i += pipeMatch[0].length;
        plainStart = i;
        continue;
      }
    }

    // 14. Citation chevrons 《...》 / ⟪...⟫ (track multi-line scope state)
    if (ch === "《" || ch === "⟪" || ch === "》" || ch === "⟫") {
      flushPlain(i);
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

  flushPlain(text.length);
  return out;
}

interface DocumentScanOptions {
  scope: ScriptMirrorScope;
  resolvedLanguage: TransliterationLanguage;
  splitPrefix: boolean;
  collectLines: boolean;
  onConvertibleSpan: (
    raw: string,
    out: LinePart[],
    activeLineLang: TransliterationLanguage,
  ) => void;
}

function scanDocumentLines(
  source: string,
  scanOpts: DocumentScanOptions,
): LinePart[][] {
  const lines = source.split("\n");
  let inFrontmatter = false;
  let inCodeFence = false;
  let codeFenceChar = "";
  let codeFenceLen = 0;
  let inMathBlock = false;
  const containerStack: string[] = [];
  let inChevron: ChevronState = null;

  const linePartsList: LinePart[][] = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];

    // 1. YAML Frontmatter
    if (idx === 0 && /^\s*---\s*$/.test(line)) {
      inFrontmatter = true;
      if (scanOpts.collectLines) linePartsList.push([line]);
      continue;
    }
    if (inFrontmatter) {
      if (/^\s*(?:---|\.\.\.)\s*$/.test(line)) {
        inFrontmatter = false;
      }
      if (scanOpts.collectLines) linePartsList.push([line]);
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
        if (scanOpts.collectLines) linePartsList.push([line]);
        continue;
      }
      if (
        char === codeFenceChar &&
        len >= codeFenceLen &&
        /^\s*(`{3,}|~{3,})\s*$/.test(line)
      ) {
        inCodeFence = false;
        if (scanOpts.collectLines) linePartsList.push([line]);
        continue;
      }
    }
    if (inCodeFence) {
      if (scanOpts.collectLines) linePartsList.push([line]);
      continue;
    }

    // 3. Display Math Blocks ($$ ... $$)
    if (/^\s*\$\$\s*$/.test(line)) {
      inMathBlock = !inMathBlock;
      if (scanOpts.collectLines) linePartsList.push([line]);
      continue;
    }
    if (inMathBlock) {
      if (scanOpts.collectLines) linePartsList.push([line]);
      continue;
    }

    // 4. Block Container Fences (::: ... / :::)
    if (/^\s*:{3,}\s*$/.test(line)) {
      if (containerStack.length > 0) {
        containerStack.pop();
      }
      inChevron = null;
      if (scanOpts.collectLines) linePartsList.push([line]);
      continue;
    }
    const containerOpenMatch = line.match(/^\s*:{3,}\s*([a-zA-Z0-9_-]+)/);
    if (containerOpenMatch) {
      containerStack.push(containerOpenMatch[1].toLowerCase());
      inChevron = null;
      if (scanOpts.collectLines) linePartsList.push([line]);
      continue;
    }

    // Excluded German block (::: de ... :::)
    if (containerStack.includes("de")) {
      if (scanOpts.collectLines) linePartsList.push([line]);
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
      if (scanOpts.collectLines) linePartsList.push([line]);
      continue;
    }

    const inExplicitScriptBlock = containerStack.some((name) =>
      EXPLICIT_SCRIPT_CONTAINERS.has(name),
    );
    let activeLineLang: TransliterationLanguage = scanOpts.resolvedLanguage;
    for (let k = containerStack.length - 1; k >= 0; k--) {
      if (containerStack[k] === "hi") {
        activeLineLang = "hi";
        break;
      }
      if (containerStack[k] === "sa") {
        activeLineLang = "sa";
        break;
      }
    }
    const isTableRow = /^\s*\|/.test(line);

    const ctx: InlineScanContext = {
      scope: scanOpts.scope,
      inExplicitScriptBlock,
      inChevron,
      isTableRow,
      onConvertibleSpan: (raw, out) =>
        scanOpts.onConvertibleSpan(raw, out, activeLineLang),
    };

    if (scanOpts.splitPrefix) {
      const { prefix, rest } = splitLinePrefix(line);
      const restParts = collectInlineParts(rest, ctx);
      inChevron = ctx.inChevron;
      if (scanOpts.collectLines) {
        linePartsList.push(prefix ? [prefix, ...restParts] : restParts);
      }
    } else {
      const parts = collectInlineParts(line, ctx);
      inChevron = ctx.inChevron;
      if (scanOpts.collectLines) {
        linePartsList.push(parts);
      }
    }
  }

  return linePartsList;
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
      ? detectScriptMirrorDirection(source, options.scope)
      : options.direction;

  const requestedLanguage = options.language ?? "sa";
  const resolvedLanguage: TransliterationLanguage =
    requestedLanguage === "auto"
      ? detectDocumentLanguage(source)
      : requestedLanguage;

  if (!source) {
    return {
      markdown: "",
      resolvedDirection,
      resolvedLanguage,
    };
  }

  const missingChunks = new Map<
    string,
    {
      chunk: string;
      dir: ScriptMirrorResolvedDirection;
      lang: TransliterationLanguage;
    }
  >();

  function queueChunk(
    chunk: string,
    dir: ScriptMirrorResolvedDirection,
    lang: TransliterationLanguage,
  ): LinePart {
    if (!chunk) return chunk;

    const hasConvertible =
      dir === "deva-to-iast"
        ? /[\u0900-\u097F\uA8E0-\uA8FF\u1CD0-\u1CFF]/.test(chunk)
        : /[\p{L}\p{M}|]/u.test(chunk);

    if (!hasConvertible) return chunk;

    const cacheKey = `${lang}:${dir}:${chunk}`;
    const cached = getCachedChunk(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    if (!missingChunks.has(cacheKey)) {
      missingChunks.set(cacheKey, { chunk, dir, lang });
    }
    return { cacheKey, chunk, dir, lang };
  }

  // Phase 1: Collect line tokens synchronously
  const linePartsList = scanDocumentLines(source, {
    scope: options.scope,
    resolvedLanguage,
    splitPrefix: resolvedDirection === "iast-to-deva",
    collectLines: true,
    onConvertibleSpan: (raw, out, activeLineLang) => {
      if (resolvedDirection === "deva-to-iast") {
        const runs = splitDevanagariRuns(raw);
        for (const run of runs) {
          if (run.isDevanagari) {
            out.push(queueChunk(run.text, "deva-to-iast", activeLineLang));
          } else {
            out.push(run.text);
          }
        }
        return;
      }

      out.push(queueChunk(raw, "iast-to-deva", activeLineLang));
    },
  });

  // Phase 2: Resolve all unique cache-miss chunks concurrently and keep local map + LRU
  const resolvedMap = new Map<string, string>();
  if (missingChunks.size > 0) {
    const resolvedEntries = await Promise.all(
      Array.from(missingChunks.entries()).map(
        async ([cacheKey, { chunk, dir, lang }]) => {
          const translated =
            dir === "deva-to-iast"
              ? await devanagariToIast(chunk, lang)
              : await iastToDevanagari(chunk, lang);
          return [cacheKey, translated] as const;
        },
      ),
    );
    for (const [cacheKey, translated] of resolvedEntries) {
      resolvedMap.set(cacheKey, translated);
      setCachedChunk(cacheKey, translated);
    }
  }

  // Phase 3: Reassemble lines synchronously preserving exact line count
  const markdown = linePartsList
    .map((parts) =>
      parts
        .map((part) =>
          typeof part === "string"
            ? part
            : (resolvedMap.get(part.cacheKey) ?? part.chunk),
        )
        .join(""),
    )
    .join("\n");

  return {
    markdown,
    resolvedDirection,
    resolvedLanguage,
  };
}
