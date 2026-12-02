import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoCommand, provider } from "@chojs/command";
import { AuditModule, READ_CATALOG } from "./app.ts";

const audit = async (ids: string[]) => {
  const app = ChoCommand.create(AuditModule, {
    overrides: [provider({
      provide: READ_CATALOG,
      factory: () => async () => ids,
    })],
  });
  try {
    return await app.run([]);
  } finally {
    await app.close();
  }
};

test("a duplicate identifier fails the audit", async () => {
  assert.equal(await audit(["A17", "B21", "A17"]), 1);
});

test("distinct identifiers pass the audit", async () => {
  assert.equal(await audit(["A17", "B21"]), 0);
});
