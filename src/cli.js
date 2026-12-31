#!/usr/bin/env node
// Command line front end. Reads files (or stdin), repairs mixed
// Bijoy/Unicode text, and only writes back when you ask with --write.
import { readFileSync, writeFileSync } from "node:fs";
import { analyzeText, bijoyToUnicode, repairMixedText, unicodeToBijoy } from "./index.js";

const HELP = `bijoy-text-repair — fix legacy Bijoy Bangla text

Usage:
  bijoy-text-repair [options] [file ...]

With no file, reads stdin and writes the result to stdout.

Options:
  --mode <repair|bijoy|unicode|check>
                    repair   mixed documents: convert the Bijoy parts,
                             leave Unicode Bangla, English, links and
                             emails alone (default)
                    bijoy    treat everything as Bijoy, convert to Unicode
                    unicode  convert Unicode Bangla back to Bijoy
                    check    print a per-line report, change nothing
  --digits          also convert digits (Bijoy mode does this by default)
  --no-digits       keep digits as they are
  --write           rewrite each file in place (files only, not stdin)
  --report          print every changed word and why, to stderr
  --help            this text

Examples:
  bijoy-text-repair --check old-notice.txt
  bijoy-text-repair --write old-notice.txt
  cat notice.txt | bijoy-text-repair > notice-unicode.txt
`;

function parseArgs(argv) {
  const options = { mode: "repair", digits: undefined, write: false, report: false, files: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--check") options.mode = "check";
    else if (arg === "--write") options.write = true;
    else if (arg === "--report") options.report = true;
    else if (arg === "--digits") options.digits = true;
    else if (arg === "--no-digits") options.digits = false;
    else if (arg === "--mode") options.mode = argv[++i];
    else if (arg.startsWith("--mode=")) options.mode = arg.slice(7);
    else if (arg.startsWith("-")) throw new Error(`unknown option: ${arg}`);
    else options.files.push(arg);
  }
  if (!["repair", "bijoy", "unicode", "check"].includes(options.mode)) {
    throw new Error(`unknown mode: ${options.mode}`);
  }
  return options;
}

function convert(text, options) {
  if (options.mode === "bijoy") {
    return { text: bijoyToUnicode(text, { digits: options.digits ?? true }), report: [] };
  }
  if (options.mode === "unicode") {
    return { text: unicodeToBijoy(text, { digits: options.digits ?? true }), report: [] };
  }
  return repairMixedText(text, { digits: options.digits ?? false });
}

function printCheck(name, text) {
  const { lines, counts } = analyzeText(text);
  console.log(`${name}: ${counts.bijoy} bijoy, ${counts.unicode} unicode, ` +
    `${counts.english} english, ${counts.mixed} mixed, ${counts.empty} empty line(s)`);
  for (const line of lines) {
    if (line.kind !== "empty") console.log(`  line ${line.line}: ${line.kind}`);
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(HELP);
    return;
  }
  if (options.files.length === 0) {
    const text = readFileSync(0, "utf8");
    if (options.mode === "check") {
      printCheck("stdin", text);
      return;
    }
    const { text: out, report } = convert(text, options);
    process.stdout.write(out);
    if (options.report) {
      for (const change of report) {
        console.error(`line ${change.line}: ${change.from} -> ${change.to} (${change.reason})`);
      }
    }
    return;
  }
  for (const file of options.files) {
    const text = readFileSync(file, "utf8");
    if (options.mode === "check") {
      printCheck(file, text);
      continue;
    }
    const { text: out, report } = convert(text, options);
    if (options.report) {
      for (const change of report) {
        console.error(`${file} line ${change.line}: ${change.from} -> ${change.to} (${change.reason})`);
      }
    }
    if (options.write) {
      if (out !== text) writeFileSync(file, out);
      console.error(`${file}: ${report.length} word(s) changed${out === text ? ", file unchanged" : ""}`);
    } else {
      process.stdout.write(out);
    }
  }
}

try {
  main();
} catch (error) {
  console.error(`bijoy-text-repair: ${error.message}`);
  process.exitCode = 1;
}
