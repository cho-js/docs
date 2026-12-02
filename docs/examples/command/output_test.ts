import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./app.ts";

/** Run one command line: its exit code, and the lines it printed. */
async function run(...argv: string[]) {
  const lines: string[] = [];
  const log = console.log;
  console.log = (...values: unknown[]) => void lines.push(values.join(" "));
  const app = createApp();
  try {
    return { code: await app.run(argv), lines };
  } finally {
    console.log = log;
    await app.close();
  }
}

test("label prints the shelf and the title", async () => {
  assert.deepEqual(await run("label", "The Odyssey", "-s", "classics"), {
    code: 0,
    lines: ["[classics] The Odyssey"],
  });
});

test("a title split by the shell is two arguments", async () => {
  assert.deepEqual(await run("label", "The", "Odyssey"), {
    code: 0,
    lines: ["[general] The"],
  });
});

test("the version is one line", async () => {
  assert.deepEqual(await run("--version"), {
    code: 0,
    lines: ["library version 1.0.0"],
  });
});
