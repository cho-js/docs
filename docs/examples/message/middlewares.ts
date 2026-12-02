import {
  ChoMessage, type ChoMessageContext, type ChoMessageMiddlewareFn,
  Controller, Injectable, Middlewares, Module, Subscribe,
} from "@chojs/message";

// A function: logs what happened to each delivery.
const audit: ChoMessageMiddlewareFn = async (ctx, next) => {
  try {
    await next();
    console.log("handled", ctx.topic, ctx.key);
  } catch {
    console.log("failed", ctx.topic, ctx.key); // caught, and still failed
  }
};

@Injectable()
class Seen {
  readonly keys = new Set<string>();
}

// A class: created by the injector, with its dependencies.
@Injectable([Seen])
class Once {
  constructor(readonly seen: Seen) {}

  async handle(ctx: ChoMessageContext, next: () => Promise<void>) {
    if (ctx.key && this.seen.keys.has(ctx.key)) return; // settled, no handler
    await next();
    if (ctx.key) this.seen.keys.add(ctx.key);
  }
}

@Middlewares(audit, Once)
@Controller({ topic: "books" })
class Inventory {
  @Subscribe("received")
  receive(ctx: ChoMessageContext) {
    const shipment = ctx.json<{ isbn?: unknown }>();
    if (typeof shipment?.isbn !== "string") {
      throw new TypeError("Expected a string isbn");
    }
    console.log("received", shipment.isbn);
  }
}

@Module({ providers: [Seen, Once], controllers: [Inventory] })
class Library {}

const app = await ChoMessage.create(Library);
try {
  const shipment = { key: "copy-17", value: '{"isbn":"9780140268867"}' };
  await app.handle("books.received", shipment);
  await app.handle("books.received", shipment); // the same key again
  try {
    await app.handle("books.received", { key: "copy-18", value: '{"isbn":17}' });
  } catch (error) {
    console.log("rejected:", (error as Error).message);
  }
} finally {
  await app.close();
}
