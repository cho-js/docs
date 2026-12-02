import process from "node:process";
import { ChoMessage } from "@chojs/message";
import { KafkaLinker } from "@chojs/vendor-kafka";
import { Library } from "./app.ts";

const app = await ChoMessage.create(Library, {
  linker: new KafkaLinker({
    brokers: ["localhost:9092"],
    groupId: "inventory",
    from: "earliest",
    retries: 2,
    retryDelay: 500,
    deadLetter: (topic) => topic + ".failed",
  }),
});
try {
  await app.start();
} catch (error) {
  await app.close();
  throw error;
}
console.log("Reading", app.routes.map((route) => route.topic).join(", "));

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void app.close());
}
