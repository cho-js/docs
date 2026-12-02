import process from "node:process";
import {
  ChoMessage, ChoMessageClient, type ChoMessageContext, contract, Controller,
  Module, provider, Subscribe,
} from "@chojs/message";
import { KafkaLinker } from "@chojs/vendor-kafka";

const BookShelved = contract<{ isbn: string; shelf: string }>({
  topic: "books.shelved",
});

@Controller({ topic: "books", dependencies: [ChoMessageClient] })
class Inventory {
  constructor(readonly client: ChoMessageClient) {}

  @Subscribe("received")
  async receive(ctx: ChoMessageContext) {
    const { isbn } = ctx.json<{ isbn: string }>();
    await this.client.publish(BookShelved, { isbn, shelf: "B2" });
    console.log("Shelved " + isbn);
  }
}

// The sender exists as soon as the linker does, so a provider can use it.
const linker = new KafkaLinker({
  brokers: ["localhost:9092"],
  groupId: "inventory",
  deadLetter: "books.received.failed",
});

@Module({
  providers: [
    provider({
      provide: ChoMessageClient,
      factory: () => new ChoMessageClient(linker.sender),
    }),
  ],
  controllers: [Inventory],
})
class Library {}

const app = await ChoMessage.create(Library, { linker });
try {
  await app.start();
} catch (error) {
  await app.close();
  throw error;
}
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void app.close());
}
