import { isChoError } from "@chojs/message";
import { createApp } from "./app.ts";

const code = (error: unknown) => isChoError(error) ? error.code : error;

{
  // `await using` closes the application at the end of the block.
  await using app = await createApp();
  await app.handle("books.received", { value: '{"isbn":"9780140268867"}' });
  await app.start().catch((error) => console.log("start:", code(error)));
}

const app = await createApp();
await app.close();
await app.handle("books.received", { value: '{"isbn":"9780140268867"}' })
  .catch((error) => console.log("handle after close:", code(error)));
