import assert from "node:assert/strict";
import { test } from "node:test";
import {
  Action, ChoCommand, Controller, Module, provider, token,
} from "@chojs/command";

const LOANS = token<string[]>("loans");

@Controller({ dependencies: [LOANS] })
class Reports {
  constructor(readonly loans: string[]) {}

  @Action("overdue")
  overdue() {
    return this.loans.length > 0 ? 1 : 0;
  }
}

@Module({
  providers: [provider({ provide: LOANS, factory: (): string[] => [] })],
  controllers: [Reports],
})
class Library {}

test("help creates nothing, and a command creates its dependencies once", async () => {
  let created = 0;
  const app = ChoCommand.create(Library, {
    overrides: [provider({
      provide: LOANS,
      factory: () => {
        created++;
        return ["Dune"];
      },
    })],
  });
  try {
    assert.equal(await app.run(["overdue", "--help"]), 0);
    assert.equal(created, 0);
    assert.equal(await app.run(["overdue"]), 1);
    assert.equal(await app.run(["overdue"]), 1);
    assert.equal(created, 1);
  } finally {
    await app.close();
  }
});
