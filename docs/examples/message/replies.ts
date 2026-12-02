import {
  ChoMessage,
  type ChoMessageContext,
  Controller,
  isReplyError,
  Module,
  ReplyError,
  Subscribe,
} from "@chojs/message";

@Controller({ topic: "books" })
class Shelves {
  private readonly shelves = new Map([["copy-17", "B2"]]);

  @Subscribe("locate")
  locate(ctx: ChoMessageContext) {
    const shelf = this.shelves.get(ctx.text());
    if (shelf === undefined) throw new ReplyError(404, "Unknown copy");
    return shelf;
  }
}

@Module({ controllers: [Shelves] })
class Library {}

const app = await ChoMessage.create(Library);
try {
  for (const copy of ["copy-17", "copy-99"]) {
    try {
      const reply = await app.handle("books.locate", { value: copy });
      if (reply === undefined) throw new Error("Expected a shelf lookup reply");
      console.log(copy, new TextDecoder().decode(reply.value));
    } catch (error) {
      if (!isReplyError(error, 404)) throw error;
      console.log(copy, error.code, error.description);
    }
  }
} finally {
  await app.close();
}
