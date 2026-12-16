type Nasal = "candrabindu" | "anusvara";

interface WordSegment {
  kind: "vowel" | "consonant";
  vowelText?: string;
  consonantIast?: string;
  hasHalant: boolean;
  explicitMatra: string | null;
  explicitVowel: string | null;
  nasal: Nasal | null;
  visarga: boolean;
  dropSchwa: boolean;
}

type ReverseToken =
  | { kind: "consonant"; deva: string }
  | { kind: "vowel"; indep: string; matra: string; nasal: string | null }
  | { kind: "sign"; deva: string };

/**
 * Helper to transliterate text while preserving directive wrappers (:sig[...] and :mark[...])
 * and citation chevrons (《...》 and ⟪...⟫), safely handling nested brackets.
 */
export function transformPreservingDirectives(
  text: string,
  transform: (chunk: string) => string,
): string {
  if (!text) return text;
  if (text.startsWith("《") && text.endsWith("》")) {
    return `《${transformPreservingDirectives(text.slice(1, -1), transform)}》`;
  }
  if (text.startsWith("⟪") && text.endsWith("⟫")) {
    return `⟪${transformPreservingDirectives(text.slice(1, -1), transform)}⟫`;
  }

  let result = "";
  let i = 0;
  while (i < text.length) {
    const sigIdx = text.indexOf(":sig[", i);
    const markIdx = text.indexOf(":mark[", i);
    let nextIdx = -1;
    let prefix = "";

    if (sigIdx !== -1 && (markIdx === -1 || sigIdx < markIdx)) {
      nextIdx = sigIdx;
      prefix = ":sig[";
    } else if (markIdx !== -1) {
      nextIdx = markIdx;
      prefix = ":mark[";
    }

    if (nextIdx === -1) {
      result += transform(text.slice(i));
      break;
    }

    if (nextIdx > i) {
      result += transform(text.slice(i, nextIdx));
    }

    let depth = 1;
    let j = nextIdx + prefix.length;
    while (j < text.length && depth > 0) {
      if (text[j] === "[") depth++;
      else if (text[j] === "]") depth--;
      j++;
    }

    if (depth === 0) {
      const inner = text.slice(nextIdx + prefix.length, j - 1);
      result += `${prefix}${transform(inner)}]`;
      i = j;
    } else {
      result += transform(text.slice(nextIdx, j));
      i = j;
    }
  }

  return result;
}

const INDEPENDENT_VOWELS: Record<string, string> = {
  अ: "a",
  आ: "ā",
  इ: "i",
  ई: "ī",
  उ: "u",
  ऊ: "ū",
  ऋ: "r̥",
  ॠ: "r̥̄",
  ऌ: "l̥",
  ॡ: "l̥̄",
  ए: "e",
  ऎ: "e",
  ऐ: "ai",
  ओ: "o",
  ऒ: "o",
  औ: "au",
  ऑ: "ô",
  ऍ: "ê",
  ॲ: "ê",
};

const MATRAS: Record<string, string> = {
  "ा": "ā",
  "ि": "i",
  "ी": "ī",
  "ु": "u",
  "ू": "ū",
  "ृ": "r̥",
  "ॄ": "r̥̄",
  "ॢ": "l̥",
  "ॣ": "l̥̄",
  "े": "e",
  "ॆ": "e",
  "ै": "ai",
  "ो": "o",
  "ॊ": "o",
  "ौ": "au",
  "ॉ": "ô",
  "ॅ": "ê",
};

const NUKTA_MAP: Record<string, string> = {
  क: "q",
  क़: "q",
  ख: "ḵẖ",
  ख़: "ḵẖ",
  ग: "ġ",
  ग़: "ġ",
  ज: "z",
  ज़: "z",
  ड: "ṛ",
  ड़: "ṛ",
  ढ: "ṛh",
  ढ़: "ṛh",
  फ: "f",
  फ़: "f",
  य: "ẏ",
  य़: "ẏ",
};

const CONSONANTS: Record<string, string> = {
  क़: "q",
  ख़: "ḵẖ",
  ग़: "ġ",
  ज़: "z",
  ड़: "ṛ",
  ढ़: "ṛh",
  फ़: "f",
  य़: "ẏ",
  क: "k",
  ख: "kh",
  ग: "g",
  घ: "gh",
  ङ: "ṅ",
  च: "c",
  छ: "ch",
  ज: "j",
  झ: "jh",
  ञ: "ñ",
  ट: "ṭ",
  ठ: "ṭh",
  ड: "ḍ",
  ढ: "ḍh",
  ण: "ṇ",
  त: "t",
  थ: "th",
  द: "d",
  ध: "dh",
  न: "n",
  ऩ: "n",
  प: "p",
  फ: "ph",
  ब: "b",
  भ: "bh",
  म: "m",
  य: "y",
  र: "r",
  ऱ: "r",
  ल: "l",
  ळ: "ḷ",
  ऴ: "ḻ",
  व: "v",
  श: "ś",
  ष: "ṣ",
  स: "s",
  ह: "h",
};

function isDevaWordChar(c: string): boolean {
  return (
    c in INDEPENDENT_VOWELS ||
    c in CONSONANTS ||
    c in MATRAS ||
    c === "\u093C" ||
    c === "्" ||
    c === "ँ" ||
    c === "ं" ||
    c === "ः"
  );
}

function hasRealizedVowel(seg: WordSegment): boolean {
  if (seg.kind === "vowel") return true;
  return !seg.hasHalant && (seg.explicitVowel !== null || !seg.dropSchwa);
}

function nasalizeVowel(vowel: string): string {
  switch (vowel) {
    case "a":
      return "ã";
    case "ā":
      return "ā\u0303";
    case "i":
      return "ĩ";
    case "ī":
      return "ī\u0303";
    case "u":
      return "ũ";
    case "ū":
      return "ū\u0303";
    case "e":
      return "ẽ";
    case "ai":
      return "aĩ";
    case "o":
      return "õ";
    case "au":
      return "aũ";
    case "ô":
      return "ô\u0303";
    case "ê":
      return "ê\u0303";
    default:
      return `${vowel}\u0303`;
  }
}

function isAboveHeadlineMatra(
  matra: string | null,
  vowelText: string,
): boolean {
  if (matra !== null) {
    return (
      matra === "े" ||
      matra === "ै" ||
      matra === "ो" ||
      matra === "ौ" ||
      matra === "ी"
    );
  }
  return (
    vowelText === "e" ||
    vowelText === "ai" ||
    vowelText === "o" ||
    vowelText === "au" ||
    vowelText === "ī"
  );
}

function convertDevaWordToHindiIast(chars: string[]): string {
  const segs: WordSegment[] = [];
  let idx = 0;

  while (idx < chars.length) {
    const ch = chars[idx];
    if (ch in INDEPENDENT_VOWELS) {
      const v = INDEPENDENT_VOWELS[ch];
      idx++;
      if (idx < chars.length && chars[idx] === "\u093C") {
        idx++;
      }
      let nasal: Nasal | null = null;
      let visarga = false;
      while (idx < chars.length) {
        if (chars[idx] === "ँ") {
          nasal = "candrabindu";
        } else if (chars[idx] === "ं") {
          nasal = "anusvara";
        } else if (chars[idx] === "ः") {
          visarga = true;
        } else {
          break;
        }
        idx++;
      }
      segs.push({
        kind: "vowel",
        vowelText: v,
        hasHalant: false,
        explicitMatra: null,
        explicitVowel: null,
        nasal,
        visarga,
        dropSchwa: false,
      });
      continue;
    }

    const hasNukta = idx + 1 < chars.length && chars[idx + 1] === "\u093C";
    const consIast =
      hasNukta && ch in NUKTA_MAP ? NUKTA_MAP[ch] : CONSONANTS[ch];
    if (consIast) {
      idx++;
      if (hasNukta) {
        idx++;
      }
      let hasHalant = false;
      let explicitMatra: string | null = null;
      let explicitVowel: string | null = null;
      let nasal: Nasal | null = null;
      let visarga = false;

      while (idx < chars.length) {
        const next = chars[idx];
        if (next === "्") {
          hasHalant = true;
          idx++;
        } else if (next in MATRAS) {
          explicitMatra = next;
          explicitVowel = MATRAS[next];
          idx++;
        } else if (next === "ँ") {
          nasal = "candrabindu";
          idx++;
        } else if (next === "ं") {
          nasal = "anusvara";
          idx++;
        } else if (next === "ः") {
          visarga = true;
          idx++;
        } else {
          break;
        }
      }

      segs.push({
        kind: "consonant",
        consonantIast: consIast,
        hasHalant,
        explicitMatra,
        explicitVowel,
        nasal,
        visarga,
        dropSchwa: false,
      });
      continue;
    }

    idx++;
  }

  const n = segs.length;
  // Rule 1: Word-final schwa deletion
  if (n > 1) {
    const last = segs[n - 1];
    if (
      last.kind === "consonant" &&
      !last.hasHalant &&
      last.explicitVowel === null &&
      last.nasal === null &&
      !last.visarga
    ) {
      const prev = segs[n - 2];
      const precededByCluster = prev.hasHalant;
      const yAfterIu =
        last.consonantIast === "y" &&
        (prev.explicitMatra === "ि" ||
          prev.explicitMatra === "ी" ||
          prev.explicitMatra === "ु" ||
          prev.explicitMatra === "ू" ||
          (prev.kind === "vowel" &&
            (prev.vowelText === "i" ||
              prev.vowelText === "ī" ||
              prev.vowelText === "u" ||
              prev.vowelText === "ū")));
      if (!precededByCluster && !yAfterIu) {
        last.dropSchwa = true;
      }
    }
  }

  // Rule 2: Medial schwa deletion (right-to-left)
  if (n >= 3) {
    for (let i = n - 2; i >= 1; i--) {
      const seg = segs[i];
      const prev = segs[i - 1];
      const next = segs[i + 1];
      const canDrop =
        seg.kind === "consonant" &&
        !seg.hasHalant &&
        seg.explicitVowel === null &&
        seg.nasal === null &&
        !seg.visarga &&
        hasRealizedVowel(prev) &&
        prev.nasal === null &&
        next.kind === "consonant" &&
        !next.hasHalant &&
        hasRealizedVowel(next);
      if (canDrop) {
        seg.dropSchwa = true;
      }
    }
  }

  let out = "";
  for (let i = 0; i < n; i++) {
    const seg = segs[i];
    const isWordEnd = i + 1 === n;
    let vowelStr = "";
    if (seg.kind === "vowel") {
      vowelStr = seg.vowelText || "";
    } else {
      out += seg.consonantIast || "";
      if (seg.hasHalant) {
        vowelStr = "";
      } else if (seg.explicitVowel !== null) {
        vowelStr = seg.explicitVowel;
      } else if (seg.dropSchwa) {
        vowelStr = "";
      } else {
        vowelStr = "a";
      }
    }

    if (vowelStr) {
      if (seg.nasal === "candrabindu") {
        out += nasalizeVowel(vowelStr);
      } else if (
        seg.nasal === "anusvara" &&
        isWordEnd &&
        isAboveHeadlineMatra(seg.explicitMatra, vowelStr)
      ) {
        out += nasalizeVowel(vowelStr);
      } else if (seg.nasal === "anusvara") {
        out += `${vowelStr}ṃ`;
      } else {
        out += vowelStr;
      }
    } else if (seg.nasal !== null) {
      out += "ṃ";
    }

    if (seg.visarga) {
      out += "ḥ";
    }
  }

  return out;
}

function convertDevaToHindiIastRaw(text: string): string {
  const chars = Array.from(text);
  let out = "";
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i];
    if (isDevaWordChar(ch)) {
      const start = i;
      i++;
      while (i < chars.length && isDevaWordChar(chars[i])) {
        i++;
      }
      out += convertDevaWordToHindiIast(chars.slice(start, i));
      continue;
    }

    if (ch === "॥") {
      out += "||";
    } else if (ch === "।") {
      out += "|";
    } else if (ch === "ऽ") {
      out += "'";
    } else {
      const code = ch.charCodeAt(0);
      if (code >= 0x0966 && code <= 0x096f) {
        out += String(code - 0x0966);
      } else {
        out += ch;
      }
    }
    i++;
  }

  return out;
}

/**
 * Converts Devanāgarī text into textbook Hindi-IAST (including Nukta mapping,
 * Candrabindu/above-headline nasalization, and Ohala schwa deletion).
 */
export function devanagariToHindiIast(text: string): string {
  if (!text) return text;
  return transformPreservingDirectives(text, convertDevaToHindiIastRaw);
}

const REVERSE_VOWEL_RULES: ReadonlyArray<
  readonly [pat: string, indep: string, matra: string, nasal: string | null]
> = [
  ["r\u0325\u0304", "ॠ", "ॄ", null],
  ["ṝ", "ॠ", "ॄ", null],
  ["a\u0129", "ऐ", "ै", "ं"],
  ["ai\u0303", "ऐ", "ै", "ं"],
  ["a\u0169", "औ", "ौ", "ँ"],
  ["au\u0303", "औ", "ौ", "ँ"],
  ["ā\u0303", "आ", "ा", "ँ"],
  ["ī\u0303", "ई", "ी", "ं"],
  ["ū\u0303", "ऊ", "ू", "ँ"],
  ["a\u0303", "अ", "", "ँ"],
  ["i\u0303", "इ", "ि", "ं"],
  ["u\u0303", "उ", "ु", "ँ"],
  ["e\u0303", "ए", "े", "ं"],
  ["o\u0303", "ओ", "ो", "ं"],
  ["ô\u0303", "ऑ", "ॉ", "ँ"],
  ["ê\u0303", "ऍ", "ॅ", "ँ"],
  ["ã", "अ", "", "ँ"],
  ["ĩ", "इ", "ि", "ं"],
  ["ũ", "उ", "ु", "ँ"],
  ["ẽ", "ए", "े", "ं"],
  ["õ", "ओ", "ो", "ं"],
  ["r\u0325", "ऋ", "ृ", null],
  ["l\u0325\u0304", "ॡ", "ॣ", null],
  ["ḹ", "ॡ", "ॣ", null],
  ["l\u0325", "ऌ", "ॢ", null],
  ["ḷ", "ऌ", "ॢ", null],
  ["ai", "ऐ", "ै", null],
  ["au", "औ", "ौ", null],
  ["a", "अ", "", null],
  ["ā", "आ", "ा", null],
  ["i", "इ", "ि", null],
  ["ī", "ई", "ी", null],
  ["u", "उ", "ु", null],
  ["ū", "ऊ", "ू", null],
  ["e", "ए", "े", null],
  ["o", "ओ", "ो", null],
  ["ô", "ऑ", "ॉ", null],
  ["ê", "ऍ", "ॅ", null],
];

const REVERSE_CONSONANT_RULES: ReadonlyArray<
  readonly [pat: string, deva: string]
> = [
  ["ḵẖ", "ख़"],
  ["k\u0331h\u0331", "ख़"],
  ["ṛh", "ढ़"],
  ["kh", "ख"],
  ["gh", "घ"],
  ["ch", "छ"],
  ["jh", "झ"],
  ["ṭh", "ठ"],
  ["ḍh", "ढ"],
  ["th", "थ"],
  ["dh", "ध"],
  ["ph", "फ"],
  ["bh", "भ"],
  ["q", "क़"],
  ["ġ", "ग़"],
  ["z", "ज़"],
  ["ṛ", "ड़"],
  ["f", "फ़"],
  ["ẏ", "य़"],
  ["k", "क"],
  ["g", "ग"],
  ["ṅ", "ङ"],
  ["c", "च"],
  ["j", "ज"],
  ["ñ", "ञ"],
  ["ṭ", "ट"],
  ["ḍ", "ड"],
  ["ṇ", "ण"],
  ["t", "त"],
  ["d", "द"],
  ["n", "न"],
  ["p", "प"],
  ["b", "ब"],
  ["m", "म"],
  ["y", "य"],
  ["r", "र"],
  ["l", "ल"],
  ["v", "व"],
  ["ś", "श"],
  ["ṣ", "ष"],
  ["s", "स"],
  ["h", "ह"],
];

const REVERSE_SIGN_RULES: ReadonlyArray<readonly [pat: string, deva: string]> =
  [
    ["ṃ", "ं"],
    ["ṁ", "ं"],
    ["ḥ", "ः"],
    ["'", "ऽ"],
  ];

function matchReverseToken(
  text: string,
  pos: number,
): { token: ReverseToken; len: number } | null {
  for (const [pat, indep, matra, nasal] of REVERSE_VOWEL_RULES) {
    if (text.startsWith(pat, pos)) {
      return {
        token: { kind: "vowel", indep, matra, nasal },
        len: pat.length,
      };
    }
  }
  for (const [pat, deva] of REVERSE_CONSONANT_RULES) {
    if (text.startsWith(pat, pos)) {
      return {
        token: { kind: "consonant", deva },
        len: pat.length,
      };
    }
  }
  for (const [pat, deva] of REVERSE_SIGN_RULES) {
    if (text.startsWith(pat, pos)) {
      return {
        token: { kind: "sign", deva },
        len: pat.length,
      };
    }
  }
  return null;
}

function convertHindiIastToDevaRaw(text: string): string {
  const lower = text.normalize("NFC").toLowerCase();
  let out = "";
  let pos = 0;

  while (pos < lower.length) {
    const tokens: ReverseToken[] = [];
    while (pos < lower.length) {
      const matched = matchReverseToken(lower, pos);
      if (!matched) break;
      tokens.push(matched.token);
      pos += matched.len;
    }

    if (tokens.length > 0) {
      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        if (tok.kind === "consonant") {
          out += tok.deva;
          if (i + 1 < tokens.length && tokens[i + 1].kind === "consonant") {
            out += "्";
          }
        } else if (tok.kind === "vowel") {
          const afterConsonant = i > 0 && tokens[i - 1].kind === "consonant";
          out += afterConsonant ? tok.matra : tok.indep;
          if (tok.nasal) {
            out += tok.nasal;
          }
        } else {
          out += tok.deva;
        }
      }
      continue;
    }

    if (lower.startsWith("||", pos)) {
      out += "॥";
      pos += 2;
    } else if (lower[pos] === "|") {
      out += "।";
      pos += 1;
    } else {
      const cp = lower.codePointAt(pos);
      if (cp !== undefined) {
        const ch = String.fromCodePoint(cp);
        out += ch;
        pos += ch.length;
      } else {
        pos += 1;
      }
    }
  }

  return out;
}

/**
 * Converts textbook Hindi-IAST text into Devanāgarī while preserving :sig[...] and :mark[...] directives.
 */
export function hindiIastToDevanagari(text: string): string {
  if (!text) return text;
  return transformPreservingDirectives(text, convertHindiIastToDevaRaw);
}
