// The demo page lives in docs/ so GitHub Pages can serve it, and Pages
// cannot reach ../src. Keep an identical copy of the library next to it.
// A test fails if the two drift apart.
import { copyFileSync } from "node:fs";

copyFileSync(new URL("../src/index.js", import.meta.url), new URL("../docs/bijoy-text-repair.js", import.meta.url));
console.log("docs/bijoy-text-repair.js updated from src/index.js");
