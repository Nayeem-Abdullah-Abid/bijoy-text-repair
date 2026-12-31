// bijoy-text-repair
// Convert legacy Bijoy (ANSI / SutonnyMJ) Bangla text to Unicode, convert
// back, and repair documents where Bijoy, Unicode Bangla and English are
// mixed together. No dependencies; works in Node and in the browser.
//
// Bijoy text is not Bangla at the byte level. It is Latin-looking
// characters that a legacy font draws as Bangla glyphs, so "বাংলা" is
// stored as "evsjv". A plain character swap is not enough: ি, ে and ৈ are
// typed before the consonant they belong to, ো and ৌ are stored as two
// glyphs, and the reph (র্) is typed after the cluster it sits on. Those
// three reorderings are handled below, on top of the glyph table.

const REPH = "\uE001"; // placeholder while reordering, never in the output
const HASANTA = "\u09CD";
const RA = "\u09B0";

// Glyphs that stand for a whole conjunct or a consonant + kar pair.
// Keys are the legacy characters as they appear in copied text.
const CONJUNCTS = {
  "°": "ক্ক", "±": "ক্ট", "³": "ক্ত", "¶": "ক্ষ", "ÿ": "ক্ষ", "·": "ক্স",
  "µ": "ক্র", "¸": "গু", "»": "গ্ধ", "¼": "ঙ্ক", "½": "ঙ্গ", "¾": "জ্জ",
  "À": "জ্ঝ", "Á": "জ্ঞ", "Â": "ঞ্চ", "Ã": "ঞ্ছ", "Ä": "ঞ্জ", "Å": "ঞ্ঝ",
  "Æ": "ট্ট", "Ç": "ড্ড", "È": "ণ্ট", "É": "ণ্ঠ", "Ê": "ণ্ড", "Ë": "ত্ত",
  "Ì": "ত্থ", "Î": "ত্র", "Ï": "দ্দ", "×": "দ্ধ", "Ø": "দ্ব", "Ù": "দ্ম",
  "Ú": "ন্ঠ", "Û": "ন্ড", "Ü": "ন্ধ", "Ý": "ন্স", "Þ": "প্ট", "ß": "প্ত",
  "à": "প্প", "á": "প্স", "â": "ব্জ", "ã": "ব্দ", "ä": "ব্ধ", "å": "ভ্র",
  "ç": "ম্ফ", "é": "ল্ক", "ê": "ল্গ", "ë": "ল্ট", "ì": "ল্ড", "í": "ল্প",
  "î": "ল্ফ", "ï": "শু", "ð": "শ্চ", "ó": "ষ্ট", "ô": "ষ্ঠ", "ò": "ষ্ণ",
  "õ": "ষ্ফ", "ö": "স্খ", "÷": "স্ট", "û": "হু", "ü": "হৃ", "ý": "হ্ন",
  "þ": "হ্ম",
};

// Half forms: a consonant with its hasanta already attached, typed before
// the next consonant (স্ব is "¯^", ম্প is "¤ú", ন্ত is "š—").
const HALF_FORMS = {
  "¯": "স্", "¤": "ম্", "®": "ষ্", "š": "ন্", "•": "ঙ্", "™": "দ্",
  "˜": "দ্", "›": "ন্", "”": "চ্",
};

// Phala glyphs, typed after the consonant they attach to. When the
// previous glyph was already a half form, only the bare consonant is
// needed, so each entry carries both forms.
const PHALAS = {
  "¨": ["্য", "য"], // ya-phala: ক্য
  "ª": ["্র", "র"], "Ö": ["্র", "র"], "«": ["্র", "র"], // ra-phala: ব্র, প্র
  "¡": ["্ব", "ব"], "^": ["্ব", "ব"], "¦": ["্ব", "ব"], "Ÿ": ["্ব", "ব"],
  "¬": ["্ল", "ল"], "ø": ["্ল", "ল"],
  "œ": ["্ন", "ন"],
  "¥": ["্ম", "ম"], "§": ["্ম", "ম"],
  "ú": ["্প", "প"],
  "¢": ["্ভ", "ভ"],
  "‹": ["্ক", "ক"],
  "Œ": ["্ক্র", "ক্র"],
  "£": ["্ভ্র", "ভ্র"],
};

// Only meaningful right after a half form: "š—" is ন্ত, "¯’" is স্থ.
const AFTER_HALF = {
  "—": "ত", "’": "থ", "‘": "তু", "¿": "ত্র",
};

const LETTERS = {
  // Independent vowels
  A: "অ", B: "ই", C: "ঈ", D: "উ", E: "ঊ", F: "ঋ", G: "এ", H: "ঐ",
  I: "ও", J: "ঔ",
  // Consonants
  K: "ক", L: "খ", M: "গ", N: "ঘ", O: "ঙ", P: "চ", Q: "ছ", R: "জ",
  S: "ঝ", T: "ঞ", U: "ট", V: "ঠ", W: "ড", X: "ঢ", Y: "ণ", Z: "ত",
  _: "থ", "`": "দ", a: "ধ", b: "ন", c: "প", d: "ফ", e: "ব", f: "ভ",
  g: "ম", h: "য", i: "র", j: "ল", k: "শ", l: "ষ", m: "স", n: "হ",
  o: "ড়", p: "ঢ়", q: "য়", r: "ৎ",
  // Kars and signs. w, †/‡ and ˆ/‰ are the pre-kars: typed before the
  // consonant, moved after it by reorderPreKars().
  v: "া", w: "ি", x: "ী", y: "ু", "~": "ূ", "…": "ৃ",
  "†": "ে", "‡": "ে", "ˆ": "ৈ", "‰": "ৈ", "Š": "ৗ",
  s: "ং", t: "ঃ", u: "ঁ", "&": "্", "|": "।",
  "Ô": "‘", "Õ": "’", "Ò": "“", "Ó": "”",
};

const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";
const CONSONANT = /[\u0995-\u09B9\u09DC\u09DD\u09DF]/;
const PRE_KARS = new Set(["\u09BF", "\u09C7", "\u09C8"]); // ি ে ৈ
const POST_KARS = new Set(["\u09BE", "\u09C0", "\u09C1", "\u09C2", "\u09C3", "\u09D7"]);
const SIGNS = new Set(["\u0981", "\u0982", "\u0983"]); // ঁ ং ঃ

function isConsonant(ch) {
  return ch !== undefined && CONSONANT.test(ch);
}

// End index (exclusive) of the consonant cluster starting at `start`:
// one consonant plus any hasanta + consonant pairs, including a nukta
// (ড়, য়) on the last consonant.
function clusterEnd(text, start) {
  let i = start + 1;
  if (text[i] === "\u09BC") i += 1;
  while (text[i] === HASANTA && isConsonant(text[i + 1])) {
    i += 2;
    if (text[i] === "\u09BC") i += 1;
  }
  return i;
}

// Start index of the cluster ending just before `end`, skipping back over
// a kar or sign that belongs to it.
function clusterStart(text, end) {
  let i = end;
  while (i > 0 && (POST_KARS.has(text[i - 1]) || SIGNS.has(text[i - 1]))) i -= 1;
  if (i === 0 || !isConsonant(text[i - 1])) return -1;
  i -= 1;
  if (text[i - 1] === "\u09BC") i -= 1;
  while (i >= 2 && text[i - 1] === HASANTA && isConsonant(text[i - 2])) {
    i -= 2;
    if (text[i - 1] === "\u09BC") i -= 1;
  }
  return i;
}

// The reph glyph © is typed after the cluster it sits on: "Kg©" is কর্ম.
// In Unicode the র্ comes before that cluster.
function resolveReph(text) {
  let out = text;
  for (;;) {
    const at = out.indexOf(REPH);
    if (at === -1) return out;
    const start = clusterStart(out, at);
    if (start === -1) {
      // A stray © with nothing before it: keep it as র্ rather than
      // dropping a character the writer typed.
      out = out.slice(0, at) + RA + HASANTA + out.slice(at + 1);
    } else {
      out = out.slice(0, start) + RA + HASANTA + out.slice(start, at) + out.slice(at + 1);
    }
  }
}

// ি, ে and ৈ sit before their cluster in Bijoy order. Move each one
// after its cluster, merging ে + া into ো and ে + ৗ into ৌ.
function reorderPreKars(text) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (PRE_KARS.has(ch) && isConsonant(text[i + 1])) {
      const end = clusterEnd(text, i + 1);
      const cluster = text.slice(i + 1, end);
      const after = text[end];
      if (ch === "\u09C7" && after === "\u09BE") {
        out += cluster + "\u09CB"; // ো
        i = end + 1;
      } else if (ch === "\u09C7" && after === "\u09D7") {
        out += cluster + "\u09CC"; // ৌ
        i = end + 1;
      } else {
        out += cluster + ch;
        i = end;
      }
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}

function tidy(text) {
  return text
    .replace(/\u09CD\u09CD+/g, HASANTA) // double hasanta from half form + phala
    .replace(/\u0985\u09BE/g, "আ") // অ + া typed as two glyphs
    .replace(/\u098F\u09BE/g, "ও")
    .normalize("NFC");
}

/**
 * Convert Bijoy (ANSI/SutonnyMJ) text to Unicode Bangla.
 * Options: { digits = true } — also turn ASCII digits into Bangla digits,
 * which is how they were typed in Bijoy. Turn it off for years, phone
 * numbers and other figures that should stay in ASCII.
 */
export function bijoyToUnicode(text, options = {}) {
  const { digits = true } = options;
  let out = "";
  let afterHalf = false;
  for (const ch of String(text)) {
    if (ch === "©") {
      out += REPH;
      afterHalf = false;
    } else if (CONJUNCTS[ch]) {
      out += CONJUNCTS[ch];
      afterHalf = false;
    } else if (HALF_FORMS[ch]) {
      out += HALF_FORMS[ch];
      afterHalf = true;
    } else if (PHALAS[ch]) {
      out += afterHalf ? PHALAS[ch][1] : PHALAS[ch][0];
      afterHalf = false;
    } else if (afterHalf && AFTER_HALF[ch]) {
      out += AFTER_HALF[ch];
      afterHalf = false;
    } else if (LETTERS[ch]) {
      out += LETTERS[ch];
      afterHalf = false;
    } else if (digits && ch >= "0" && ch <= "9") {
      out += BANGLA_DIGITS[Number(ch)];
      afterHalf = false;
    } else {
      out += ch;
      if (!/\s/.test(ch)) afterHalf = false;
    }
  }
  return tidy(reorderPreKars(resolveReph(out)));
}

// ---- Unicode to Bijoy -------------------------------------------------

const REVERSE_LETTERS = {};
for (const [bijoy, unicode] of Object.entries(LETTERS)) {
  // First spelling wins: ে is written ‡, ৈ is ‰, quotes keep their slots.
  if (!(unicode in REVERSE_LETTERS)) REVERSE_LETTERS[unicode] = bijoy;
}
REVERSE_LETTERS["ে"] = "‡";
REVERSE_LETTERS["ৈ"] = "‰";

const REVERSE_CONJUNCTS = {};
for (const [bijoy, unicode] of Object.entries(CONJUNCTS)) {
  if (!(unicode in REVERSE_CONJUNCTS)) REVERSE_CONJUNCTS[unicode] = bijoy;
}

// Phala spellings used when a cluster has no single glyph of its own.
const REVERSE_PHALAS = {
  "্য": "¨", "্র": "ª", "্ব": "¡", "্ল": "¬", "্ন": "œ", "্ম": "¥",
  "্প": "ú", "্ভ": "¢", "্ক": "‹",
};

// Clusters whose usual Bijoy spelling uses a half form.
const REVERSE_OVERRIDES = {
  "স্ত্র": "¯¿", "ন্ত্র": "š¿", "ম্প": "¤ú", "ম্ব": "¤^", "স্ব": "¯^",
  "স্ত": "¯—", "স্থ": "¯’", "ন্ত": "š—", "স্ক": "¯‹", "ষ্ক": "®‹",
  "স্প": "¯ú", "ষ্প": "®ú", "স্ম": "¯§", "ঙ্ক্ষ": "•¶",
};

const INDEPENDENT_VOWELS = {
  "অ": "A", "আ": "Av", "ই": "B", "ঈ": "C", "উ": "D", "ঊ": "E", "ঋ": "F",
  "এ": "G", "ঐ": "H", "ও": "I", "ঔ": "J",
};

const KAR_TO_BIJOY = {
  "া": "v", "ি": "w", "ী": "x", "ু": "y", "ূ": "~", "ৃ": "…",
  "ে": "‡", "ৈ": "‰", "ৗ": "Š", "ো": "‡v", "ৌ": "‡Š", "ো": "‡v", "ৌ": "‡Š", "ং": "s", "ঃ": "t", "ঁ": "u",
};

// One cluster (ক, ক্ষ, স্ত্র, ড়) to its Bijoy spelling.
function clusterToBijoy(cluster) {
  if (REVERSE_OVERRIDES[cluster]) return REVERSE_OVERRIDES[cluster];
  const glyph = REVERSE_CONJUNCTS[cluster];
  if (glyph) return glyph;
  // Split off a trailing phala if the rest is a single consonant: ক্য, ব্র.
  for (const [phala, bijoy] of Object.entries(REVERSE_PHALAS)) {
    if (cluster.endsWith(phala)) {
      const head = cluster.slice(0, -phala.length);
      if ([...head].length <= 2 && REVERSE_LETTERS[head]) {
        return REVERSE_LETTERS[head] + bijoy;
      }
    }
  }
  let out = "";
  for (const ch of cluster) {
    if (ch === HASANTA) out += "&";
    else out += REVERSE_LETTERS[ch] ?? ch;
  }
  // ড + ় was written as W; the nukta forms have their own keys.
  return out
    .replace(/W\u09BC/g, "o")
    .replace(/X\u09BC/g, "p")
    .replace(/h\u09BC/g, "q");
}

/**
 * Convert Unicode Bangla back to Bijoy (ANSI/SutonnyMJ), for the print
 * shops and old office templates that still ask for it. The result only
 * reads as Bangla in a legacy font. Options: { digits = true }.
 */
export function unicodeToBijoy(text, options = {}) {
  const { digits = true } = options;
  const input = String(text).normalize("NFC");
  let out = "";
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (digits && BANGLA_DIGITS.includes(ch)) {
      out += String(BANGLA_DIGITS.indexOf(ch));
      i += 1;
      continue;
    }
    if (INDEPENDENT_VOWELS[ch]) {
      out += INDEPENDENT_VOWELS[ch];
      i += 1;
      continue;
    }
    if (!isConsonant(ch)) {
      out += KAR_TO_BIJOY[ch] ?? REVERSE_LETTERS[ch] ?? ch;
      i += 1;
      continue;
    }
    // A reph: র্ before a cluster is typed after it, as ©. The kar that
    // belongs to the cluster still goes before the cluster (কর্মে).
    let reph = false;
    let start = i;
    if (ch === RA && input[i + 1] === HASANTA && isConsonant(input[i + 2])) {
      reph = true;
      start = i + 2;
    }
    const end = clusterEnd(input, start);
    const cluster = input.slice(start, end);
    let j = end;
    let kar = "";
    if (KAR_TO_BIJOY[input[j]] && !SIGNS.has(input[j])) {
      kar = input[j];
      j += 1;
    }
    const body = clusterToBijoy(cluster);
    if (kar === "ি" || kar === "ে" || kar === "ৈ") {
      out += KAR_TO_BIJOY[kar] + body + (reph ? "©" : "");
    } else if (kar === "ো") {
      out += "‡" + body + (reph ? "©" : "") + "v";
    } else if (kar === "ৌ") {
      out += "‡" + body + (reph ? "©" : "") + "Š";
    } else if (kar) {
      out += body + (reph ? "©" : "") + KAR_TO_BIJOY[kar];
    } else {
      out += body + (reph ? "©" : "");
    }
    i = j;
    // Signs after the kar: ং ঃ ঁ keep their place after the cluster.
    while (SIGNS.has(input[i])) {
      out += KAR_TO_BIJOY[input[i]];
      i += 1;
    }
    // A trailing hasanta with no consonant after it (ক্ at a word end).
    if (input[i] === HASANTA && !isConsonant(input[i + 1])) {
      out += "&";
      i += 1;
    }
  }
  return out;
}

// ---- Repairing mixed documents ----------------------------------------

// Characters that only show up in Bijoy text, never in normal English.
const LEGACY_GLYPHS = /[†‡ˆ‰©¨ªÖ«¬øœ¥§¡¦Ÿ¯¤®š•™˜›¶ÿÁÄ½¼³µ°±»ÀÂÃÅÆÇÈÉÊËÌÎÏ×ØÙÚÛÜÝÞßàáâãäåçéêëìíîïðóôòõö÷ûüýþ¸…ŠÔÕÒÓ]/;
const UNICODE_BANGLA = /[\u0980-\u09FE]/;
const PROTECTED = /(https?:\/\/\S+|www\.\S+|[\w.+-]+@[\w-]+\.[\w.]+|`[^`]*`)/g;

// How Bijoy-like a plain ASCII word looks. Bijoy words are full of kar
// letters (v w x y) and end in sign letters (s t u q r); English words
// rarely stack them. This is a score, not a proof, and the report says so.
function bijoyWordScore(word) {
  const letters = word.replace(/[^A-Za-z`~^&|_]/g, "");
  if (letters.length < 2) return 0;
  let score = 0;
  if (/[vwx]/.test(letters)) score += 2;
  if (/[y~]/.test(letters)) score += 1;
  if (/[stuqr]$/.test(letters.replace(/ /g, ""))) score += 1;
  if (/^[KLMNOPQRSTUVWXYZ]/.test(letters)) score += 1;
  if (/^[ABCDEFGHIJ][vwx]/.test(letters)) score += 1;
  if (/^[bcdefghjklmn]/.test(letters) && /[vwx]/.test(letters)) score += 1;
  if (/^(the|and|for|with|from|this|that|are|was|you|your|have|not|but|all|can|had|her|one|our|out|day|get|has|him|his|how|man|new|now|old|see|two|way|who|did|its|let|put|say|she|too|use)$/i.test(letters)) {
    score -= 4;
  }
  return score;
}

/**
 * Look at a document and say what is in it, line by line: Unicode Bangla,
 * Bijoy, English, or a mix. Useful before converting a file you did not
 * write, so nothing gets converted by surprise.
 */
export function analyzeText(text) {
  const lines = String(text).split("\n").map((line, index) => {
    const tokens = line.split(/\s+/).filter(Boolean);
    let bijoy = 0;
    let english = 0;
    for (const token of tokens) {
      if (UNICODE_BANGLA.test(token)) continue;
      if (LEGACY_GLYPHS.test(token) || bijoyWordScore(token) >= 3) bijoy += 1;
      else if (/[A-Za-z]{2,}/.test(token)) english += 1;
    }
    const unicode = UNICODE_BANGLA.test(line);
    const kinds = [unicode && "unicode", bijoy && "bijoy", english && "english"]
      .filter(Boolean);
    return {
      line: index + 1,
      kind: kinds.length === 0 ? "empty" : kinds.join("+"),
      bijoyWords: bijoy,
      englishWords: english,
      hasUnicodeBangla: unicode,
    };
  });
  const counts = { unicode: 0, bijoy: 0, english: 0, mixed: 0, empty: 0 };
  for (const line of lines) {
    if (line.kind === "empty") counts.empty += 1;
    else if (line.kind.includes("+")) counts.mixed += 1;
    else counts[line.kind] += 1;
  }
  return { lines, counts };
}

/**
 * Repair text copied out of old documents and PDFs, where some lines are
 * Bijoy, some are already Unicode, and English words, links and email
 * addresses sit in between. Unicode Bangla is left alone (apart from
 * fixing vowel signs that PDF extraction put in visual order), links,
 * emails and `code spans` are never touched, and a plain ASCII word is
 * only converted when its line already looks like Bijoy.
 *
 * Returns { text, report } where report lists every word that changed,
 * with the reason, so a human can check the guesses.
 */
export function repairMixedText(text, options = {}) {
  const { digits = false } = options;
  const report = [];
  const repaired = String(text).split("\n").map((line, lineIndex) => {
    const protectedParts = [];
    const masked = line.replace(PROTECTED, (match) => {
      protectedParts.push(match);
      return `\uE002${protectedParts.length - 1}\uE003`;
    });
    const tokens = masked.split(/(\s+)/);
    const words = tokens.filter((t) => t.trim());
    const legacyWords = words.filter((t) => LEGACY_GLYPHS.test(t)).length;
    const scored = words.filter((t) => bijoyWordScore(t) >= 3).length;
    const lineLooksBijoy = legacyWords > 0 || (words.length > 0 && scored / words.length >= 0.5);
    const out = tokens.map((token) => {
      if (!token.trim() || token.includes("\uE002")) return token;
      if (UNICODE_BANGLA.test(token)) {
        const fixed = repairBrokenUnicode(token);
        if (fixed !== token) {
          report.push({ line: lineIndex + 1, from: token, to: fixed, reason: "unicode-order" });
        }
        return fixed;
      }
      if (LEGACY_GLYPHS.test(token)) {
        const converted = bijoyToUnicode(token, { digits });
        report.push({ line: lineIndex + 1, from: token, to: converted, reason: "legacy-glyphs" });
        return converted;
      }
      if (lineLooksBijoy && bijoyWordScore(token) >= 3) {
        const converted = bijoyToUnicode(token, { digits });
        report.push({ line: lineIndex + 1, from: token, to: converted, reason: "bijoy-like-word" });
        return converted;
      }
      return token;
    }).join("");
    return out.replace(/\uE002(\d+)\uE003/g, (_, n) => protectedParts[Number(n)]);
  }).join("\n");
  return { text: repaired, report };
}

/**
 * Fix Unicode Bangla that came out of a PDF in visual order: ি, ে or ৈ
 * stored before their consonant, doubled hasanta, stray zero-width
 * characters, and অ + া that should be আ.
 */
export function repairBrokenUnicode(text) {
  const cleaned = String(text)
    .replace(/[\u200B\uFEFF]/g, "")
    .replace(/\u09CD\u09CD+/g, HASANTA);
  let out = "";
  let i = 0;
  while (i < cleaned.length) {
    const ch = cleaned[i];
    const prev = out[out.length - 1];
    const orphan = prev === undefined || (!isConsonant(prev) && prev !== HASANTA && !POST_KARS.has(prev));
    if (PRE_KARS.has(ch) && orphan && isConsonant(cleaned[i + 1])) {
      const end = clusterEnd(cleaned, i + 1);
      out += cleaned.slice(i + 1, end) + ch;
      i = end;
    } else {
      out += ch;
      i += 1;
    }
  }
  return tidy(out);
}
