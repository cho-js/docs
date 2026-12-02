import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./app.ts";

test("label requires a title", async () => {
  const app = createApp();
  try {
    assert.equal(await app.run(["label", "The Odyssey", "-s", "classics"]), 0);
    assert.equal(await app.run(["label"]), 2);
    assert.equal(await app.run(["absent"]), 1);
    assert.equal(await app.run(["label", "--help"]), 0);
  } finally {
    await app.close();
  }
});
