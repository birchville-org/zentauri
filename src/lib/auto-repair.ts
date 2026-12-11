/**
 * Silent Auto-Repair module for Zentauri
 * Automatically fixes common Markdown syntax errors upon save (e.g., container nesting depth,
 * unclosed ::: containers, unclosed Sanskrit brackets 《...》 / ⟪...⟫).
 */

export interface AutoRepairResult {
  repaired: string;
  didRepair: boolean;
  repairedCount: number;
}

export interface ContainerNestingResult {
  repaired: string;
  didRepair: boolean;
  adjustedCount: number;
}

export interface ContainerNestingOptions {
  names?: Iterable<string> | null;
  closeUnclosed?: boolean;
}

export { REGISTERED_CONTAINER_NAMES as DEFAULT_CONTAINER_NAMES } from "./containers";

const OPEN_RE = /^([ \t]*)(:{3,})([ \t]*)([a-zA-Z0-9_-]+)(.*)$/;
const CLOSE_RE = /^([ \t]*)(:{3,})[ \t]*$/;
const CODE_FENCE_OPEN_RE = /^[ \t]*(`{3,}|~{3,})/;
const CODE_FENCE_CLOSE_RE = /^[ \t]*(`{3,}|~{3,})[ \t]*$/;

interface ContainerBlock {
  isKnown: boolean;
  openLineIndex: number;
  closeLineIndex: number | null;
  indent: string;
  colons: number;
  space: string;
  name: string;
  rest: string;
  closeIndent: string;
  closeColons: number;
  targetColonsCount: number;
  children: ContainerBlock[];
}

/**
 * Adjusts container colons according to hierarchy depth.
 * Outer containers are rewritten to use strictly more colons than any container nested inside them.
 */
export function adjustContainerNesting(
  src: string,
  options?: ContainerNestingOptions,
): ContainerNestingResult {
  if (!src || src.indexOf(":::") === -1) {
    return { repaired: src, didRepair: false, adjustedCount: 0 };
  }

  const names = options?.names
    ? new Set(Array.from(options.names, (n) => String(n).toLowerCase()))
    : null;

  const eol = src.includes("\r\n") ? "\r\n" : "\n";
  const hasTrailingNewline = src.endsWith(eol);
  const rawLines = src.split(eol);
  const lines =
    hasTrailingNewline &&
    rawLines.length > 0 &&
    rawLines[rawLines.length - 1] === ""
      ? rawLines.slice(0, -1)
      : rawLines.slice();

  const stack: ContainerBlock[] = [];
  const roots: ContainerBlock[] = [];
  const allContainers: ContainerBlock[] = [];

  let fenceChar = "";
  let fenceLen = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (!fenceChar) {
      const fm = line.match(CODE_FENCE_OPEN_RE);
      if (fm) {
        const char = fm[1][0];
        const len = fm[1].length;
        const infoString = line.slice(fm[0].length);
        if (!infoString.includes(char)) {
          fenceChar = char;
          fenceLen = len;
          continue;
        }
      }
    } else {
      const fm = line.match(CODE_FENCE_CLOSE_RE);
      if (fm && fm[1][0] === fenceChar && fm[1].length >= fenceLen) {
        fenceChar = "";
        fenceLen = 0;
        continue;
      }
      continue;
    }

    const openMatch = line.match(OPEN_RE);
    if (openMatch) {
      const isKnown = !names || names.has(openMatch[4].toLowerCase());
      const block: ContainerBlock = {
        isKnown,
        openLineIndex: i,
        closeLineIndex: null,
        indent: openMatch[1],
        colons: openMatch[2].length,
        space: openMatch[3] || " ",
        name: openMatch[4],
        rest: openMatch[5],
        closeIndent: openMatch[1],
        closeColons: 0,
        targetColonsCount: openMatch[2].length,
        children: [],
      };

      if (stack.length > 0) {
        stack[stack.length - 1].children.push(block);
      } else {
        roots.push(block);
      }
      stack.push(block);
      allContainers.push(block);
      continue;
    }

    const closeMatch = line.match(CLOSE_RE);
    if (closeMatch && stack.length > 0) {
      const top = stack.pop()!;
      top.closeLineIndex = i;
      top.closeIndent = closeMatch[1];
      top.closeColons = closeMatch[2].length;
    }
  }

  function computeTargetColons(block: ContainerBlock): number {
    let maxChildColons = 0;
    for (const child of block.children) {
      maxChildColons = Math.max(maxChildColons, computeTargetColons(child));
    }
    block.targetColonsCount = Math.max(
      block.colons,
      block.children.length > 0 ? maxChildColons + 1 : 3,
      3,
    );
    return block.targetColonsCount;
  }

  for (const root of roots) {
    computeTargetColons(root);
  }

  let didRepair = false;
  let adjustedCount = 0;

  for (const block of allContainers) {
    if (!block.isKnown) continue;

    const openChanged = block.targetColonsCount !== block.colons;
    const closeChanged =
      block.closeLineIndex !== null &&
      block.closeColons !== block.targetColonsCount;

    if (!openChanged && !closeChanged) continue;

    didRepair = true;
    adjustedCount++;

    const newColons = ":".repeat(block.targetColonsCount);
    lines[block.openLineIndex] =
      `${block.indent}${newColons}${block.space}${block.name}${block.rest}`;

    if (block.closeLineIndex !== null) {
      lines[block.closeLineIndex] = `${block.closeIndent}${newColons}`;
    }
  }

  if (options?.closeUnclosed && stack.length > 0) {
    while (stack.length > 0) {
      const unclosed = stack.pop()!;
      if (!unclosed.isKnown) continue;
      didRepair = true;
      adjustedCount++;
      lines.push(`${unclosed.indent}${":".repeat(unclosed.targetColonsCount)}`);
    }
  }

  let repairedText = lines.join(eol);
  if (hasTrailingNewline) {
    repairedText += eol;
  }

  return {
    repaired: repairedText,
    didRepair,
    adjustedCount,
  };
}

export function autoRepairMarkdown(src: string): AutoRepairResult {
  if (!src) {
    return { repaired: src, didRepair: false, repairedCount: 0 };
  }

  let text = src;
  let didRepair = false;
  let repairedCount = 0;

  // 1. Repair container nesting & unclosed containers with matching colon counts
  const nestingResult = adjustContainerNesting(text, { closeUnclosed: true });
  if (nestingResult.didRepair) {
    text = nestingResult.repaired;
    didRepair = true;
    repairedCount += nestingResult.adjustedCount;
  }

  // 2. Chevron brackets repair across multi-line/multi-paragraph blocks (outside code fences)
  const repairedLines = text.split("\n");
  let inCodeFence = false;
  let codeFenceChar = "";
  let codeFenceLen = 0;
  let openDouble = 0;
  let openSpecial = 0;
  let lastContentLineIdx = -1;

  const appendClosingToLastContentLine = () => {
    if (lastContentLineIdx < 0 || (openDouble === 0 && openSpecial === 0)) {
      openDouble = 0;
      openSpecial = 0;
      return;
    }
    const suffix = `${"》".repeat(openDouble)}${"⟫".repeat(openSpecial)}`;
    const line = repairedLines[lastContentLineIdx];
    repairedLines[lastContentLineIdx] = line.endsWith("\r")
      ? `${line.slice(0, -1)}${suffix}\r`
      : `${line}${suffix}`;
    didRepair = true;
    repairedCount += openDouble + openSpecial;
    openDouble = 0;
    openSpecial = 0;
  };

  for (let i = 0; i < repairedLines.length; i++) {
    const line = repairedLines[i];
    const fenceMatch = line.match(/^[ \t]*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const char = fenceMatch[1][0];
      const len = fenceMatch[1].length;
      if (!inCodeFence) {
        appendClosingToLastContentLine();
        lastContentLineIdx = -1;
        inCodeFence = true;
        codeFenceChar = char;
        codeFenceLen = len;
        continue;
      }
      if (char === codeFenceChar && len >= codeFenceLen) {
        inCodeFence = false;
        continue;
      }
    }

    if (inCodeFence) {
      continue;
    }

    if (/^[ \t]*(?:#{1,6}\s+|:{3,})/.test(line)) {
      appendClosingToLastContentLine();
      lastContentLineIdx = -1;
      continue;
    }

    for (const ch of line) {
      if (ch === "《") openDouble++;
      else if (ch === "》" && openDouble > 0) openDouble--;
      else if (ch === "⟪") openSpecial++;
      else if (ch === "⟫" && openSpecial > 0) openSpecial--;
    }

    if (line.trim().length > 0) {
      lastContentLineIdx = i;
    }
  }

  appendClosingToLastContentLine();

  if (didRepair) {
    text = repairedLines.join("\n");
  }

  return {
    repaired: text,
    didRepair,
    repairedCount,
  };
}
