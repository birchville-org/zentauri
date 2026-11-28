export interface OutlineHeading {
  level: number;
  text: string;
  line: number;
}

/**
 * Extracts ATX Markdown headings (# through ######) with 1-based line numbers,
 * skipping YAML frontmatter and fenced code blocks (``` or ~~~).
 */
export function extractMarkdownOutline(markdown: string): OutlineHeading[] {
  if (!markdown) return [];

  const lines = markdown.split(/\r?\n/);
  const headings: OutlineHeading[] = [];
  let index = 0;

  // Skip leading YAML frontmatter block if present
  if (lines[0]?.trim() === "---") {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim() === "---" || lines[i].trim() === "...") {
        index = i + 1;
        break;
      }
    }
  }

  let activeFence: { char: string; length: number } | null = null;

  for (let i = index; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (activeFence) {
      const closePattern = new RegExp(
        `^\\s{0,3}${activeFence.char}{${activeFence.length},}\\s*$`,
      );
      if (closePattern.test(line)) {
        activeFence = null;
      }
      continue;
    }

    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      activeFence = { char: marker[0], length: marker.length };
      continue;
    }

    const headingMatch = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const rawText = headingMatch[2]
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .trim();

      if (rawText) {
        headings.push({
          level,
          text: rawText,
          line: i + 1,
        });
      }
    }
  }

  return headings;
}
