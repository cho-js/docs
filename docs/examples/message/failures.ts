import {
  Catch, ChoMessage, type ChoMessageContext, Controller, Module, Subscribe,
} from "@chojs/message";

class RetiredSchema extends Error {}

// The nearest handler: it settles a retired schema, and nothing else.
@Catch((error, ctx) => {
  if (error instanceof RetiredSchema) {
    console.log("skipped", ctx.topic, ctx.key);
    return true;
  }
  return false;
})
@Controller({ topic: "books" })
class Inventory {
  @Subscribe("received")
  receive(ctx: ChoMessageContext) {
    const shipment = ctx.json<{ schema?: number; isbn?: unknown }>();
    if (shipment?.schema === 1) throw new RetiredSchema();
    if (typeof shipment?.isbn !== "string") {
      throw new TypeError("Expected a string isbn");
    }
    console.log("received", shipment.isbn);
  }
}

// No @Catch here: an error of this controller goes to onError.
@Controller({ topic: "books" })
class Returns {
  @Subscribe("returned")
  record(ctx: ChoMessageContext) {
    if (!ctx.key) throw new Error("Expected a copy key");
    console.log("returned", ctx.key);
  }
}

@Module({ controllers: [Inventory, Returns] })
class Library {}

const app = await ChoMessage.create(Library, {
  // Logs, and returns nothing: the delivery stays failed.
  onError: (error, ctx) => {
    console.log("onError", ctx.topic, (error as Error).message);
  },
});
try {
  await app.handle("books.received", { key: "copy-3", value: '{"schema":1}' });
  for (
    const [topic, delivery] of [
      ["books.received", { key: "copy-4", value: '{"isbn":17}' }],
      ["books.returned", {}],
    ] as const
  ) {
    try {
      await app.handle(topic, delivery);
    } catch (error) {
      console.log("rejected", topic, (error as Error).message);
    }
  }
} finally {
  await app.close();
}
