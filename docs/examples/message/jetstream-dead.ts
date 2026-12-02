import { jetstreamManager } from "@nats-io/jetstream";
import { DEAD_LETTER_HEADERS } from "@chojs/vendor-nats";
import { connect } from "./transport.ts";

const nc = await connect({ servers: "127.0.0.1:4222" });
const manager = await jetstreamManager(nc);
const dead = await manager.streams.getMessage("INVENTORY_DEAD", { seq: 1 });
console.log(
  "dead letter:",
  dead?.string(),
  `after ${dead?.header.get(DEAD_LETTER_HEADERS.attempts)} attempts:`,
  dead?.header.get(DEAD_LETTER_HEADERS.error),
);
await nc.close();
