import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ChoMessage, ChoMessageClient, isReplyError, localSender,
} from "@chojs/message";
import { LocateCopy } from "./contracts.ts";
import { Shelving } from "./shelves.ts";

test("the shelf lookup answers through its contract", async () => {
  const app = await ChoMessage.create(Shelving);
  try {
    const client = new ChoMessageClient(localSender(app));
    assert.equal(await client.request(LocateCopy, "copy-17"), "B2");
    await assert.rejects(
      client.request(LocateCopy, "copy-99"),
      (error) => isReplyError(error, 404),
    );
  } finally {
    await app.close();
  }
});
