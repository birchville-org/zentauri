import DOMPurify from "dompurify";
import katex from "katex";
import MarkdownIt from "markdown-it";
import markdownItAttrs from "markdown-it-attrs";
// @ts-ignore
import markdownItDeflist from "markdown-it-deflist";
// @ts-ignore
import * as extensiblePluginModule from "markdown-it-extensible";
// @ts-ignore
import markdownItFootnote from "markdown-it-footnote";
// @ts-ignore
import multimdTable from "markdown-it-multimd-table";
import { render as renderPele } from "pele";
import { adjustContainerNesting } from "./auto-repair";
import { hasDevanagari, splitDevanagariRuns } from "./devanagari";
import { recordRendererPerf } from "./perf";

type Token = Parameters<
  NonNullable<MarkdownIt["renderer"]["rules"]["fence"]>
>[0][number];

type StateInline = Parameters<
  MarkdownIt["inline"]["ruler"]["after"]
>[2] extends (state: infer S, ...args: never[]) => unknown
  ? S
  : any;

type StateBlock = Parameters<MarkdownIt["block"]["ruler"]["after"]>[2] extends (
  state: infer S,
  ...args: never[]
) => unknown
  ? S
  : any;

type StateCore = Parameters<MarkdownIt["core"]["ruler"]["push"]>[1] extends (
  state: infer S,
  ...args: never[]
) => unknown
  ? S
  : any;

interface ExtensibleModule {
  default?: (md: MarkdownIt, options?: unknown) => void;
  (md: MarkdownIt, options?: unknown): void;
}

const extensibleModule = extensiblePluginModule as unknown as ExtensibleModule;
const extensiblePlugin = extensibleModule.default || extensibleModule;

const URI_SCHEME_RE = /^[a-zA-Z][a-zA-Z\d+.-]*:/;
const ALLOWED_RENDERED_URI_SCHEME_RE = /^(?:https?|mailto|blob):/i;
const SAFE_DATA_IMAGE_URI_RE =
  /^data:image\/(?:png|jpeg|jpg|gif|webp|svg\+xml)(?:;charset=[^;]+)?;base64,[a-z0-9+/=]+$/i;

const ALLOWED_RENDERED_DATA_ATTRS = [
  "data-callout",
  "data-function-plot-source",
  "data-id",
  "data-jsxgraph-source",
  "data-local-asset-href",
  "data-local-asset-kind",
  "data-local-asset-url",
  "data-mermaid-source",
  "data-resolved-path",
  "data-source-line",
  "data-tag",
  "data-tikz-source",
  "data-zen-diagram-expanded",
  "data-zen-diagram-kind",
  "data-zen-diagram-source",
  "translate",
  "lang",
  "rowspan",
  "colspan",
  "tabindex",
  "loading",
  "decoding",
  "role",
  "aria-label",
  "aria-hidden",
  "scope",
];

let sanitizerHooksInstalled = false;
let purifiedInstance: any = null;

function getPurify(): any {
  if (purifiedInstance) return purifiedInstance;

  const raw =
    (DOMPurify as unknown as { default?: unknown }).default || DOMPurify;

  if (typeof (raw as any)?.sanitize === "function") {
    purifiedInstance = raw;
    return purifiedInstance;
  }
  if (typeof raw === "function") {
    const win =
      typeof window !== "undefined"
        ? window
        : typeof globalThis !== "undefined"
          ? (globalThis as unknown as { window?: Window }).window
          : null;
    if (win) {
      purifiedInstance = (raw as (w: Window) => unknown)(win);
      return purifiedInstance;
    }
  }
  return null;
}

function ensureSanitizerHooks(): void {
  if (sanitizerHooksInstalled) return;
  try {
    const purify = getPurify();
    if (purify && typeof purify.addHook === "function") {
      purify.addHook(
        "uponSanitizeAttribute",
        (
          _node: Element,
          data: { attrName: string; attrValue?: string; keepAttr?: boolean },
        ) => {
          if (
            data.attrName !== "href" &&
            data.attrName !== "src" &&
            data.attrName !== "xlink:href"
          ) {
            return;
          }
          const value = data.attrValue?.trim();
          if (value && URI_SCHEME_RE.test(value)) {
            const isAllowedScheme = ALLOWED_RENDERED_URI_SCHEME_RE.test(value);
            const isSafeDataUri = SAFE_DATA_IMAGE_URI_RE.test(value);
            if (!isAllowedScheme && !isSafeDataUri) {
              data.keepAttr = false;
            }
          }
        },
      );
      sanitizerHooksInstalled = true;
    } else if (typeof window !== "undefined") {
      console.warn("DOMPurify instance does not support addHook");
    }
  } catch (e) {
    console.warn("Could not install DOMPurify hook:", e);
  }
}

const MATHML_TAGS = [
  "annotation",
  "annotation-xml",
  "math",
  "mrow",
  "mi",
  "mn",
  "mo",
  "ms",
  "mspace",
  "mtext",
  "menclose",
  "merror",
  "mfenced",
  "frac",
  "mfrac",
  "mpadded",
  "mphantom",
  "mroot",
  "msqrt",
  "mstyle",
  "mmultiscripts",
  "mover",
  "munder",
  "munderover",
  "mtable",
  "mtr",
  "mtd",
  "semantics",
  "svg",
  "path",
  "use",
  "g",
  "line",
  "rect",
  "circle",
  "polygon",
  "polyline",
  "text",
  "tspan",
  "defs",
  "marker",
  "ellipse",
];

function sanitizeRenderedHtml(html: string): string {
  ensureSanitizerHooks();
  try {
    const purify = getPurify();
    if (!purify || typeof purify.sanitize !== "function") {
      return mdBasic.utils.escapeHtml(html);
    }
    return purify.sanitize(html, {
      ALLOW_DATA_ATTR: true,
      ALLOW_ARIA_ATTR: true,
      ADD_ATTR: ALLOWED_RENDERED_DATA_ATTRS,
      ADD_TAGS: MATHML_TAGS,
      FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select"],
    });
  } catch (e) {
    console.warn("DOMPurify sanitize failed:", e);
    return `<pre class="text-sm text-red-600">Sanitization error: ${mdBasic.utils.escapeHtml(String(e))}</pre>`;
  }
}

const MARKDOWN_RENDER_CACHE_LIMIT = 24;
const markdownRenderCache = new Map<string, string>();

// Custom KaTeX Math Plugin
export function katexMathPlugin(mdInstance: MarkdownIt) {
  // Inline math rule: $...$
  mdInstance.inline.ruler.after(
    "escape",
    "math_inline",
    (state: StateInline, silent: boolean) => {
      if (state.src.charCodeAt(state.pos) !== 0x24 /* $ */) return false;
      if (state.src.charCodeAt(state.pos + 1) === 0x24 /* $$ */) return false;

      const start = state.pos + 1;
      if (
        state.src.charCodeAt(start) === 0x20 ||
        state.src.charCodeAt(start) === 0x09
      ) {
        return false;
      }

      let match = start;
      let found = false;

      while (match < state.src.length) {
        match = state.src.indexOf("$", match);
        if (match === -1) break;

        const slice = state.src.slice(start, match);
        if (slice.includes("\n\n")) {
          return false;
        }

        let backslashCount = 0;
        let idx = match - 1;
        while (idx >= start && state.src.charCodeAt(idx) === 0x5c /* \ */) {
          backslashCount++;
          idx--;
        }

        if (backslashCount % 2 === 1) {
          match++;
          continue;
        }

        if (
          state.src.charCodeAt(match - 1) === 0x20 ||
          state.src.charCodeAt(match - 1) === 0x09
        ) {
          match++;
          continue;
        }

        found = true;
        break;
      }

      if (!found || match === -1) return false;
      const content = state.src.slice(start, match);

      if (!silent) {
        const token = state.push("math_inline", "math", 0);
        token.content = content;
      }

      state.pos = match + 1;
      return true;
    },
  );

  // Block math rule: $$...$$
  mdInstance.block.ruler.after(
    "blockquote",
    "math_block",
    (
      state: StateBlock,
      startLine: number,
      endLine: number,
      silent: boolean,
    ) => {
      const startPos = state.bMarks[startLine] + state.tShift[startLine];
      const maxPos = state.eMarks[startLine];

      if (startPos + 2 > maxPos) return false;
      if (state.src.slice(startPos, startPos + 2) !== "$$") return false;

      let nextLine = startLine;
      let content = "";

      const restOfLine = state.src.slice(startPos + 2, maxPos).trim();
      if (restOfLine.endsWith("$$") && restOfLine.length >= 2) {
        content = restOfLine.slice(0, -2);
        nextLine = startLine;
      } else {
        let foundEnd = false;
        const lines: string[] = [];
        if (restOfLine) lines.push(restOfLine);

        while (++nextLine < endLine) {
          const lineStart = state.bMarks[nextLine] + state.tShift[nextLine];
          const lineEnd = state.eMarks[nextLine];
          const lineText = state.src.slice(lineStart, lineEnd).trim();

          if (lineText === "$$" || lineText.endsWith("$$")) {
            foundEnd = true;
            if (lineText !== "$$") {
              lines.push(lineText.slice(0, -2).trim());
            }
            break;
          }
          lines.push(lineText);
        }

        if (!foundEnd) return false;
        content = lines.join("\n");
      }

      if (!silent) {
        const token = state.push("math_block", "math", 0);
        token.block = true;
        token.content = content;
        token.map = [startLine, nextLine + 1];
      }

      state.line = nextLine + 1;
      return true;
    },
  );

  // Renderers
  mdInstance.renderer.rules.math_inline = (tokens: Token[], idx: number) => {
    try {
      return katex.renderToString(tokens[idx].content, {
        displayMode: false,
        throwOnError: false,
      });
    } catch (_err) {
      return `<span class="text-red-500 font-mono">${mdInstance.utils.escapeHtml(tokens[idx].content)}</span>`;
    }
  };

  mdInstance.renderer.rules.math_block = (
    tokens: Token[],
    idx: number,
    _options: any,
    env: any,
  ) => {
    const token = tokens[idx];
    const lineAttr =
      env?.sourceLines && token.map
        ? ` data-source-line="${token.map[0] + 1}"`
        : "";
    try {
      return `<div class="katex-block my-4 flex justify-center"${lineAttr}>${katex.renderToString(token.content, { displayMode: true, throwOnError: false })}</div>`;
    } catch (_err) {
      return `<pre class="text-red-500 font-mono"${lineAttr}>${mdInstance.utils.escapeHtml(token.content)}</pre>`;
    }
  };
}

function setupFenceRule(mdInstance: MarkdownIt) {
  const defaultFence = mdInstance.renderer.rules.fence;
  mdInstance.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const info = token.info.trim();
    const lineAttr =
      env?.sourceLines && token.map
        ? ` data-source-line="${token.map[0] + 1}"`
        : "";
    if (info === "mermaid") {
      const code = token.content.trim();
      if (!code) {
        return `<pre class="mermaid"${lineAttr} tabindex="0" role="region" aria-label="Mermaid Diagram"></pre>`;
      }
      try {
        const result = renderPele(code);
        return `<div class="mermaid-diagram flex justify-center my-4"${lineAttr} role="region" aria-label="Mermaid Diagram" data-mermaid-source="${mdInstance.utils.escapeHtml(code)}">${result.svg}</div>`;
      } catch (_err) {
        return `<pre class="mermaid mermaid-error text-red-500 font-mono"${lineAttr} tabindex="0" role="region" aria-label="Mermaid Diagram Error" data-mermaid-source="${mdInstance.utils.escapeHtml(code)}">${mdInstance.utils.escapeHtml(code)}</pre>`;
      }
    }
    if (info === "math" || info === "katex") {
      try {
        return `<div class="katex-block my-4 flex justify-center"${lineAttr} role="region" aria-label="Math Formula">${katex.renderToString(token.content.trim(), { displayMode: true, throwOnError: false })}</div>`;
      } catch (_err) {
        return `<pre class="text-red-500 font-mono"${lineAttr} tabindex="0">${mdInstance.utils.escapeHtml(token.content)}</pre>`;
      }
    }
    const rendered = defaultFence
      ? defaultFence(tokens, idx, options, env, self)
      : "";
    return rendered.replace(/^<pre(?:\s|>)/, '<pre tabindex="0" ');
  };
}

function setupImageRule(mdInstance: MarkdownIt) {
  const defaultImage =
    mdInstance.renderer.rules.image ||
    ((tokens, idx, options, _env, self) =>
      self.renderToken(tokens, idx, options));

  mdInstance.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    if (!token.attrGet("loading")) {
      token.attrSet("loading", "lazy");
    }
    if (!token.attrGet("decoding")) {
      token.attrSet("decoding", "async");
    }
    return defaultImage(tokens, idx, options, env, self);
  };
}

function setupSourceLines(mdInstance: MarkdownIt) {
  mdInstance.core.ruler.push("inject_source_lines", (state) => {
    if (!state.env?.sourceLines) return true;

    for (const token of state.tokens) {
      if (
        token.map &&
        (token.type.endsWith("_open") ||
          token.type === "fence" ||
          token.type === "code_block" ||
          token.type === "hr" ||
          token.type === "math_block")
      ) {
        token.attrSet("data-source-line", String(token.map[0] + 1));
      }
    }
    return true;
  });
}

type InlineAtom =
  | { kind: "open"; raw: string; sourceChildIdx: number }
  | { kind: "close"; raw: string; sourceChildIdx: number }
  | { kind: "text"; content: string; sourceChildIdx: number }
  | { kind: "token"; token: Token; sourceChildIdx: number };

const CHEVRON_ATOM_RE = /([⟪《]|[⟫⟩》](?:\s*\|\|?)?)/g;
const OPEN_CHEVRON_CHAR_RE = /[⟪《]/;
const CLOSE_CHEVRON_CHAR_RE = /[⟫⟩》]/;

function isMatchingChevronCloser(openRaw: string, closeRaw: string): boolean {
  const closeChar = closeRaw[0];
  if (openRaw === "《") return closeChar === "》" || closeChar === "⟩";
  if (openRaw === "⟪") return closeChar === "⟫" || closeChar === "⟩";
  return false;
}

function createSanskritSpanTokens(state: StateCore): {
  open: Token;
  close: Token;
} {
  const open = new state.Token("span_open", "span", 1);
  open.attrs = [
    ["class", "sanskrit-dev"],
    ["translate", "no"],
    ["lang", "sa"],
  ];
  const close = new state.Token("span_close", "span", -1);
  return { open, close };
}

function makeTextToken(state: StateCore, content: string): Token {
  const token = new state.Token("text", "", 0);
  token.content = content;
  return token;
}

function pushDevanagariSegmentedText(
  out: Token[],
  content: string,
  state: StateCore,
): void {
  const runs = splitDevanagariRuns(content);
  for (const run of runs) {
    if (!run.text) continue;
    if (run.isDevanagari) {
      const { open, close } = createSanskritSpanTokens(state);
      out.push(open, makeTextToken(state, run.text), close);
    } else {
      out.push(makeTextToken(state, run.text));
    }
  }
}

const SCHOLARLY_TABLE_RE =
  /([⟪《][^⟫⟩》]+[⟫⟩》](?:\s*\|\|?)?|(?<![\w:-]):[a-zA-Z][a-zA-Z0-9_-]*\[(?:[^[\]]|\[[^[\]]*\])*\]|(?<!:):br(?![a-zA-Z_])|(?<![\w:-]):indent(?!\w))/;
const SCHOLARLY_NORMAL_RE =
  /([⟪《][^⟫⟩》]+[⟫⟩》](?:\s*\|\|?)?|(?<![\w:-]):[a-zA-Z][a-zA-Z0-9_-]*\[(?:[^[\]]|\[[^[\]]*\])*\])/;
const SCHOLARLY_CHEVRON_FULL_RE = /^[⟪《].*[⟫⟩》](?:\s*\|\|?)?$/;
const SCHOLARLY_DIRECTIVE_RE =
  /^:[a-zA-Z][a-zA-Z0-9_-]*\[(?:[^[\]]|\[[^[\]]*\])*\]$/;

function extractScholarlyChevronMatches(
  content: string,
  insideTable: boolean,
  out: string[],
): void {
  const re = insideTable ? SCHOLARLY_TABLE_RE : SCHOLARLY_NORMAL_RE;
  if (!re.test(content)) return;
  const parts = content.split(re);
  for (const part of parts) {
    if (!part) continue;
    if (SCHOLARLY_CHEVRON_FULL_RE.test(part)) {
      out.push(part);
    } else if (SCHOLARLY_DIRECTIVE_RE.test(part)) {
      const bracketPos = part.indexOf("[");
      extractScholarlyChevronMatches(
        part.slice(bracketPos + 1, -1),
        insideTable,
        out,
      );
    }
  }
}

function isSanskritDevSpanOpen(token: Token | undefined): boolean {
  return (
    token?.type === "span_open" && token.attrGet?.("class") === "sanskrit-dev"
  );
}

function stripOuterChevronsLiteral(raw: string): string {
  const m = raw.match(/^[⟪《]([\s\S]*?)[⟫⟩》](\s*\|\|?)?$/);
  return m ? `${m[1]}${m[2] ?? ""}` : raw;
}

function stripClosingChevronChar(closeRaw: string): string {
  return closeRaw.replace(/^[⟫⟩》]/, "");
}

function reconcileCapturedScholarlySpans(
  inlineToken: Token,
  capturedQueue: string[] | undefined,
  state: StateCore,
): void {
  const children = inlineToken.children;
  if (!children || !capturedQueue || capturedQueue.length === 0) return;

  const nextChildren: Token[] = [];
  let i = 0;
  let changed = false;

  while (i < children.length) {
    const child = children[i];
    if (
      isSanskritDevSpanOpen(child) &&
      children[i + 1]?.type === "text" &&
      children[i + 2]?.type === "span_close"
    ) {
      const rawOriginal = capturedQueue.shift();
      const innerText = children[i + 1].content;
      changed = true;
      if (!hasDevanagari(rawOriginal ?? innerText)) {
        pushMergedText(
          nextChildren,
          state,
          stripOuterChevronsLiteral(rawOriginal ?? innerText),
        );
      } else {
        pushDevanagariSegmentedText(nextChildren, innerText, state);
      }
      i += 3;
      continue;
    }
    if (child.type === "text") {
      pushMergedText(nextChildren, state, child.content);
    } else {
      nextChildren.push(child);
    }
    i++;
  }

  if (changed) {
    inlineToken.children = nextChildren;
  }
}

function splitInlineChildrenToAtoms(children: Token[]): InlineAtom[] {
  const atoms: InlineAtom[] = [];
  for (let childIdx = 0; childIdx < children.length; childIdx++) {
    const child = children[childIdx];
    if (child.type !== "text") {
      atoms.push({ kind: "token", token: child, sourceChildIdx: childIdx });
      continue;
    }

    const parts = child.content.split(CHEVRON_ATOM_RE);
    for (const part of parts) {
      if (!part) continue;
      if (part === "《" || part === "⟪") {
        atoms.push({ kind: "open", raw: part, sourceChildIdx: childIdx });
      } else if (/^[⟫⟩》](?:\s*\|\|?)?$/.test(part)) {
        atoms.push({ kind: "close", raw: part, sourceChildIdx: childIdx });
      } else {
        atoms.push({ kind: "text", content: part, sourceChildIdx: childIdx });
      }
    }
  }
  return atoms;
}

function pushMergedText(out: Token[], state: StateCore, content: string): void {
  if (!content) return;
  const last = out[out.length - 1];
  if (last && last.type === "text") {
    last.content += content;
  } else {
    out.push(makeTextToken(state, content));
  }
}

function pushAtomAsToken(
  out: Token[],
  atom: InlineAtom,
  state: StateCore,
): void {
  if (atom.kind === "token") {
    out.push(atom.token);
    return;
  }
  const content = atom.kind === "text" ? atom.content : atom.raw;
  pushMergedText(out, state, content);
}

function resolveChevronDanda(
  innerAtoms: InlineAtom[],
  closeRaw: string,
): { adjustedAtoms: InlineAtom[] } {
  const outsideMatch = closeRaw.match(/^[⟫⟩》](\s*)(\|\|?)$/);
  let dandaSuffix = "";
  let adjusted = innerAtoms;

  if (outsideMatch) {
    const danda = outsideMatch[2] === "||" ? "॥" : "।";
    dandaSuffix = `${outsideMatch[1]}${danda}`;
  } else if (innerAtoms.length > 0) {
    const lastIdx = innerAtoms.length - 1;
    const last = innerAtoms[lastIdx];
    if (last.kind === "text") {
      const insideMatch = last.content.match(/(\s*)(\|\|?)$/);
      if (insideMatch) {
        const danda = insideMatch[2] === "||" ? "॥" : "।";
        const trimmed = last.content.slice(0, -insideMatch[0].length);
        adjusted = innerAtoms.slice();
        if (trimmed) {
          adjusted[lastIdx] = { ...last, content: trimmed };
        } else {
          adjusted.pop();
        }
        dandaSuffix = `${insideMatch[1]}${danda}`;
      }
    }
  }

  if (dandaSuffix) {
    const updated = adjusted === innerAtoms ? innerAtoms.slice() : adjusted;
    const lastIdx = updated.length - 1;
    if (lastIdx >= 0 && updated[lastIdx].kind === "text") {
      const prev = updated[lastIdx] as Extract<InlineAtom, { kind: "text" }>;
      updated[lastIdx] = { ...prev, content: prev.content + dandaSuffix };
    } else {
      updated.push({ kind: "text", content: dandaSuffix, sourceChildIdx: -1 });
    }
    return { adjustedAtoms: updated };
  }

  return { adjustedAtoms: adjusted };
}

function atomsHaveDevanagari(atoms: InlineAtom[]): boolean {
  for (const atom of atoms) {
    if (atom.kind === "text" && hasDevanagari(atom.content)) {
      return true;
    }
  }
  return false;
}

function emitSegmentedAtoms(
  out: Token[],
  atoms: InlineAtom[],
  state: StateCore,
): void {
  for (const atom of atoms) {
    if (atom.kind === "token") {
      out.push(atom.token);
      continue;
    }
    const content = atom.kind === "text" ? atom.content : atom.raw;
    if (content) {
      pushDevanagariSegmentedText(out, content, state);
    }
  }
}

function rewriteCrossTokenChevronsInInline(
  inlineToken: Token,
  state: StateCore,
): void {
  const children = inlineToken.children;
  if (!children || children.length === 0) return;

  let hasOpen = false;
  let hasClose = false;
  for (const child of children) {
    if (child.type !== "text") continue;
    if (OPEN_CHEVRON_CHAR_RE.test(child.content)) hasOpen = true;
    if (CLOSE_CHEVRON_CHAR_RE.test(child.content)) hasClose = true;
  }
  if (!hasOpen || !hasClose) return;

  const atoms = splitInlineChildrenToAtoms(children);
  const nextChildren: Token[] = [];
  let depth = 0;
  let idx = 0;
  let changed = false;

  while (idx < atoms.length) {
    const atom = atoms[idx];
    if (atom.kind === "token") {
      depth += atom.token.nesting;
      nextChildren.push(atom.token);
      idx++;
      continue;
    }

    if (atom.kind === "open") {
      let scanDepth = depth;
      let matchIdx = -1;

      for (let j = idx + 1; j < atoms.length; j++) {
        const candidate = atoms[j];
        if (candidate.kind === "token") {
          scanDepth += candidate.token.nesting;
          if (scanDepth < depth) break;
          continue;
        }
        if (scanDepth !== depth) continue;
        if (
          candidate.kind === "open" &&
          candidate.sourceChildIdx !== atom.sourceChildIdx
        ) {
          break;
        }
        if (
          candidate.kind === "close" &&
          isMatchingChevronCloser(atom.raw, candidate.raw)
        ) {
          matchIdx = j;
          break;
        }
      }

      if (matchIdx !== -1) {
        const closeAtom = atoms[matchIdx];
        if (closeAtom.kind === "close") {
          const rawInner = atoms.slice(idx + 1, matchIdx);
          // Leave same-token pairs untouched (mdTypst / already reconciled by Pass 0);
          // strip delimiters on cross-token non-Devanāgarī spans without Devanāgarī font or danda conversion
          if (atom.sourceChildIdx === closeAtom.sourceChildIdx) {
            for (let k = idx; k <= matchIdx; k++) {
              pushAtomAsToken(nextChildren, atoms[k], state);
            }
          } else if (!atomsHaveDevanagari(rawInner)) {
            changed = true;
            for (const innerAtom of rawInner) {
              pushAtomAsToken(nextChildren, innerAtom, state);
            }
            const trailing = stripClosingChevronChar(closeAtom.raw);
            pushMergedText(nextChildren, state, trailing);
          } else {
            changed = true;
            const { adjustedAtoms } = resolveChevronDanda(
              rawInner,
              closeAtom.raw,
            );
            emitSegmentedAtoms(nextChildren, adjustedAtoms, state);
          }
          idx = matchIdx + 1;
          continue;
        }
      }
    }

    pushAtomAsToken(nextChildren, atom, state);
    idx++;
  }

  if (changed) {
    inlineToken.children = nextChildren;
  }
}

function findUnmatchedDepthZeroChevron(
  inlineToken: Token,
  targetKind: "open" | "close",
  matchOpenRaw?: string,
): { atomIndex: number; atoms: InlineAtom[] } | null {
  const children = inlineToken.children;
  if (!children || children.length === 0) return null;

  const atoms = splitInlineChildrenToAtoms(children);
  let depth = 0;

  if (targetKind === "open") {
    let lastOpen: { atomIndex: number; raw: string } | null = null;
    for (let i = 0; i < atoms.length; i++) {
      const atom = atoms[i];
      if (atom.kind === "token") {
        depth += atom.token.nesting;
        continue;
      }
      if (depth !== 0) continue;
      if (atom.kind === "open") {
        lastOpen = { atomIndex: i, raw: atom.raw };
      } else if (
        atom.kind === "close" &&
        lastOpen &&
        isMatchingChevronCloser(lastOpen.raw, atom.raw)
      ) {
        lastOpen = null;
      }
    }
    return lastOpen ? { atomIndex: lastOpen.atomIndex, atoms } : null;
  }

  let i = 0;
  while (i < atoms.length) {
    const atom = atoms[i];
    if (atom.kind === "token") {
      depth += atom.token.nesting;
      i++;
      continue;
    }
    if (depth !== 0) {
      i++;
      continue;
    }
    if (atom.kind === "open") {
      // Allow balanced same-token non-Devanāgarī chevrons inside closing paragraph,
      // but abort if an unmatched opener begins a new outer span
      let sameTokenClose = -1;
      for (let k = i + 1; k < atoms.length; k++) {
        const cand = atoms[k];
        if (cand.sourceChildIdx !== atom.sourceChildIdx) break;
        if (
          cand.kind === "close" &&
          isMatchingChevronCloser(atom.raw, cand.raw)
        ) {
          sameTokenClose = k;
          break;
        }
      }
      if (sameTokenClose === -1) return null;
      i = sameTokenClose + 1;
      continue;
    }
    if (
      atom.kind === "close" &&
      (!matchOpenRaw || isMatchingChevronCloser(matchOpenRaw, atom.raw))
    ) {
      return { atomIndex: i, atoms };
    }
    i++;
  }
  return null;
}

function paragraphHasDevanagari(inlineToken: Token): boolean {
  for (const child of inlineToken.children || []) {
    if (child.type === "text" && hasDevanagari(child.content)) {
      return true;
    }
  }
  return false;
}

function segmentAllParagraphText(inlineToken: Token, state: StateCore): void {
  const children = inlineToken.children;
  if (!children || children.length === 0) return;

  const nextChildren: Token[] = [];
  for (const child of children) {
    if (child.type === "text" && child.content) {
      pushDevanagariSegmentedText(nextChildren, child.content, state);
    } else {
      nextChildren.push(child);
    }
  }
  inlineToken.children = nextChildren;
}

function rewriteCrossParagraphChevrons(state: StateCore): void {
  const tokens = state.tokens;
  let i = 0;

  while (i < tokens.length) {
    if (
      tokens[i].type !== "paragraph_open" ||
      tokens[i + 1]?.type !== "inline" ||
      tokens[i + 2]?.type !== "paragraph_close"
    ) {
      i++;
      continue;
    }

    const baseLevel = tokens[i].level;
    const paraInlineIndices: number[] = [];
    let j = i;
    while (
      j + 2 < tokens.length &&
      tokens[j].type === "paragraph_open" &&
      tokens[j].level === baseLevel &&
      tokens[j + 1].type === "inline" &&
      tokens[j + 2].type === "paragraph_close"
    ) {
      paraInlineIndices.push(j + 1);
      j += 3;
    }

    let p = 0;
    while (p < paraInlineIndices.length) {
      const startInline = tokens[paraInlineIndices[p]];
      const openInfo = findUnmatchedDepthZeroChevron(startInline, "open");
      if (!openInfo) {
        p++;
        continue;
      }

      const openAtom = openInfo.atoms[openInfo.atomIndex];
      if (openAtom.kind !== "open") {
        p++;
        continue;
      }

      let endParaPos = -1;
      let closeInfo: { atomIndex: number; atoms: InlineAtom[] } | null = null;
      for (let q = p + 1; q < paraInlineIndices.length; q++) {
        const candidateInline = tokens[paraInlineIndices[q]];
        const foundClose = findUnmatchedDepthZeroChevron(
          candidateInline,
          "close",
          openAtom.raw,
        );
        if (foundClose) {
          endParaPos = q;
          closeInfo = foundClose;
          break;
        }
        if (findUnmatchedDepthZeroChevron(candidateInline, "open")) {
          break;
        }
      }

      if (endParaPos === -1 || !closeInfo) {
        p++;
        continue;
      }

      const closeAtom = closeInfo.atoms[closeInfo.atomIndex];
      if (closeAtom.kind !== "close") {
        p++;
        continue;
      }

      const startTailAtoms = openInfo.atoms.slice(openInfo.atomIndex + 1);
      const endHeadAtoms = closeInfo.atoms.slice(0, closeInfo.atomIndex);
      let containsDeva =
        atomsHaveDevanagari(startTailAtoms) ||
        atomsHaveDevanagari(endHeadAtoms);
      if (!containsDeva) {
        for (let m = p + 1; m < endParaPos; m++) {
          if (paragraphHasDevanagari(tokens[paraInlineIndices[m]])) {
            containsDeva = true;
            break;
          }
        }
      }

      // Non-Devanāgarī multi-paragraph chevrons strip outer delimiters without sanskrit-dev or danda conversion
      if (!containsDeva) {
        const startChildren: Token[] = [];
        for (let k = 0; k < openInfo.atomIndex; k++) {
          pushAtomAsToken(startChildren, openInfo.atoms[k], state);
        }
        for (const tailAtom of startTailAtoms) {
          pushAtomAsToken(startChildren, tailAtom, state);
        }
        startInline.children = startChildren;

        const endInline = tokens[paraInlineIndices[endParaPos]];
        const endChildren: Token[] = [];
        for (const headAtom of endHeadAtoms) {
          pushAtomAsToken(endChildren, headAtom, state);
        }
        const trailingClose = stripClosingChevronChar(closeAtom.raw);
        pushMergedText(endChildren, state, trailingClose);
        for (let k = closeInfo.atomIndex + 1; k < closeInfo.atoms.length; k++) {
          pushAtomAsToken(endChildren, closeInfo.atoms[k], state);
        }
        endInline.children = endChildren;

        p = endParaPos;
        continue;
      }

      // 1. Opening paragraph: preserve atoms before opener, segment Devanāgarī runs after opener
      const startChildren: Token[] = [];
      for (let k = 0; k < openInfo.atomIndex; k++) {
        pushAtomAsToken(startChildren, openInfo.atoms[k], state);
      }
      emitSegmentedAtoms(startChildren, startTailAtoms, state);
      startInline.children = startChildren;

      // 2. Intermediate paragraphs: keep inside own <p>, segment Devanāgarī runs only
      for (let m = p + 1; m < endParaPos; m++) {
        segmentAllParagraphText(tokens[paraInlineIndices[m]], state);
      }

      // 3. Closing paragraph: resolve danda + segment Devanāgarī before closer, keep tail literal
      const endInline = tokens[paraInlineIndices[endParaPos]];
      const { adjustedAtoms: resolvedEndHead } = resolveChevronDanda(
        endHeadAtoms,
        closeAtom.raw,
      );
      const endChildren: Token[] = [];
      emitSegmentedAtoms(endChildren, resolvedEndHead, state);
      for (let k = closeInfo.atomIndex + 1; k < closeInfo.atoms.length; k++) {
        pushAtomAsToken(endChildren, closeInfo.atoms[k], state);
      }
      endInline.children = endChildren;

      p = endParaPos;
    }

    i = j;
  }
}

export function multilineSanskritPlugin(mdInstance: MarkdownIt): void {
  const capturedByInline = new WeakMap<Token, string[]>();

  try {
    mdInstance.core.ruler.before(
      "scholarly_fixes",
      "capture_scholarly_chevrons",
      (state) => {
        let insideTable = false;
        for (const token of state.tokens) {
          if (token.type === "table_open") {
            insideTable = true;
          } else if (token.type === "table_close") {
            insideTable = false;
          }
          if (token.type !== "inline" || !token.children) continue;

          const queue: string[] = [];
          for (const child of token.children) {
            if (child.type === "text") {
              extractScholarlyChevronMatches(child.content, insideTable, queue);
            }
          }
          if (queue.length > 0) {
            capturedByInline.set(token, queue);
          }
        }
        return true;
      },
    );
  } catch {
    // scholarly_fixes is not registered on basic/typst instances
  }

  mdInstance.core.ruler.push("multiline_sanskrit_chevrons", (state) => {
    for (const token of state.tokens) {
      if (token.type !== "inline") continue;
      reconcileCapturedScholarlySpans(
        token,
        capturedByInline.get(token),
        state,
      );
      rewriteCrossTokenChevronsInInline(token, state);
    }
    rewriteCrossParagraphChevrons(state);
    return true;
  });
}

function createBaseMarkdownIt(): MarkdownIt {
  const instance = new MarkdownIt({ html: true })
    .use(multimdTable, {
      multiline: true,
      rowspan: true,
      headerless: true,
      multibody: true,
      autolabel: true,
    })
    .use(markdownItAttrs)
    .use(markdownItFootnote)
    .use(markdownItDeflist)
    .use(katexMathPlugin);

  setupFenceRule(instance);
  setupImageRule(instance);
  setupSourceLines(instance);
  return instance;
}

import { BLOCK_CONTAINERS, REGISTERED_CONTAINER_NAMES } from "./containers";
export { BLOCK_CONTAINERS, REGISTERED_CONTAINER_NAMES } from "./containers";

const mdBasic = createBaseMarkdownIt();
const mdExtended = createBaseMarkdownIt()
  .use(extensiblePlugin, {
    injectStyles: false,
    configFile: false,
    autoNesting: false,
    blockContainers: BLOCK_CONTAINERS,
  })
  .use(multilineSanskritPlugin);

export function normalizeMarkdownSource(
  src: string,
  extensionsEnabled: boolean,
): string {
  const lines = src.split("\n");
  let inCodeFence = false;
  let codeFenceChar = "";
  let codeFenceLen = 0;

  const processedLines = lines.map((line) => {
    // Check code fence toggle: ``` or ~~~
    const fenceMatch = line.match(/^[ \t]*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const char = fenceMatch[1][0];
      const len = fenceMatch[1].length;
      if (!inCodeFence) {
        inCodeFence = true;
        codeFenceChar = char;
        codeFenceLen = len;
        return line;
      }
      if (char === codeFenceChar && len >= codeFenceLen) {
        inCodeFence = false;
        return line;
      }
    }

    if (inCodeFence) {
      return line;
    }

    let current = line;

    // Container title bracket normalization (only if extensions are enabled)
    if (extensionsEnabled) {
      current = current
        .replace(/^([ \t]*:{3,}[ \t]*[a-zA-Z0-9_-]+)[ \t]*\[\s*\]/, "$1")
        .replace(/^([ \t]*)(:{3,})([a-zA-Z0-9_-]+)[ \t]+(\[)/, "$1$2$3$4")
        .replace(
          /^([ \t]*)(:{3,})[ \t]*([a-zA-Z0-9_-]+)[ \t]+([^\[\s\n\r][^\n\r]*)$/,
          "$1$2$3[$4]",
        )
        .replace(/^([ \t]*)(:{3,})[ \t]+([a-zA-Z0-9_-]+)/, "$1$2$3");
    }

    // Table cell merge & MultiMarkdown pipe syntax
    const trimmed = current.trim();
    if (trimmed.endsWith("|")) {
      if (trimmed.match(/^\|\|+\s*[^|\n]/)) {
        const pipeCount = (trimmed.match(/^\|+/)?.[0] || "").length;
        const rest = trimmed.replace(/^\|+/, "").trim();
        const content = rest.replace(/\|$/, "").trim();
        const trailingPipes = "|".repeat(pipeCount);
        current = `| ${content} ${trailingPipes}`;
      } else {
        current = current.replace(
          /\|(\|+)\s*([^|\n]+?)\s*\|/g,
          (match, extraPipes, content) => {
            if (content.trim() === "^^") return match;
            return `| ${content.trim()} |${extraPipes}`;
          },
        );
      }
    }

    return current;
  });

  let result = processedLines.join("\n");

  if (extensionsEnabled) {
    const nestingResult = adjustContainerNesting(result, {
      closeUnclosed: true,
      names: REGISTERED_CONTAINER_NAMES,
    });
    if (nestingResult.didRepair) {
      result = nestingResult.repaired;
    }
  }

  return result;
}

export function renderMarkdown(
  src: string,
  options?: { markdownExtensionsEnabled?: boolean; sourceLines?: boolean },
): string {
  const markdownExtensionsEnabled = options?.markdownExtensionsEnabled ?? true;
  const sourceLines = options?.sourceLines ?? false;
  const normalizedSrc = normalizeMarkdownSource(src, markdownExtensionsEnabled);

  const cacheKey = `${markdownExtensionsEnabled ? "ext" : "noext"}:${sourceLines ? "lines" : "nolines"}:${normalizedSrc}`;
  const cached = markdownRenderCache.get(cacheKey);
  if (cached != null) {
    // Refresh LRU order on hit
    markdownRenderCache.delete(cacheKey);
    markdownRenderCache.set(cacheKey, cached);
    recordRendererPerf("markdown.render.cache-hit", 0, {
      chars: normalizedSrc.length,
    });
    return cached;
  }

  const startedAt = performance.now();
  try {
    const renderer = markdownExtensionsEnabled ? mdExtended : mdBasic;
    let rawHtml = renderer.render(normalizedSrc, { sourceLines });

    if (markdownExtensionsEnabled) {
      // Remove empty title containers (e.g. <div class="md-box__title"></div> or whitespace only)
      rawHtml = rawHtml.replace(
        /<div class="md-box__title">\s*<\/div>\n?/g,
        "",
      );
      rawHtml = rawHtml.replace(
        /<div class="custom-block-title">\s*<\/div>\n?/g,
        "",
      );

      // Remove empty paragraphs immediately following container opening or preceding container closing
      rawHtml = rawHtml.replace(
        /(<div class="[^"]*(?:custom-block|box)[^"]*">\n?)(?:\s*<p>\s*<\/p>\n?)+/g,
        "$1",
      );
      rawHtml = rawHtml.replace(/(?:\s*<p>\s*<\/p>\n?)+(<\/div>\n?)/g, "$1");
    }

    const html = sanitizeRenderedHtml(rawHtml);
    markdownRenderCache.set(cacheKey, html);
    if (markdownRenderCache.size > MARKDOWN_RENDER_CACHE_LIMIT) {
      const oldest = markdownRenderCache.keys().next().value;
      if (oldest !== undefined) {
        markdownRenderCache.delete(oldest);
      }
    }
    recordRendererPerf("markdown.render", performance.now() - startedAt, {
      chars: normalizedSrc.length,
    });
    return html;
  } catch (err) {
    recordRendererPerf("markdown.render.error", performance.now() - startedAt, {
      chars: normalizedSrc.length,
    });
    console.error("markdown render failed", err);
    return `<pre class="text-sm text-red-600">Markdown error: ${(err as Error).message}</pre>`;
  }
}
