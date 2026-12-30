import { readFileSync } from "node:fs";
import vm from "node:vm";

const files = ["website/index.html", "website/admin.html", "website/ai.html"];
const jsTypes = new Set(["", "text/javascript", "application/javascript", "module"]);

for (const file of files) {
  const html = readFileSync(file, "utf8");
  const tags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  let checked = 0;

  for (let index = 0; index < tags.length; index += 1) {
    const [, attributes, source] = tags[index];
    if (/\bsrc\s*=/i.test(attributes)) continue;
    const typeMatch = attributes.match(/\btype\s*=\s*["']?([^\s"'>]+)/i);
    const type = (typeMatch?.[1] || "").toLowerCase();
    if (!jsTypes.has(type) || !source.trim()) continue;
    new vm.Script(source, { filename: file + "#inline-" + (index + 1) });
    checked += 1;
  }

  if (checked === 0) {
    throw new Error("Tidak ditemukan skrip JavaScript inline untuk diperiksa pada " + file);
  }
  process.stdout.write(file + ": " + checked + " inline script(s) valid.\n");
}
