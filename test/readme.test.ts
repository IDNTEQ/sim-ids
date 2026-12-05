/**
 * Every ```js example in README.md runs here. A line `expr; // => value` (or a
 * `// => value` line right after `expr;`) asserts that expr deep-equals value.
 * Imports from '@idnteq/sim-ids' and '@idnteq/sim-ids/numbering' are bound to the sources.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as core from "../src/index.js";
import * as numbering from "../src/tables.js";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const blocks = [...readme.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]);

function toRunnable(block: string): { body: string; checks: number } {
  const lines = block.split("\n");
  let checks = 0;
  let lastCode = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const imp = line.match(/^import \{([^}]+)\} from '(@idnteq\/sim-ids(?:\/numbering)?)';$/);
    if (imp) {
      lines[i] = `const {${imp[1]}} = ${imp[2] === "@idnteq/sim-ids" ? "__core" : "__numbering"};`;
      continue;
    }
    const inline = line.match(/^(.+?);\s*\/\/ => (.+)$/);
    if (inline) {
      lines[i] = `__check(${inline[1]}, ${inline[2]});`;
      checks++;
      lastCode = i;
      continue;
    }
    const standalone = line.match(/^\/\/ => (.+)$/);
    if (standalone) {
      const prev = lines[lastCode].match(/^(.+);$/);
      if (!prev) throw new Error(`"// =>" without an expression before it: ${line}`);
      lines[lastCode] = `__check(${prev[1]}, ${standalone[1]});`;
      lines[i] = "";
      checks++;
      continue;
    }
    if (line.trim() && !line.trim().startsWith("//")) lastCode = i;
  }
  return { body: lines.join("\n"), checks };
}

describe("README examples", () => {
  it("has examples", () => {
    expect(blocks.length).toBeGreaterThanOrEqual(9);
  });

  it.each(blocks.map((b, i) => [i + 1, b] as const))("example %i runs and every result matches", (_n, block) => {
    const { body, checks } = toRunnable(block);
    expect(checks).toBeGreaterThan(0);
    let ran = 0;
    const check = (actual: unknown, expected: unknown) => {
      expect(actual).toEqual(expected);
      ran++;
    };
    new Function("__core", "__numbering", "__check", body)(core, numbering, check);
    expect(ran).toBe(checks);
  });
});
