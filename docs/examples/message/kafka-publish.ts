import { ChoMessage, ChoMessageClient, contract, Module } from "@chojs/message";
import { KafkaLinker } from "@chojs/vendor-kafka";

const BookReceived = contract<{ isbn: string }>({ topic: "books.received" });

@Module({})
class Dock {}

const linker = new KafkaLinker({ brokers: ["localhost:9092"], groupId: "dock" });
const client = new ChoMessageClient(linker.sender);

const app = await ChoMessage.create(Dock, { linker });
try {
  await client.publish(BookReceived, { isbn: "9780140268867" }, {
    key: "copy-17",
  });
  console.log("Published copy-17");
} finally {
  await app.close(); // also closes the producer the publish connected
}
