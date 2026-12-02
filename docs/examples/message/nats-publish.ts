import process from "node:process";
import { connect } from "./transport.ts";

const shipment = process.argv[2] ?? '{"isbn":"9780140268867"}';

const nc = await connect({ servers: "127.0.0.1:4222" });
nc.publish("books.received", shipment);
await nc.close(); // sends what is pending, then closes
console.log("Published", shipment);
