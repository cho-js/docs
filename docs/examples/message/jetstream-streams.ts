import { jetstreamManager } from "@nats-io/jetstream";
import { connect } from "./transport.ts";

const nc = await connect({ servers: "127.0.0.1:4222" });
const manager = await jetstreamManager(nc);
await manager.streams.add({ name: "INVENTORY", subjects: ["books.received"] });
await manager.streams.add({
  name: "INVENTORY_DEAD",
  subjects: ["dead.books.received"],
});
console.log("Created INVENTORY and INVENTORY_DEAD");
await nc.close();
