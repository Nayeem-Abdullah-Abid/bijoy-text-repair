# bijoy-text-repair

বিজয় থেকে ইউনিকোড কনভার্টার — convert legacy Bijoy (ANSI/SutonnyMJ) Bangla
text to Unicode, convert back, and repair documents where Bijoy, Unicode
Bangla and English are mixed together.

Old office files, newspaper archives and print-shop documents in Bangladesh
are full of Bijoy text. It only looks like Bangla in a legacy font; copy it
anywhere else and you get `evsjv` instead of বাংলা. Plain converters exist.
The annoying case is the mixed file: half the lines already converted to
Unicode, some English, a link or two, and the rest still Bijoy. Converting
the whole file turns the English and the links into Bangla-shaped nonsense.
This tool converts the Bijoy parts and leaves the rest alone, and tells you
exactly which words it changed.

## Try it

Demo page (runs in your browser, nothing is uploaded):
https://nayeem-abdullah-abid.github.io/bijoy-text-repair/

## Install

```sh
npm install bijoy-text-repair
```

Or clone the repo and run it with Node 18+. There are no dependencies.

## Library

```js
import {
  bijoyToUnicode,
  unicodeToBijoy,
  analyzeText,
  repairMixedText,
  repairBrokenUnicode,
} from "bijoy-text-repair";

bijoyToUnicode("Avwg evsjvq Mvb MvB");
// "আমি বাংলায় গান গাই"

bijoyToUnicode("evsjv‡`k Kg© wk¶v");
// "বাংলাদেশ কর্ম শিক্ষা"

unicodeToBijoy("বাংলাদেশ");
// "evsjv‡`k"

const { text, report } = repairMixedText(
  "Avwg evsjvq Mvb MvB\nএই লাইনটা আগেই ইউনিকোডে আছে।\nSee https://example.com/evsjv",
);
// text:   "আমি বাংলায় গান গাই\nএই লাইনটা আগেই ইউনিকোডে আছে।\nSee https://example.com/evsjv"
// report: [{ line: 1, from: "Avwg", to: "আমি", reason: "bijoy-like-word" }, ...]
```

What each function does:

- `bijoyToUnicode(text, { digits })` — full conversion. Handles the parts
  a character swap gets wrong: ি, ে and ৈ are typed before their consonant
  in Bijoy and move after it; ো and ৌ are stored as two glyphs; the reph
  (র্) is typed after its cluster; conjunct glyphs (ক্ষ, জ্ঞ, ষ্ট), half
  forms (স্ব, ম্প, ন্ত) and phalas expand properly. Digits become Bangla
  digits unless you pass `{ digits: false }`.
- `unicodeToBijoy(text, { digits })` — the other way, for print shops and
  old templates that still ask for Bijoy. The output only reads as Bangla
  in a SutonnyMJ-type font.
- `analyzeText(text)` — labels each line as unicode, bijoy, english or
  mixed, with counts. Run this before converting a file you did not write.
- `repairMixedText(text, { digits })` — converts only the Bijoy words.
  Unicode Bangla, English, URLs, email addresses and `code spans` are left
  untouched. Returns the repaired text plus a report of every changed word
  and why, so you can check the guesses. Digits stay as they are unless you
  pass `{ digits: true }`.
- `repairBrokenUnicode(text)` — fixes Unicode Bangla that came out of a
  PDF in visual order (ি stored before its consonant), doubled hasanta and
  stray zero-width characters, without touching text that is already right.

## Command line

```sh
# What is in this file?
npx bijoy-text-repair --check old-notice.txt

# Repair it in place, printing every changed word
npx bijoy-text-repair --write --report old-notice.txt

# Everything in the file is Bijoy
npx bijoy-text-repair --mode bijoy --write old-notice.txt

# Or pipe through stdin
cat notice.txt | npx bijoy-text-repair > notice-unicode.txt
```

## How the mixed repair decides

A word containing legacy glyphs (‡, ©, ¶, ¯ and friends) is certainly
Bijoy, because English never uses those characters. A plain ASCII word like
`evsjvq` is a judgement call: Bijoy words are full of kar letters (v, w, x)
and sign endings, English words rarely stack them. So an ASCII word is only
converted when it scores as Bijoy-like *and* its line already looks like
Bijoy. The report marks these as `bijoy-like-word` so you can spot a wrong
guess. If a whole file is Bijoy, use `--mode bijoy` instead of relying on
the guessing.

## Limits, honestly

- Targets the common SutonnyMJ/Bijoy Classic glyph positions. Rare custom
  fonts and very old keyboard variants can differ on uncommon conjuncts.
- A few legacy slots are shared between a conjunct glyph and punctuation,
  so a converted document is worth a quick read before you publish it.
- Mixed repair is a heuristic for ASCII-only words. It will not convert an
  English sentence, but a single odd English word inside a Bijoy line can
  still be converted. The report exists for exactly that check.
- Binary files (.doc, .pdf) are not read. Copy or extract the text first.

## Tests

```sh
npm test
```

## License

MIT
