import MarkdownIt from "markdown-it";
import container from "markdown-it-container";
// @ts-ignore
import multimdTable from "markdown-it-multimd-table";
import { BLOCK_CONTAINERS } from "./containers";
import { hasDevanagari, splitDevanagariRuns } from "./devanagari";
import {
  katexMathPlugin,
  multilineSanskritPlugin,
  normalizeMarkdownSource,
} from "./markdown";

const DEVANAGARI_TYPST_FONT =
  '("Noto Serif Devanagari", "Kohinoor Devanagari", "Noto Sans Devanagari", "Devanagari MT")';

// Initialize a clean markdown-it instance specifically for Typst AST generation
const mdTypst = new MarkdownIt({ html: false })
  .use(multimdTable, {
    multiline: true,
    rowspan: true,
    headerless: true,
    multibody: true,
    autolabel: true,
  })
  .use(katexMathPlugin)
  .use(multilineSanskritPlugin);

const TYPST_CONTAINERS = Array.from(
  new Set(BLOCK_CONTAINERS.map((c) => c.name)),
).sort((a, b) => b.length - a.length);

for (const name of TYPST_CONTAINERS) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const containerRe = new RegExp(
    `^\\s*${escapedName}(?:\\s+(.*)|(?=\\[)(.*))?$`,
    "i",
  );
  mdTypst.use(container, name, {
    validate: (params: string) => params.match(containerRe),
  });
}

function escapeTypst(text: string): string {
  // Escape Typst special characters: \ [ ] ( ) $ # * _ ~ ` and comments //
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\/\//g, "\\/\\/")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .replace(/#/g, "\\#")
    .replace(/\$/g, "\\$")
    .replace(/\*/g, "\\*")
    .replace(/_/g, "\\_")
    .replace(/`/g, "\\`")
    .replace(/~/g, "\\~")
    .replace(/</g, "\\<")
    .replace(/>/g, "\\>")
    .replace(/@/g, "\\@");
}

function escapeTypstString(str: string): string {
  return str.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export const TYPST_MATH_BUILTINS = new Set([
  // Trigonometric & Hyperbolic functions
  "sin",
  "cos",
  "tan",
  "cot",
  "sec",
  "csc",
  "arcsin",
  "arccos",
  "arctan",
  "arccot",
  "arcsec",
  "arccsc",
  "sinh",
  "cosh",
  "tanh",
  "coth",
  "sech",
  "csch",
  "arsinh",
  "arcosh",
  "artanh",
  "arcoth",
  "arsech",
  "arcsch",

  // Logarithmic, Exponential, Limits, Extrema
  "ln",
  "log",
  "exp",
  "lg",
  "lb",
  "min",
  "max",
  "inf",
  "sup",
  "lim",
  "liminf",
  "limsup",
  "dim",
  "ker",
  "hom",
  "det",
  "gcd",
  "lcm",
  "deg",
  "arg",
  "mod",
  "sgn",
  "trace",
  "tr",
  "Pr",

  // Typst Math built-in functions & layout
  "sqrt",
  "root",
  "abs",
  "norm",
  "floor",
  "ceil",
  "round",
  "bold",
  "italic",
  "upright",
  "underline",
  "overline",
  "vec",
  "mat",
  "cases",
  "attach",
  "scripts",
  "limits",
  "display",
  "inline",
  "cancel",
  "text",
  "accent",

  // Greek letters (lowercase and uppercase)
  "alpha",
  "beta",
  "gamma",
  "delta",
  "epsilon",
  "zeta",
  "eta",
  "theta",
  "iota",
  "kappa",
  "lambda",
  "mu",
  "nu",
  "xi",
  "omicron",
  "pi",
  "rho",
  "sigma",
  "tau",
  "upsilon",
  "phi",
  "chi",
  "psi",
  "omega",
  "Alpha",
  "Beta",
  "Gamma",
  "Delta",
  "Epsilon",
  "Zeta",
  "Eta",
  "Theta",
  "Iota",
  "Kappa",
  "Lambda",
  "Mu",
  "Nu",
  "Xi",
  "Omicron",
  "Pi",
  "Rho",
  "Sigma",
  "Tau",
  "Upsilon",
  "Phi",
  "Chi",
  "Psi",
  "Omega",
  "varepsilon",
  "vartheta",
  "varpi",
  "varrho",
  "varsigma",
  "varphi",
  "digamma",

  // Mathematical symbols & relations
  "nabla",
  "partial",
  "infinity",
  "oo",
  "times",
  "div",
  "dot",
  "dots",
  "plus",
  "minus",
  "ast",
  "star",
  "circ",
  "bullet",
  "pm",
  "mp",
  "sum",
  "product",
  "prod",
  "integral",
  "int",
  "equiv",
  "approx",
  "sim",
  "simeq",
  "cong",
  "propto",
  "prop",
  "forall",
  "exists",
  "nexists",
  "in",
  "notin",
  "subset",
  "supset",
  "subseteq",
  "supseteq",
  "union",
  "sect",
  "diff",
  "cap",
  "cup",
  "le",
  "ge",
  "lt",
  "gt",
  "eq",
  "neq",
  "perp",
  "parallel",
  "angle",
  "mid",
  "nmid",
  "arrow",
  "arrows",
  "leftarrow",
  "rightarrow",
  "leftrightarrow",
  "Leftarrow",
  "Rightarrow",
  "Leftrightarrow",
  "to",
  "gets",
  "iff",
  "implies",
  "impliedby",
  "aleph",
  "beth",
  "gimel",
  "daleth",
  "top",
  "bot",
  "hbar",
  "ell",
  "Re",
  "Im",
]);

export function latexToTypstMath(latex: string): string {
  // 1. Remove \left. and \right. (empty delimiters) and \left / \right sizing prefixes
  let res = latex
    .trim()
    .replace(/\\left\./g, "")
    .replace(/\\right\./g, "")
    .replace(/\\left\b/g, "")
    .replace(/\\right\b/g, "");

  // 2. LaTeX font / text commands -> Typst strings or formatting functions
  // Processed before fractions and roots so inner curly braces are eliminated
  res = res
    .replace(
      /\\(?:text|mathrm|operatorname|mbox|textnormal|mathsf|mathtt)\{([^}]+)\}/g,
      '"$1"',
    )
    .replace(/\\(?:mathbf|textbf)\{([^}]+)\}/g, 'bold("$1")')
    .replace(/\\(?:mathit|textit)\{([^}]+)\}/g, 'italic("$1")');

  // 3. Roots
  res = res
    .replace(/\\sqrt\[([^\]]+)\]\{([^}]+)\}/g, "root($1, $2)")
    .replace(/\\sqrt\{([^}]+)\}/g, "sqrt($1)");

  // 4. Fractions (iteratively resolve nested/composed fractions)
  const fracRegex = /\\frac\{([^{}]+)\}\{([^{}]+)\}/g;
  while (fracRegex.test(res)) {
    res = res.replace(fracRegex, "($1)/($2)");
  }

  // 5. Common mathematical operators and symbols
  res = res
    .replace(/\\cdot/g, " dot ")
    .replace(/\\times/g, " times ")
    .replace(/\\div/g, " div ")
    .replace(/\\pm/g, " plus.minus ")
    .replace(/\\mp/g, " minus.plus ")
    .replace(/\\le(?:q)?\b/g, " <= ")
    .replace(/\\ge(?:q)?\b/g, " >= ")
    .replace(/\\ne(?:q)?\b/g, " != ")
    .replace(/\\approx/g, " approx ")
    .replace(/\\equiv/g, " equiv ")
    .replace(/\\sim/g, " sim ")
    .replace(/\\infty/g, " infinity ")
    .replace(/\\sum/g, " sum ")
    .replace(/\\prod/g, " product ")
    .replace(/\\int/g, " integral ")
    .replace(/\\partial/g, " partial ")
    .replace(/\\nabla/g, " nabla ")
    .replace(/\\to\b|\\rightarrow\b/g, " arrow.r ")
    .replace(/\\gets\b|\\leftarrow\b/g, " arrow.l ")
    .replace(/\\Rightarrow\b|\\implies\b/g, " => ")
    .replace(/\\Leftarrow\b/g, " <= ")
    .replace(/\\Leftrightarrow\b|\\iff\b/g, " <=> ")
    .replace(/\\dots|\\ldots|\\cdots/g, " dots ")
    .replace(/\\quad/g, ' " " ')
    .replace(/\\qquad/g, ' "   " ')
    .replace(/\\[,:;! ]/g, " ");

  // 6. Escaped currency and percent symbols
  res = res.replace(/\\(\$)/g, '"$"').replace(/\\(%)/g, '"%"');

  // 7. Remaining LaTeX commands \command
  res = res.replace(/\\([a-zA-Z]+)/g, (_m, cmd) => {
    if (TYPST_MATH_BUILTINS.has(cmd)) {
      return cmd;
    }
    // Unknown multi-letter LaTeX command: quote it as text literal
    return `"${cmd}"`;
  });

  // 8. Replace curly braces {expression} with parentheses (expression)
  res = res.replace(/\{([^{}]+)\}/g, "($1)");

  // 9. Auto-quote unknown multi-letter identifiers outside of quotes
  // In Typst math mode, any Latin word of length >= 2 (e.g. USD, EUR, CHF, Total, kg)
  // that is not in TYPST_MATH_BUILTINS and not in quotes will trigger "unknown variable: ...".
  // We split by double-quoted segments so we only transform unquoted regions.
  const parts = res.split(/("[^"]*")/g);
  for (let i = 0; i < parts.length; i += 2) {
    // Even indices are outside quotes
    parts[i] = parts[i].replace(/\b([a-zA-Z]{2,})\b/g, (match, word) => {
      if (TYPST_MATH_BUILTINS.has(word)) {
        return word;
      }
      return `"${word}"`;
    });
  }
  res = parts.join("");

  return res;
}

function wrapTypstDevanagariSpan(escapedText: string): string {
  return `#text(font: ${DEVANAGARI_TYPST_FONT}, fill: rgb("#b22222"))[${escapedText}]`;
}

function wrapTypstDevanagariText(content: string): string {
  let out = "";
  for (const run of splitDevanagariRuns(content)) {
    if (!run.text) continue;
    const escaped = escapeTypst(run.text);
    out += run.isDevanagari ? wrapTypstDevanagariSpan(escaped) : escaped;
  }
  return out;
}

function processInlineScholarly(rawText: string, inTable = false): string {
  const regex = inTable
    ? /([⟪《][^⟫⟩》]+[⟫⟩》](?:\s*\|\|?)?)|(:sig\[.*?\])|(:mark\[.*?\])|((?<!:):br(?![a-zA-Z_]))|((?<![\w:-]):indent(?!\w))/g
    : /([⟪《][^⟫⟩》]+[⟫⟩》](?:\s*\|\|?)?)|(:sig\[.*?\])|(:mark\[.*?\])/g;

  let lastIndex = 0;
  let result = "";

  for (const match of rawText.matchAll(regex)) {
    if (match.index > lastIndex) {
      result += escapeTypst(rawText.slice(lastIndex, match.index));
    }

    const matchedStr = match[0];
    if (match[1]) {
      // Scholarly chevrons: strip delimiters cleanly; apply Devanagari font + danda conversion only when Devanagari is present
      const sktMatch = matchedStr.match(/^[⟪《]([^⟫⟩》]+)[⟫⟩》](\s*\|\|?)?$/);
      if (sktMatch) {
        let content = sktMatch[1];
        if (!hasDevanagari(content)) {
          const pipeOutside = sktMatch[2] ?? "";
          result += escapeTypst(`${content}${pipeOutside}`);
        } else {
          const pipeOutside = sktMatch[2];
          let danda = "";
          if (pipeOutside) {
            const outsideMatch = pipeOutside.match(/^(\s*)(\|\|?)$/);
            if (outsideMatch) {
              danda = `${outsideMatch[1]}${outsideMatch[2] === "||" ? "॥" : "।"}`;
            }
          } else {
            const pipeInside = content.match(/(\s*)(\|\|?)$/);
            if (pipeInside) {
              danda = `${pipeInside[1]}${pipeInside[2] === "||" ? "॥" : "।"}`;
              content = content.slice(0, -pipeInside[0].length);
            }
          }
          result += wrapTypstDevanagariText(`${content}${danda}`);
        }
      } else {
        result += escapeTypst(matchedStr);
      }
    } else if (match[2]) {
      // :sig[Text]
      const sigContent = matchedStr.slice(5, -1);
      result += `#text(fill: rgb("#ff0000"), weight: "bold")[${processInlineScholarly(sigContent, inTable)}]`;
    } else if (match[3]) {
      // :mark[Text]
      const markContent = matchedStr.slice(6, -1);
      result += `#highlight(fill: yellow)[${processInlineScholarly(markContent, inTable)}]`;
    } else if (match[4]) {
      result += "\\\n";
    } else if (match[5]) {
      result += "#h(1em)";
    }

    lastIndex = match.index + matchedStr.length;
  }

  if (lastIndex < rawText.length) {
    result += escapeTypst(rawText.slice(lastIndex));
  }

  return result;
}

export interface TypstExportOptions {
  paper?: "a4" | "us-letter";
  margin?: { x?: string; y?: string };
  fontSize?: number;
  numbering?: string;
  baseDir?: string;
}

export function convertMarkdownToTypst(
  markdown: string,
  options?: TypstExportOptions,
): string {
  // Reuse code-fence safe normalization from markdown.ts
  const normalizedSrc = normalizeMarkdownSource(markdown, true);

  const tokens = mdTypst.parse(normalizedSrc, {});
  const paper = options?.paper ?? "a4";
  const marginX = options?.margin?.x ?? "2cm";
  const marginY = options?.margin?.y ?? "2.5cm";
  const fontSize = options?.fontSize ?? 11;
  const numbering = options?.numbering ?? "1";

  let typstCode = `
#set page(
  paper: "${paper}",
  margin: (x: ${marginX}, y: ${marginY}),
  numbering: "${numbering}",
)
#set text(
  font: ("STIX Two Text", "Murty Sanskrit", "Noto Serif Devanagari", "Kohinoor Devanagari", "Devanagari MT"),
  size: ${fontSize}pt,
)
#set par(justify: true)

`;

  let listNesting = 0;
  const listTypes: ("bullet" | "ordered")[] = [];
  let inTable = false;
  let tableColsCount = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];

    if (token.type.startsWith("container_")) {
      const name = token.type
        .replace("container_", "")
        .replace("_open", "")
        .replace("_close", "");
      if (["de", "sa", "hi", "iast"].includes(name)) {
        if (token.type.endsWith("_open")) {
          let title = "";
          const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const titleMatch = token.info
            .trim()
            .match(new RegExp(`^${escapedName}\\s*\\[([^\\]]+)\\]`, "i"));
          if (titleMatch?.[1]?.trim()) {
            title = `*${escapeTypst(titleMatch[1].trim())}*\n\n`;
          }
          typstCode += `#block(width: 100%, above: 0.75em, below: 0.75em)[\n${title}`;
        } else {
          typstCode += "]\n\n";
        }
        continue;
      }
      if (token.type.endsWith("_open")) {
        // Container open
        let title = "";
        const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const titleMatch = token.info
          .trim()
          .match(new RegExp(`^${escapedName}\\s*\\[([^\\]]+)\\]`, "i"));
        if (titleMatch?.[1]?.trim()) {
          title = `*${escapeTypst(titleMatch[1].trim())}*\n\n`;
        }

        let color = 'rgb("f8f9fa")'; // default gray
        let strokeColor = 'rgb("dee2e6")';

        if (name.includes("grammar")) {
          color = 'rgb("fffbeb")'; // yellow/amber
          strokeColor = 'rgb("f59e0b")';
        } else if (
          name.includes("warning") ||
          name === "important" ||
          name.includes("danger")
        ) {
          color = 'rgb("fff7ed")'; // warm peach / terracotta
          strokeColor = 'rgb("ea580c")';
        } else if (name.includes("verse") || name === "compact") {
          color = 'rgb("fcfbf9")';
          strokeColor = 'rgb("cbd5e1")';
        } else if (
          ["info", "info-box", "infobox"].includes(name) ||
          name.includes("custom1")
        ) {
          color = 'rgb("f0fdfa")'; // teal
          strokeColor = 'rgb("14b8a6")';
        }

        typstCode += `#rect(width: 100%, fill: ${color}, stroke: (left: 4pt + ${strokeColor}), inset: 1em)[\n${title}`;
      } else {
        // Container close
        typstCode += "]\n\n";
      }
      continue;
    }

    switch (token.type) {
      case "heading_open":
        typstCode += `${"=".repeat(Number.parseInt(token.tag.replace("h", "")) || 1)} `;
        break;
      case "heading_close":
        typstCode += "\n\n";
        break;
      case "paragraph_open":
        break;
      case "paragraph_close":
        typstCode += "\n\n";
        break;
      case "blockquote_open":
        typstCode += "#quote(block: true)[\n";
        break;
      case "blockquote_close":
        typstCode += "]\n\n";
        break;
      case "bullet_list_open":
        listNesting++;
        listTypes.push("bullet");
        break;
      case "ordered_list_open":
        listNesting++;
        listTypes.push("ordered");
        break;
      case "bullet_list_close":
      case "ordered_list_close":
        listNesting--;
        listTypes.pop();
        if (listNesting === 0) typstCode += "\n";
        break;
      case "list_item_open": {
        const indent = "  ".repeat(Math.max(0, listNesting - 1));
        const marker =
          listTypes[listTypes.length - 1] === "ordered" ? "+ " : "- ";
        typstCode += indent + marker;
        break;
      }
      case "list_item_close":
        typstCode += "\n";
        break;
      case "hr":
        typstCode += "#line(length: 100%, stroke: 0.5pt + luma(150))\n\n";
        break;
      case "code_block":
      case "fence": {
        const lang = (token.info || "").trim().split(/\s+/)[0];
        const backtickMatches = token.content.match(/`+/g) || [];
        let maxBackticks = 2;
        for (const m of backtickMatches) {
          if (m.length > maxBackticks) maxBackticks = m.length;
        }
        const fence = "`".repeat(maxBackticks + 1);
        typstCode += `${fence}${lang}\n${token.content}\n${fence}\n\n`;
        break;
      }
      case "table_open":
        inTable = true;
        tableColsCount = 0;
        for (let j = i + 1; j < tokens.length; j++) {
          if (tokens[j].type === "th_open" || tokens[j].type === "td_open") {
            const colspanAttr = tokens[j].attrGet("colspan");
            const span = colspanAttr
              ? Number.parseInt(colspanAttr, 10) || 1
              : 1;
            tableColsCount += span;
          } else if (tokens[j].type === "tr_close" && tableColsCount > 0) {
            break;
          }
        }
        if (tableColsCount === 0) tableColsCount = 2; // fallback
        typstCode += `#table(columns: ${tableColsCount}, stroke: 0.5pt + luma(200),\n`;
        break;
      case "table_close":
        inTable = false;
        typstCode += ")\n\n";
        break;
      case "thead_open":
      case "thead_close":
      case "tbody_open":
      case "tbody_close":
      case "tr_open":
      case "tr_close":
        break;
      case "th_open":
      case "td_open": {
        const isHeader = token.type === "th_open";
        const colspanAttr = token.attrGet("colspan");
        const rowspanAttr = token.attrGet("rowspan");
        const hasSpan = colspanAttr || rowspanAttr;

        let cellPrefix = "  ";
        if (hasSpan) {
          const parts: string[] = [];
          if (colspanAttr) parts.push(`colspan: ${colspanAttr}`);
          if (rowspanAttr) parts.push(`rowspan: ${rowspanAttr}`);
          cellPrefix += `table.cell(${parts.join(", ")})[`;
        } else {
          cellPrefix += "[";
        }
        if (isHeader) {
          cellPrefix += "*";
        }
        typstCode += cellPrefix;
        break;
      }
      case "th_close":
        typstCode += "*],\n";
        break;
      case "td_close":
        typstCode += "],\n";
        break;
      case "math_inline":
        typstCode += `$${latexToTypstMath(token.content)}$`;
        break;
      case "math_block":
        typstCode += `$ ${latexToTypstMath(token.content)} $\n\n`;
        break;
      case "inline":
        if (token.children) {
          let sanskritSpanDepth = 0;
          for (const child of token.children) {
            switch (child.type) {
              case "text":
                typstCode += processInlineScholarly(child.content, inTable);
                break;
              case "span_open":
                if (child.attrGet("class") === "sanskrit-dev") {
                  typstCode += `#text(font: ${DEVANAGARI_TYPST_FONT}, fill: rgb("#b22222"))[`;
                  sanskritSpanDepth++;
                }
                break;
              case "span_close":
                if (sanskritSpanDepth > 0) {
                  typstCode += "]";
                  sanskritSpanDepth--;
                }
                break;
              case "strong_open":
                typstCode += "*";
                break;
              case "strong_close":
                typstCode += "*";
                break;
              case "em_open":
                typstCode += "_";
                break;
              case "em_close":
                typstCode += "_";
                break;
              case "code_inline": {
                const safeCode = child.content.replace(/`/g, "\\`");
                typstCode += `\`${safeCode}\``;
                break;
              }
              case "math_inline":
                typstCode += `$${latexToTypstMath(child.content)}$`;
                break;
              case "link_open": {
                const href = escapeTypstString(child.attrGet("href") || "");
                typstCode += `#link("${href}")[`;
                break;
              }
              case "link_close":
                typstCode += "]";
                break;
              case "image": {
                const rawSrc = child.attrGet("src") || "";
                if (
                  rawSrc.startsWith("http://") ||
                  rawSrc.startsWith("https://")
                ) {
                  const href = escapeTypstString(rawSrc);
                  typstCode += `[#link("${href}")[Image]]`;
                } else if (rawSrc.trim()) {
                  let imgPath = rawSrc.trim();
                  if (
                    options?.baseDir &&
                    !imgPath.startsWith("/") &&
                    !imgPath.includes(":")
                  ) {
                    const cleanBase = options.baseDir
                      .replace(/\\/g, "/")
                      .replace(/\/+$/, "");
                    const cleanRel = imgPath.replace(/^(\.\/)+/, "");
                    imgPath = `${cleanBase}/${cleanRel}`;
                  }
                  const src = escapeTypstString(imgPath.replace(/\\/g, "/"));
                  typstCode += `#image("${src}")`;
                }
                break;
              }
              case "softbreak":
                typstCode += " ";
                break;
              case "hardbreak":
                typstCode += "\\\n";
                break;
            }
          }
        }
        break;
    }
  }

  return typstCode;
}
