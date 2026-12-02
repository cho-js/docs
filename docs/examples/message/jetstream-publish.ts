import process from "node:process";
import { jetstream } from "@nats-io/jetstream";
import { connect } from "./transport.ts";

const shipment = process.argv[2] ?? '{"isbn":"9780140268867"}';

const nc = await connect({ servers: "127.0.0.1:4222" });
const ack = await jetstream(nc).publish("books.received", shipment);
console.log("Stored in", ack.stream, "as sequence", ack.seq);
await nc.close();
