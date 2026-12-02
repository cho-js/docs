import assert from "node:assert/strict";
import { test } from "node:test";
import {
  Action, ChoCommand, type ChoCommandContext, type ChoCommandMiddlewareFn,
  Controller, Middlewares, Module,
} from "@chojs/command";

/** Counts the visits of one run in the state of that run. */
const visit: ChoCommandMiddlewareFn = (ctx, next) => {
  const visits = Number(ctx.state.get("visits") ?? 0);
  ctx.state.set("visits", visits + 1);
  return next();
};

@Controller()
class Catalog {
  runs = 0; // kept by the controller instance, across runs

  @Middlewares(visit)
  @Action("visit")
  visit({ state }: ChoCommandContext) {
    this.runs++;
    return 10 * this.runs + Number(state.get("visits"));
  }
}

@Module({ controllers: [Catalog] })
class Library {}

test("the state is new for each run, the controller is not", async () => {
  const app = ChoCommand.create(Library);
  try {
    assert.equal(await app.run(["visit"]), 11); // run 1, visit 1
    assert.equal(await app.run(["visit"]), 21); // run 2, visit 1 again
  } finally {
    await app.close();
  }
});
