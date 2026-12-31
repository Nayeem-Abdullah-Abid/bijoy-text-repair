export interface ConvertOptions {
  /** Also convert digits between ASCII and Bangla. Default varies by function. */
  digits?: boolean;
}

export interface Change {
  line: number;
  from: string;
  to: string;
  reason: "legacy-glyphs" | "bijoy-like-word" | "unicode-order";
}

export interface LineReport {
  line: number;
  kind: string;
  bijoyWords: number;
  englishWords: number;
  hasUnicodeBangla: boolean;
}

export interface TextAnalysis {
  lines: LineReport[];
  counts: {
    unicode: number;
    bijoy: number;
    english: number;
    mixed: number;
    empty: number;
  };
}

/** Convert Bijoy (ANSI/SutonnyMJ) text to Unicode Bangla. Digits default on. */
export function bijoyToUnicode(text: string, options?: ConvertOptions): string;

/** Convert Unicode Bangla back to Bijoy (ANSI/SutonnyMJ). Digits default on. */
export function unicodeToBijoy(text: string, options?: ConvertOptions): string;

/** Say what each line of a document is: unicode, bijoy, english, or a mix. */
export function analyzeText(text: string): TextAnalysis;

/**
 * Repair a mixed document: convert the Bijoy parts, leave Unicode Bangla,
 * English, links, emails and code spans alone. Digits default off.
 * Returns the repaired text and a report of every word that changed.
 */
export function repairMixedText(
  text: string,
  options?: ConvertOptions,
): { text: string; report: Change[] };

/** Fix Unicode Bangla that came out of a PDF in visual order. */
export function repairBrokenUnicode(text: string): string;
