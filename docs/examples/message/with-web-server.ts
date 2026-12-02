import process from "node:process";
import {
  Args, ChoWeb, Controller as HttpController, Get, Injectable, Module, Param,
} from "@chojs/web";
import { serve } from "@chojs/web/serve";
import {
  ChoMessage, type ChoMessageContext, Controller as MessageController, Subscribe,
} from "@chojs/message";
import { KafkaLinker } from "@chojs/vendor-kafka";

@Injectable()
class Inventory {
  readonly received = new Set<string>();
}

@MessageController({ topic: "books", dependencies: [Inventory] })
class Shipments {
  constructor(readonly inventory: Inventory) {}

  @Subscribe("received")
  receive(ctx: ChoMessageContext) {
    if (!ctx.key) throw new Error("Expected a shipment key");
    this.inventory.received.add(ctx.key);
  }
}

@HttpController({ route: "shipments", dependencies: [Inventory] })
class Status {
  constructor(readonly inventory: Inventory) {}

  @Get(":key")
  @Args(Param("key"))
  status(key: string) {
    return { received: this.inventory.received.has(key) };
  }
}

@Module({ providers: [Inventory], controllers: [Shipments, Status] })
class Library {}

// #region entry
const web = await ChoWeb.create(Library);
const messages = await ChoMessage.from(web.injector, {
  linker: new KafkaLinker({
    brokers: ["localhost:9092"],
    groupId: "inventory",
    deadLetter: (topic) => topic + ".failed",
  }),
});

const server = await serve(web, { port: 3000, closeTimeout: 10_000 });
await messages.start();

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  await server.close(); //   1. no new request
  await messages.close(); // 2. no new delivery; finish the ones in hand
  await web.close(); //      3. dispose the shared instances, once
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
// #endregion entry
