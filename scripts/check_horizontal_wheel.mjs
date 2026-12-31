import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pages = [
  ["website/index.html", "public website"],
  ["website/admin.html", "Admin"],
  ["website/editor.html", "Visual Editor"]
];

for (const [path, label] of pages) {
  const source = readFileSync(path, "utf8");
  assert.match(source, /ANIMASIPAR_HORIZONTAL_WHEEL__/,
    label + " must install the horizontal wheel handler");
  assert.match(source, /addEventListener\(['"]wheel['"]/,
    label + " must listen for wheel input");
  assert.match(source, /passive\s*:\s*false/,
    label + " must allow preventing vertical page scroll when horizontal movement is possible");
  assert.match(source, /overflowX\s*===\s*['"]auto['"]\s*\|\|\s*style\.overflowX\s*===\s*['"]scroll['"]/,
    label + " must target actual horizontal overflow containers");
  assert.match(source, /scrollWidth\s*>\s*node\.clientWidth/,
    label + " must check that horizontal overflow exists");
  assert.match(source, /event\.preventDefault\(\)/,
    label + " must prevent vertical scrolling only when horizontal scrolling can happen");
  assert.match(source, /node\.scrollLeft\s*=/,
    label + " must move the horizontal scroll position");
  assert.match(source, /event\.ctrlKey[\s\S]*event\.shiftKey/,
    label + " must preserve modifier-key gestures");
  assert.match(source, /input, textarea, select/,
    label + " must not hijack wheel input over form controls");
}

const editor = readFileSync("website/editor.html", "utf8");
assert.match(editor, /\.top\{[^}]*overflow-x:auto[^}]*overflow-y:hidden/,
  "Editor toolbar must be horizontally scrollable on narrow screens");

console.log("Horizontal wheel scrolling: public website, Admin, and Editor passed");
