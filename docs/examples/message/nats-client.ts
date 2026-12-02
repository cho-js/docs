import {
  ChoMessage, ChoMessageClient, isChoError, isReplyError, Module,
} from "@chojs/message";
import { NatsLinker } from "@chojs/vendor-nats";
import { LocateCopy } from "./contracts.ts";
import { connect } from "./transport.ts";

@Module({})
class Desk {}

const linker = new NatsLinker({
  connect: () => connect({ servers: "127.0.0.1:4222" }),
  queue: "desk",
});
const client = new ChoMessageClient(linker.sender, { timeout: 2000 });

const app = await ChoMessage.create(Desk, { linker });
try {
  await app.start();
  for (const copy of ["copy-17", "copy-99"]) {
    try {
      console.log(copy, await client.request(LocateCopy, copy));
    } catch (error) {
      if (isReplyError(error)) console.log(copy, error.code, error.description);
      else if (isChoError(error)) console.log(copy, error.code);
      else throw error;
    }
  }
} finally {
  await app.close();
}
