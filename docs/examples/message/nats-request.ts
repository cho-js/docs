import { ERROR_HEADERS } from "@chojs/vendor-nats";
import { connect } from "./transport.ts";

const nc = await connect({ servers: "127.0.0.1:4222" });
for (const copy of ["copy-17", "copy-99"]) {
  const reply = await nc.request("books.locate", JSON.stringify(copy), {
    timeout: 2000,
  });
  const code = reply.headers?.get(ERROR_HEADERS.code);
  if (code) {
    console.log(copy, code, reply.headers?.get(ERROR_HEADERS.description));
  } else {
    console.log(copy, reply.json<string>());
  }
}
await nc.close();
