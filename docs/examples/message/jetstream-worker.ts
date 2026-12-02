import process from "node:process";
import { jetstream } from "@nats-io/jetstream";
import { ChoMessage, Module } from "@chojs/message";
import { NatsLinker } from "@chojs/vendor-nats";
import { Library } from "./app.ts";
import { Shelving } from "./shelves.ts";
import { connect } from "./transport.ts";

@Module({ imports: [Library, Shelving] })
class Worker {}

const app = await ChoMessage.create(Worker, {
  linker: new NatsLinker({
    connect: () => connect({ servers: "127.0.0.1:4222" }),
    queue: "library",
    jetstream: {
      client: (nc) => jetstream(nc),
      streams: ["INVENTORY"],
      retries: 2,
      retryDelay: 200,
      deadLetter: (topic) => "dead." + topic,
    },
  }),
});
try {
  await app.start();
} catch (error) {
  await app.close();
  throw error;
}
console.log("Listening on", app.routes.map((route) => route.topic).join(", "));

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void app.close());
}
