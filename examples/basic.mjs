import {
  analyzeText,
  bijoyToUnicode,
  repairMixedText,
  unicodeToBijoy,
} from "../src/index.js";

console.log(bijoyToUnicode("Avwg evsjvq Mvb MvB"));
// আমি বাংলায় গান গাই

console.log(bijoyToUnicode("evsjv‡`k Kg© wk¶v"));
// বাংলাদেশ কর্ম শিক্ষা

console.log(unicodeToBijoy("বাংলাদেশ"));
// evsjv‡`k

const mixed = [
  "Avwg evsjvq Mvb MvB",
  "এই লাইনটা আগেই ইউনিকোডে আছে।",
  "Details: https://example.com/evsjv or mail a@b.com",
].join("\n");

console.log(analyzeText(mixed).counts);
const { text, report } = repairMixedText(mixed);
console.log(text);
console.log(report);
