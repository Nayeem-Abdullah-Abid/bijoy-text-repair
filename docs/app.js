import { bijoyToUnicode, repairMixedText, unicodeToBijoy } from "./bijoy-text-repair.js";

const input = document.querySelector("#input");
const output = document.querySelector("#output");
const mode = document.querySelector("#mode");
const reportList = document.querySelector("#report");
const copyNote = document.querySelector("#copyNote");

function convert() {
  const text = input.value;
  reportList.replaceChildren();
  if (mode.value === "bijoy") {
    output.value = bijoyToUnicode(text);
  } else if (mode.value === "unicode") {
    output.value = unicodeToBijoy(text);
  } else {
    const { text: repaired, report } = repairMixedText(text);
    output.value = repaired;
    for (const change of report) {
      const item = document.createElement("li");
      item.textContent = `লাইন ${change.line}: ${change.from} → ${change.to}`;
      reportList.append(item);
    }
    if (report.length === 0 && text.trim()) {
      const item = document.createElement("li");
      item.textContent = "বদলানোর মতো বিজয় লেখা পাওয়া যায়নি। সবটাই বিজয় হলে ধরন বদলে দেখুন।";
      reportList.append(item);
    }
  }
}

document.querySelector("#convert").addEventListener("click", convert);
input.addEventListener("input", convert);
mode.addEventListener("change", convert);

document.querySelector("#sample").addEventListener("click", () => {
  input.value = [
    "Avwg evsjvq Mvb MvB",
    "এই লাইনটা আগেই ইউনিকোডে আছে।",
    "Details: https://example.com/evsjv",
  ].join("\n");
  mode.value = "repair";
  convert();
});

document.querySelector("#copy").addEventListener("click", async () => {
  if (!output.value) return;
  try {
    await navigator.clipboard.writeText(output.value);
    copyNote.textContent = "কপি হয়েছে।";
  } catch {
    output.select();
    copyNote.textContent = "সিলেক্ট করা আছে, কপি করে নিন।";
  }
});
