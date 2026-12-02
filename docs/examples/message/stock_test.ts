import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ChoMessage, type ChoMessageContext, Controller, Injectable, Module,
  provider, Subscribe,
} from "@chojs/message";

@Injectable()
class Stock {
  add(isbn: string): void {
    throw new Error("No database in a test: " + isbn);
  }
}

@Controller({ topic: "books", dependencies: [Stock] })
class Inventory {
  constructor(readonly stock: Stock) {}

  @Subscribe("received")
  receive(ctx: ChoMessageContext) {
    this.stock.add(ctx.json<{ isbn: string }>().isbn);
  }
}

@Module({ providers: [Stock], controllers: [Inventory] })
class Library {}

test("a received shipment reaches the stock", async () => {
  const added: string[] = [];
  const app = await ChoMessage.create(Library, {
    overrides: [
      provider({
        provide: Stock,
        factory: () => ({ add: (isbn: string) => void added.push(isbn) }),
      }),
    ],
  });
  try {
    await app.handle("books.received", { value: '{"isbn":"9780140268867"}' });
    assert.deepEqual(added, ["9780140268867"]);
  } finally {
    await app.close();
  }
});
