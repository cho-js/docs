import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoCommand, provider } from "@chojs/command";
import { createPrompts } from "@chojs/prompt";
import { type ScriptedKey, scriptedTerminal } from "@chojs/prompt/testing";
import { ASK, ExportModule } from "./export.ts";

/** Run `export` on a terminal that presses the given keys. */
async function exportWith(keys: ScriptedKey[], interactive = true) {
  const terminal = scriptedTerminal(keys, { interactive });
  const app = ChoCommand.create(ExportModule, {
    overrides: [
      provider({ provide: ASK, factory: () => createPrompts(terminal) }),
    ],
  });
  try {
    return { code: await app.run(["export"]), terminal };
  } finally {
    await app.close();
  }
}

test("the answers choose the file", async () => {
  const { code, terminal } = await exportWith(
    ["poetry", "return", "down", "return"],
  );
  assert.equal(code, 0);
  assert.deepEqual(terminal.screen(), [
    "✔ Catalog name · poetry",
    "✔ Export format · CSV",
  ]);
});

test("a mistake keeps the question open", async () => {
  const { terminal } = await exportWith(["Poetry", "return"]);
  assert.deepEqual(terminal.screens.at(-1), [
    "? Catalog name › Poetry",
    "✖ Lower case letters only",
  ]);
});

test("Ctrl+C exits with 130", async () => {
  const { code, terminal } = await exportWith(["ctrl+c"]);
  assert.equal(code, 130);
  assert.deepEqual(terminal.screen(), ["✖ Catalog name"]);
});

test("without a terminal, the command asks for flags", async () => {
  const { code } = await exportWith([], false);
  assert.equal(code, 2);
});
