import {
  ChoMessage, ChoMessageClient, isReplyError, localSender,
} from "@chojs/message";
import { LocateCopy } from "./contracts.ts";
import { Shelving } from "./shelves.ts";

const app = await ChoMessage.create(Shelving);
try {
  const client = new ChoMessageClient(localSender(app));
  for (const copy of ["copy-17", "copy-99"]) {
    try {
      console.log(copy, await client.request(LocateCopy, copy));
    } catch (error) {
      if (!isReplyError(error, 404)) throw error;
      console.log(copy, error.code, error.description);
    }
  }
} finally {
  await app.close();
}
