use unicode_normalization::UnicodeNormalization;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Nasal {
    Candrabindu,
    Anusvara,
}

#[derive(Clone, Debug)]
enum SegmentKind {
    Vowel(String),
    Consonant(&'static str),
}

#[derive(Clone, Debug)]
struct WordSegment {
    kind: SegmentKind,
    has_halant: bool,
    explicit_matra: Option<char>,
    explicit_vowel: Option<&'static str>,
    nasal: Option<Nasal>,
    visarga: bool,
    drop_schwa: bool,
}

impl WordSegment {
    fn has_realized_vowel(&self) -> bool {
        match self.kind {
            SegmentKind::Vowel(_) => true,
            SegmentKind::Consonant(_) => {
                !self.has_halant && (self.explicit_vowel.is_some() || !self.drop_schwa)
            }
        }
    }
}

pub fn apply_preserving_directives<F>(text: &str, mut transform: F) -> String
where
    F: FnMut(&str) -> String,
{
    if !text.contains(":sig[") && !text.contains(":mark[") {
        return transform(text);
    }

    let len = text.len();
    let mut result = String::with_capacity(len);
    let mut i = 0;

    while i < len {
        let rest = &text[i..];
        let prefix = if rest.starts_with(":sig[") {
            Some(":sig[")
        } else if rest.starts_with(":mark[") {
            Some(":mark[")
        } else {
            None
        };

        if let Some(p) = prefix {
            let content_start = i + p.len();
            let mut depth = 1usize;
            let mut j = content_start;
            while j < len && depth > 0 {
                let ch = text[j..].chars().next().unwrap();
                if ch == '[' {
                    depth += 1;
                } else if ch == ']' {
                    depth -= 1;
                    if depth == 0 {
                        break;
                    }
                }
                j += ch.len_utf8();
            }

            if depth == 0 {
                result.push_str(p);
                result.push_str(&transform(&text[content_start..j]));
                result.push(']');
                i = j + 1;
                continue;
            }

            // Unclosed outer directive: preserve opening marker verbatim and keep scanning inside
            result.push_str(p);
            i = content_start;
            continue;
        }

        // Scan forward until next potential directive start
        let mut next = i + text[i..].chars().next().map_or(1, |c| c.len_utf8());
        while next < len {
            let tail = &text[next..];
            if tail.starts_with(":sig[") || tail.starts_with(":mark[") {
                break;
            }
            next += tail.chars().next().map_or(1, |c| c.len_utf8());
        }
        result.push_str(&transform(&text[i..next]));
        i = next;
    }

    result
}

fn map_independent_vowel(c: char) -> Option<&'static str> {
    match c {
        'अ' => Some("a"),
        'आ' => Some("ā"),
        'इ' => Some("i"),
        'ई' => Some("ī"),
        'उ' => Some("u"),
        'ऊ' => Some("ū"),
        'ऋ' => Some("r̥"),
        'ॠ' => Some("r̥̄"),
        'ऌ' => Some("l̥"),
        'ॡ' => Some("l̥̄"),
        'ए' | 'ऎ' => Some("e"),
        'ऐ' => Some("ai"),
        'ओ' | 'ऒ' => Some("o"),
        'औ' => Some("au"),
        'ऑ' => Some("ô"),
        'ऍ' | 'ॲ' => Some("ê"),
        _ => None,
    }
}

fn map_matra(c: char) -> Option<&'static str> {
    match c {
        'ा' => Some("ā"),
        'ि' => Some("i"),
        'ी' => Some("ī"),
        'ु' => Some("u"),
        'ू' => Some("ū"),
        'ृ' => Some("r̥"),
        'ॄ' => Some("r̥̄"),
        'ॢ' => Some("l̥"),
        'ॣ' => Some("l̥̄"),
        'े' | 'ॆ' => Some("e"),
        'ै' => Some("ai"),
        'ो' | 'ॊ' => Some("o"),
        'ौ' => Some("au"),
        'ॉ' => Some("ô"),
        'ॅ' => Some("ê"),
        _ => None,
    }
}

fn map_consonant(base: char, has_nukta: bool) -> Option<&'static str> {
    if has_nukta {
        match base {
            'क' | 'क़' => return Some("q"),
            'ख' | 'ख़' => return Some("ḵẖ"),
            'ग' | 'ग़' => return Some("ġ"),
            'ज' | 'ज़' => return Some("z"),
            'ड' | 'ड़' => return Some("ṛ"),
            'ढ' | 'ढ़' => return Some("ṛh"),
            'फ' | 'फ़' => return Some("f"),
            'य' | 'य़' => return Some("ẏ"),
            _ => {}
        }
    }
    match base {
        'क़' => Some("q"),
        'ख़' => Some("ḵẖ"),
        'ग़' => Some("ġ"),
        'ज़' => Some("z"),
        'ड़' => Some("ṛ"),
        'ढ़' => Some("ṛh"),
        'फ़' => Some("f"),
        'य़' => Some("ẏ"),
        'क' => Some("k"),
        'ख' => Some("kh"),
        'ग' => Some("g"),
        'घ' => Some("gh"),
        'ङ' => Some("ṅ"),
        'च' => Some("c"),
        'छ' => Some("ch"),
        'ज' => Some("j"),
        'झ' => Some("jh"),
        'ञ' => Some("ñ"),
        'ट' => Some("ṭ"),
        'ठ' => Some("ṭh"),
        'ड' => Some("ḍ"),
        'ढ' => Some("ḍh"),
        'ण' => Some("ṇ"),
        'त' => Some("t"),
        'थ' => Some("th"),
        'द' => Some("d"),
        'ध' => Some("dh"),
        'न' | 'ऩ' => Some("n"),
        'प' => Some("p"),
        'फ' => Some("ph"),
        'ब' => Some("b"),
        'भ' => Some("bh"),
        'म' => Some("m"),
        'य' => Some("y"),
        'र' | 'ऱ' => Some("r"),
        'ल' => Some("l"),
        'ळ' => Some("ḷ"),
        'ऴ' => Some("ḻ"),
        'व' => Some("v"),
        'श' => Some("ś"),
        'ष' => Some("ṣ"),
        'स' => Some("s"),
        'ह' => Some("h"),
        _ => None,
    }
}

fn is_deva_word_char(c: char) -> bool {
    map_independent_vowel(c).is_some()
        || map_consonant(c, false).is_some()
        || map_matra(c).is_some()
        || matches!(c, '\u{093C}' | '्' | 'ँ' | 'ं' | 'ः')
}

fn nasalize_vowel(vowel: &str) -> String {
    match vowel {
        "a" => "ã".to_string(),
        "ā" => "ā\u{0303}".to_string(),
        "i" => "ĩ".to_string(),
        "ī" => "ī\u{0303}".to_string(),
        "u" => "ũ".to_string(),
        "ū" => "ū\u{0303}".to_string(),
        "e" => "ẽ".to_string(),
        "ai" => "aĩ".to_string(),
        "o" => "õ".to_string(),
        "au" => "aũ".to_string(),
        "ô" => "ỗ".to_string(),
        "ê" => "ễ".to_string(),
        other => format!("{other}\u{0303}"),
    }
}

fn is_above_headline_matra(matra: Option<char>, vowel_text: &str) -> bool {
    match matra {
        Some('े' | 'ै' | 'ो' | 'ौ' | 'ी') => true,
        None => matches!(vowel_text, "e" | "ai" | "o" | "au" | "ī"),
        _ => false,
    }
}

fn convert_deva_word_to_hindi_iast(chars: &[char]) -> String {
    let mut segs: Vec<WordSegment> = Vec::new();
    let mut idx = 0;

    while idx < chars.len() {
        let ch = chars[idx];
        if let Some(v) = map_independent_vowel(ch) {
            idx += 1;
            if idx < chars.len() && chars[idx] == '\u{093C}' {
                idx += 1;
            }
            let mut nasal = None;
            let mut visarga = false;
            while idx < chars.len() {
                match chars[idx] {
                    'ँ' => nasal = Some(Nasal::Candrabindu),
                    'ं' => nasal = Some(Nasal::Anusvara),
                    'ः' => visarga = true,
                    _ => break,
                }
                idx += 1;
            }
            segs.push(WordSegment {
                kind: SegmentKind::Vowel(v.to_string()),
                has_halant: false,
                explicit_matra: None,
                explicit_vowel: None,
                nasal,
                visarga,
                drop_schwa: false,
            });
            continue;
        }

        // Check consonant (with optional Nukta)
        let has_nukta = idx + 1 < chars.len() && chars[idx + 1] == '\u{093C}';
        if let Some(cons_iast) = map_consonant(ch, has_nukta) {
            idx += 1;
            if has_nukta {
                idx += 1;
            }
            let mut has_halant = false;
            let mut explicit_matra = None;
            let mut explicit_vowel = None;
            let mut nasal = None;
            let mut visarga = false;

            while idx < chars.len() {
                let next = chars[idx];
                if next == '्' {
                    has_halant = true;
                    idx += 1;
                } else if let Some(mv) = map_matra(next) {
                    explicit_matra = Some(next);
                    explicit_vowel = Some(mv);
                    idx += 1;
                } else if next == 'ँ' {
                    nasal = Some(Nasal::Candrabindu);
                    idx += 1;
                } else if next == 'ं' {
                    nasal = Some(Nasal::Anusvara);
                    idx += 1;
                } else if next == 'ः' {
                    visarga = true;
                    idx += 1;
                } else {
                    break;
                }
            }

            segs.push(WordSegment {
                kind: SegmentKind::Consonant(cons_iast),
                has_halant,
                explicit_matra,
                explicit_vowel,
                nasal,
                visarga,
                drop_schwa: false,
            });
            continue;
        }

        // Unexpected orphan combining mark in word slice: advance safely
        idx += 1;
    }

    let n = segs.len();
    // Rule 1: Word-final schwa deletion (Ohala)
    if n > 1 {
        let last = &segs[n - 1];
        if matches!(last.kind, SegmentKind::Consonant(_))
            && !last.has_halant
            && last.explicit_vowel.is_none()
            && last.nasal.is_none()
            && !last.visarga
        {
            let prev = &segs[n - 2];
            let preceded_by_cluster = prev.has_halant;
            let y_after_iu = matches!(last.kind, SegmentKind::Consonant("y"))
                && (matches!(prev.explicit_matra, Some('ि' | 'ी' | 'ु' | 'ू'))
                    || matches!(
                        &prev.kind,
                        SegmentKind::Vowel(v) if matches!(v.as_str(), "i" | "ī" | "u" | "ū")
                    ));
            if !preceded_by_cluster && !y_after_iu {
                segs[n - 1].drop_schwa = true;
            }
        }
    }

    // Rule 2: Medial schwa deletion (right-to-left)
    if n >= 3 {
        for i in (1..n - 1).rev() {
            let can_drop = matches!(segs[i].kind, SegmentKind::Consonant(_))
                && !segs[i].has_halant
                && segs[i].explicit_vowel.is_none()
                && segs[i].nasal.is_none()
                && !segs[i].visarga
                && segs[i - 1].has_realized_vowel()
                && segs[i - 1].nasal.is_none()
                && matches!(segs[i + 1].kind, SegmentKind::Consonant(_))
                && !segs[i + 1].has_halant
                && segs[i + 1].has_realized_vowel();

            if can_drop {
                segs[i].drop_schwa = true;
            }
        }
    }

    let mut out = String::new();
    for (i, seg) in segs.iter().enumerate() {
        let is_word_end = i + 1 == n;
        let vowel_str: String = match &seg.kind {
            SegmentKind::Vowel(v) => v.clone(),
            SegmentKind::Consonant(c) => {
                out.push_str(c);
                if seg.has_halant {
                    String::new()
                } else if let Some(v) = seg.explicit_vowel {
                    v.to_string()
                } else if seg.drop_schwa {
                    String::new()
                } else {
                    "a".to_string()
                }
            }
        };

        if !vowel_str.is_empty() {
            match seg.nasal {
                Some(Nasal::Candrabindu) => {
                    out.push_str(&nasalize_vowel(&vowel_str));
                }
                Some(Nasal::Anusvara)
                    if is_word_end && is_above_headline_matra(seg.explicit_matra, &vowel_str) =>
                {
                    out.push_str(&nasalize_vowel(&vowel_str));
                }
                Some(Nasal::Anusvara) => {
                    out.push_str(&vowel_str);
                    out.push('ṃ');
                }
                None => {
                    out.push_str(&vowel_str);
                }
            }
        } else if let Some(Nasal::Anusvara | Nasal::Candrabindu) = seg.nasal {
            out.push('ṃ');
        }

        if seg.visarga {
            out.push('ḥ');
        }
    }

    out
}

fn convert_deva_to_hindi_iast_raw(text: &str) -> String {
    let chars: Vec<char> = text.chars().collect();
    let mut out = String::with_capacity(text.len());
    let mut i = 0;

    while i < chars.len() {
        let ch = chars[i];
        if is_deva_word_char(ch) {
            let start = i;
            i += 1;
            while i < chars.len() && is_deva_word_char(chars[i]) {
                i += 1;
            }
            out.push_str(&convert_deva_word_to_hindi_iast(&chars[start..i]));
            continue;
        }

        match ch {
            '॥' => out.push_str("||"),
            '।' => out.push('|'),
            'ऽ' => out.push('\''),
            '०'..='९' => {
                let digit = char::from_u32(('0' as u32) + (ch as u32 - '०' as u32)).unwrap();
                out.push(digit);
            }
            _ => out.push(ch),
        }
        i += 1;
    }

    out
}

pub fn devanagari_to_hindi_iast(text: &str) -> String {
    apply_preserving_directives(text, convert_deva_to_hindi_iast_raw)
}

#[derive(Clone, Debug)]
enum ReverseToken {
    Consonant(&'static str),
    Vowel {
        indep: &'static str,
        matra: &'static str,
        nasal: Option<&'static str>,
    },
    Sign(&'static str),
}

fn match_reverse_token(lower_slice: &str) -> Option<(ReverseToken, usize)> {
    // 1. Vowels (NFC-normalized longest match first; l̥/l̥̄ use ring-below to avoid clashing with ḷ/ḻ)
    const VOWEL_TABLE: &[(&str, &str, &str, Option<&str>)] = &[
        ("r\u{0325}\u{0304}", "ॠ", "ॄ", None),
        ("ṝ", "ॠ", "ॄ", None),
        ("a\u{0129}", "ऐ", "ै", Some("ं")),
        ("a\u{0169}", "औ", "ौ", Some("ँ")),
        ("ā\u{0303}", "आ", "ा", Some("ँ")),
        ("ī\u{0303}", "ई", "ी", Some("ं")),
        ("ū\u{0303}", "ऊ", "ू", Some("ँ")),
        ("ã", "अ", "", Some("ँ")),
        ("ĩ", "इ", "ि", Some("ं")),
        ("ũ", "उ", "ु", Some("ँ")),
        ("ẽ", "ए", "े", Some("ं")),
        ("õ", "ओ", "ो", Some("ं")),
        ("ỗ", "ऑ", "ॉ", Some("ँ")),
        ("ễ", "ऍ", "ॅ", Some("ँ")),
        ("r\u{0325}", "ऋ", "ृ", None),
        ("l\u{0325}\u{0304}", "ॡ", "ॣ", None),
        ("l\u{0325}", "ऌ", "ॢ", None),
        ("ai", "ऐ", "ै", None),
        ("au", "औ", "ौ", None),
        ("a", "अ", "", None),
        ("ā", "आ", "ा", None),
        ("i", "इ", "ि", None),
        ("ī", "ई", "ी", None),
        ("u", "उ", "ु", None),
        ("ū", "ऊ", "ू", None),
        ("e", "ए", "े", None),
        ("o", "ओ", "ो", None),
        ("ô", "ऑ", "ॉ", None),
        ("ê", "ऍ", "ॅ", None),
    ];

    for &(pat, indep, matra, nasal) in VOWEL_TABLE {
        if lower_slice.starts_with(pat) {
            return Some((
                ReverseToken::Vowel {
                    indep,
                    matra,
                    nasal,
                },
                pat.len(),
            ));
        }
    }

    // 2. Consonants (longest match first, Nuktas & aspirates before plain letters)
    const CONSONANTS: &[(&str, &str)] = &[
        ("ḵẖ", "ख़"),
        ("ṛh", "ढ़"),
        ("kh", "ख"),
        ("gh", "घ"),
        ("ch", "छ"),
        ("jh", "झ"),
        ("ṭh", "ठ"),
        ("ḍh", "ढ"),
        ("th", "थ"),
        ("dh", "ध"),
        ("ph", "फ"),
        ("bh", "भ"),
        ("q", "क़"),
        ("ġ", "ग़"),
        ("z", "ज़"),
        ("ṛ", "ड़"),
        ("f", "फ़"),
        ("ẏ", "य़"),
        ("ḷ", "ळ"),
        ("ḻ", "ऴ"),
        ("k", "क"),
        ("g", "ग"),
        ("ṅ", "ङ"),
        ("c", "च"),
        ("j", "ज"),
        ("ñ", "ञ"),
        ("ṭ", "ट"),
        ("ḍ", "ड"),
        ("ṇ", "ण"),
        ("t", "त"),
        ("d", "द"),
        ("n", "न"),
        ("p", "प"),
        ("b", "ब"),
        ("m", "म"),
        ("y", "य"),
        ("r", "र"),
        ("l", "ल"),
        ("v", "व"),
        ("ś", "श"),
        ("ṣ", "ष"),
        ("s", "स"),
        ("h", "ह"),
    ];
    for &(pat, deva) in CONSONANTS {
        if lower_slice.starts_with(pat) {
            return Some((ReverseToken::Consonant(deva), pat.len()));
        }
    }

    // 3. Signs
    for &(pat, deva) in &[("ṃ", "ं"), ("ṁ", "ं"), ("ḥ", "ः"), ("'", "ऽ")] {
        if lower_slice.starts_with(pat) {
            return Some((ReverseToken::Sign(deva), pat.len()));
        }
    }

    None
}

fn convert_hindi_iast_to_deva_raw(text: &str) -> String {
    let lower: String = text.nfc().flat_map(|c| c.to_lowercase()).collect();
    let mut out = String::with_capacity(lower.len());
    let mut pos = 0;

    while pos < lower.len() {
        // Parse a contiguous Hindi-IAST word
        let mut tokens: Vec<ReverseToken> = Vec::new();
        while pos < lower.len() {
            if let Some((tok, byte_len)) = match_reverse_token(&lower[pos..]) {
                tokens.push(tok);
                pos += byte_len;
            } else {
                break;
            }
        }

        if !tokens.is_empty() {
            for (i, tok) in tokens.iter().enumerate() {
                match tok {
                    ReverseToken::Consonant(deva) => {
                        out.push_str(deva);
                        if matches!(tokens.get(i + 1), Some(ReverseToken::Consonant(_))) {
                            out.push('्');
                        }
                    }
                    ReverseToken::Vowel {
                        indep,
                        matra,
                        nasal,
                    } => {
                        let after_consonant =
                            i > 0 && matches!(tokens[i - 1], ReverseToken::Consonant(_));
                        out.push_str(if after_consonant { matra } else { indep });
                        if let Some(n) = nasal {
                            out.push_str(n);
                        }
                    }
                    ReverseToken::Sign(deva) => {
                        out.push_str(deva);
                    }
                }
            }
            continue;
        }

        // Handle non-word punctuation / whitespace / passthrough characters
        let tail = &lower[pos..];
        if tail.starts_with("||") {
            out.push('॥');
            pos += 2;
        } else if tail.starts_with('|') {
            out.push('।');
            pos += 1;
        } else if let Some(ch) = tail.chars().next() {
            out.push(ch);
            pos += ch.len_utf8();
        }
    }

    out
}

pub fn hindi_iast_to_devanagari(text: &str) -> String {
    apply_preserving_directives(text, convert_hindi_iast_to_deva_raw)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_deva_to_hindi_iast_words_and_schwa_deletion() {
        let cases = [
            ("राम", "rām"),
            ("यह", "yah"),
            ("साल", "sāl"),
            ("कोलकाता", "kolkātā"),
            ("रहती", "rahtī"),
            ("उसके", "uske"),
            ("बोलना", "bolnā"),
            ("बोलते", "bolte"),
            ("समझना", "samajhnā"),
            ("समझा", "samjhā"),
            ("शहर", "śahar"),
            ("बड़ा", "baṛā"),
            ("प्रसिद्ध", "prasiddha"),
            ("पुत्र", "putra"),
            ("प्रिय", "priya"),
            ("विश्वविद्यालय", "viśvavidyālay"),
            ("न", "na"),
            ("चंपक", "caṃpak"),
            ("हिंदी", "hiṃdī"),
            ("हिन्दी", "hindī"),
            ("मंदिर", "maṃdir"),
            ("बैंक", "baiṃk"),
            ("अंग्रेज़ी", "aṃgrezī"),
            ("क़िताब", "qitāb"),
            ("ख़राब", "ḵẖarāb"),
            ("ग़लत", "ġalat"),
            ("फ़ोन", "fon"),
            ("पढ़ना", "paṛhnā"),
            ("ऋषि", "r̥ṣi"),
            ("हूँ", "hū̃"),
            ("यहाँ", "yahā̃"),
            ("माँ", "mā̃"),
            ("में", "mẽ"),
            ("हैं", "haĩ"),
            ("नहीं", "nahī̃"),
            ("लड़कों", "laṛkõ"),
        ];

        for (deva, expected) in cases {
            let actual = devanagari_to_hindi_iast(deva);
            assert_eq!(actual, expected, "Failed for Devanagari '{deva}'");
        }
    }

    #[test]
    fn test_deva_to_hindi_iast_nfd_nukta_and_sentences() {
        // NFD decomposed ड + \u093C should behave identically to precomposed ड़
        let nfd_baṛā = "बड\u{093C}ा";
        assert_eq!(devanagari_to_hindi_iast(nfd_baṛā), "baṛā");

        assert_eq!(
            devanagari_to_hindi_iast("यह आभा बसु है।"),
            "yah ābhā basu hai|"
        );
        assert_eq!(
            devanagari_to_hindi_iast("वह कोलकाता में रहती है।"),
            "vah kolkātā mẽ rahtī hai|"
        );
    }

    #[test]
    fn test_hindi_iast_to_deva_roundtrip_and_clusters() {
        let cases = [
            ("rām", "राम"),
            ("yah", "यह"),
            ("mẽ", "में"),
            ("hū̃", "हूँ"),
            ("haĩ", "हैं"),
            ("nahī̃", "नहीं"),
            ("yahā̃", "यहाँ"),
            ("mā̃", "माँ"),
            ("baṛā", "बड़ा"),
            ("r̥ṣi", "ऋषि"),
            ("patnī", "पत्नी"),
            ("prasiddha", "प्रसिद्ध"),
            ("qitāb", "क़िताब"),
            ("ḵẖarāb", "ख़राब"),
            ("ġalat", "ग़लत"),
            ("fon", "फ़ोन"),
            ("huā", "हुआ"),
            ("Rām", "राम"),
            ("yah ābhā basu hai|", "यह आभा बसु है।"),
        ];

        for (iast, expected) in cases {
            assert_eq!(
                hindi_iast_to_devanagari(iast),
                expected,
                "Failed for Hindi-IAST '{iast}'"
            );
        }

        // NFD tilde sequences must also convert properly
        assert_eq!(hindi_iast_to_devanagari("hu\u{0304}\u{0303}"), "हूँ");
        assert_eq!(hindi_iast_to_devanagari("me\u{0303}"), "में");
        assert_eq!(hindi_iast_to_devanagari("hai\u{0303}"), "हैं");
    }

    #[test]
    fn test_preserves_sig_and_mark_directives() {
        assert_eq!(
            devanagari_to_hindi_iast(":sig[प्रसिद्ध] :mark[कोलकाता]"),
            ":sig[prasiddha] :mark[kolkātā]"
        );
        assert_eq!(
            hindi_iast_to_devanagari(":sig[patnī] :mark[rām]"),
            ":sig[पत्नी] :mark[राम]"
        );
        // Unclosed outer directive with closed inner directive must behave identically to JS
        assert_eq!(
            hindi_iast_to_devanagari(":sig[a :mark[b] c"),
            ":sig[अ :mark[ब] च"
        );
    }

    #[test]
    fn test_loan_nasal_vowels_and_lateral_consistency() {
        assert_eq!(devanagari_to_hindi_iast("कॉँ"), "kỗ");
        assert_eq!(hindi_iast_to_devanagari("kỗ"), "कॉँ");
        assert_eq!(devanagari_to_hindi_iast("ऑँ ऍँ"), "ỗ ễ");
        assert_eq!(hindi_iast_to_devanagari("ỗ ễ"), "ऑँ ऍँ");

        assert_eq!(devanagari_to_hindi_iast("ळ ऴ"), "ḷa ḻa");
        assert_eq!(hindi_iast_to_devanagari("ḷa ḻa"), "ळ ऴ");
        assert_eq!(devanagari_to_hindi_iast("काळ काऴ"), "kāḷ kāḻ");
        assert_eq!(hindi_iast_to_devanagari("kāḷ kāḻ"), "काळ काऴ");
        assert_eq!(devanagari_to_hindi_iast("ऌ ॡ"), "l̥ l̥̄");
        assert_eq!(hindi_iast_to_devanagari("l̥ l̥̄"), "ऌ ॡ");
    }
}
