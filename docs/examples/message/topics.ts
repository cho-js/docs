import {
  ChoMessage, type ChoMessageContext, Controller, Module, Subscribe,
} from "@chojs/message";

@Controller({ topic: "books" })
class Inventory {
  @Subscribe("received")
  receive(ctx: ChoMessageContext) {
    console.log("Received", ctx.text(), "on", ctx.topic);
  }
}

@Module({ topic: "library", controllers: [Inventory] })
class Library {}

const app = await ChoMessage.create(Library, { prefix: "prod" });
try {
  for (const route of app.routes) console.log(route.topic, "->", route.name);
  await app.handle("prod.library.books.received", { value: "9780140268867" });
} finally {
  await app.close();
}
