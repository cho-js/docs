import assert from "node:assert/strict";
import { test } from "node:test";
import { isChoError } from "@chojs/message";
import { createApp } from "./app.ts";

test("inventory accepts an ISBN and rejects a malformed shipment", async () => {
  const app = await createApp();
  try {
    await app.handle("books.received", { value: '{"isbn":"9780140268867"}' });
    await assert.rejects(
      app.handle("books.received", { value: '{"isbn":42}' }),
      /Expected a string isbn/,
    );
    await assert.rejects(
      app.handle("books.missing"),
      (error) => isChoError(error, "CHO_MESSAGE_UNKNOWN_TOPIC"),
    );
  } finally {
    await app.close();
  }
});
