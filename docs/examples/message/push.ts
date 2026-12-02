import { ChoWeb, isChoError } from "@chojs/web";
import { ChoMessage } from "@chojs/message";
import { Library } from "./app.ts";

const web = await ChoWeb.create(Library);
const messages = await ChoMessage.from(web.injector);

// POST /push/books.received: the body is the value of the delivery.
web.mount("POST", "push/:topic", async (ctx) => {
  try {
    await messages.handle(ctx.params.topic ?? "", { value: await ctx.req.text() });
    return new Response(null, { status: 204 }); // handled
  } catch (error) {
    const unknown = isChoError(error, "CHO_MESSAGE_UNKNOWN_TOPIC");
    return new Response(null, { status: unknown ? 404 : 500 }); // failed
  }
});

try {
  for (const body of ['{"isbn":"9780140268867"}', '{"isbn":17}']) {
    const response = await web.handler(
      new Request("http://library/push/books.received", { method: "POST", body }),
    );
    console.log(response.status);
  }
} finally {
  await messages.close();
  await web.close();
}
