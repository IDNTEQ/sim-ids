// Bundle sizes of the built package (run `pnpm run build` first): each entry
// bundled whole, plus a few single imports to show what tree-shaking leaves.
// Minified with esbuild, gzip level 9.
import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

const cases = [
  ["sim-ids (whole entry)", 'export * from "./dist/index.js";'],
  ["@idnteq/sim-ids/numbering (whole entry)", 'export * from "./dist/tables.js";'],
  ["{ parseIccid }", 'export { parseIccid } from "./dist/index.js";'],
  ["{ parseImsi, decodeEfImsi, encodeEfImsi }", 'export { parseImsi, decodeEfImsi, encodeEfImsi } from "./dist/index.js";'],
  ["{ parseEid }", 'export { parseEid } from "./dist/index.js";'],
  ["{ parseImei }", 'export { parseImei } from "./dist/index.js";'],
  ["{ parseMsisdn }", 'export { parseMsisdn } from "./dist/index.js";'],
  ["{ parseActivationCode, buildActivationCode }", 'export { parseActivationCode, buildActivationCode } from "./dist/index.js";'],
  ["{ detectIdentifier }", 'export { detectIdentifier } from "./dist/index.js";'],
  ["{ isValidIccid, isValidImei, isValidEid }", 'export { isValidIccid, isValidImei, isValidEid } from "./dist/index.js";'],
  ["{ iccidToEfBcd, efBcdToIccid }", 'export { iccidToEfBcd, efBcdToIccid } from "./dist/index.js";'],
];

const rows = [];
for (const [name, contents] of cases) {
  const r = await build({
    stdin: { contents, resolveDir: root, loader: "js" },
    bundle: true,
    minify: true,
    format: "esm",
    target: "es2020",
    write: false,
    logLevel: "silent",
  });
  const code = r.outputFiles[0].contents;
  rows.push({ name, min: code.length, gz: gzipSync(code, { level: 9 }).length });
}

const kb = (n) => (n / 1024).toFixed(2) + " kB";
const w = Math.max(...rows.map((r) => r.name.length));
console.log(`${"entry / import".padEnd(w)}  ${"min".padStart(9)}  ${"min+gz".padStart(9)}`);
for (const r of rows) console.log(`${r.name.padEnd(w)}  ${kb(r.min).padStart(9)}  ${kb(r.gz).padStart(9)}`);
